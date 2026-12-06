import { expect, test, type Page } from '@playwright/test';

import { openHarness, settle } from '../fixtures/harness';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
];

/** Overlaps among a card's counter pieces, its name pill and the card edge; empty when it reads cleanly. */
function counterViolations(page: Page, strict: boolean): Promise<{ cards: number; violations: string[] }> {
  return page.evaluate((strictMode) => {
    const TOL = 1;
    const violations: string[] = [];
    type Piece = { label: string; r: DOMRect };
    const cards = [...document.querySelectorAll<HTMLElement>('.seat-card')]
      .filter((card) => card.querySelector('[data-counter-type]'));
    for (const card of cards) {
      const cardBox = card.getBoundingClientRect();
      const pieces: Piece[] = [];
      const add = (label: string, el: Element | null) => {
        if (el) {
          pieces.push({ label, r: el.getBoundingClientRect() });
        }
      };
      card.querySelectorAll('[data-counter-stack] > *').forEach((el, i) => add(`token ${i}`, el));
      card.querySelectorAll('[data-counter-corner]').forEach((el, i) => add(`corner ${i}`, el));
      add('pt box', card.querySelector('[data-pt-box]'));
      add('damage', card.querySelector('[data-testid="damage-badge"]'));
      add('name', card.querySelector('.line-clamp-2 > span'));
      const where = card.getAttribute('data-card-name') ?? card.textContent?.slice(0, 20) ?? 'card';
      for (const p of pieces.filter((q) => /^(token|corner)/.test(q.label))) {
        const out = p.r.left < cardBox.left - TOL || p.r.right > cardBox.right + TOL
          || p.r.top < cardBox.top - TOL || p.r.bottom > cardBox.bottom + TOL;
        if (out) {
          violations.push(`${where}: ${p.label} leaves the card ${JSON.stringify([p.r.left - cardBox.left, p.r.top - cardBox.top, p.r.width, p.r.height, cardBox.width, cardBox.height].map(Math.round))}`);
        }
      }
      for (let i = 0; i < pieces.length; i++) {
        for (let j = i + 1; j < pieces.length; j++) {
          const a = pieces[i].r;
          const b = pieces[j].r;
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          const namePt = [pieces[i].label, pieces[j].label].sort().join() === 'name,pt box';
          const counterOnly = !pieces[i].label.match(/^(name|pt box)/) && !pieces[j].label.match(/^(name|pt box)/);
          if (w > TOL && h > TOL && !namePt && (strictMode || counterOnly)) {
            violations.push(`${where}: ${pieces[i].label} overlaps ${pieces[j].label} (${Math.round(w)}x${Math.round(h)})`);
          }
        }
      }
    }
    return { cards: cards.length, violations };
  }, strict);
}

for (const viewport of VIEWPORTS) {
  test(`${viewport.width}x${viewport.height}: a six-counter card stays readable`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openHarness(page, { players: 2, counters: true });
    await settle(page);
    // At 1280x720 the board's card is about 34x46 px, where the name pill and the P/T box already share
    // the card; there only the counter pieces themselves must stay on the card and apart.
    const report = await counterViolations(page, viewport.width >= 1920);
    expect(report.cards, 'cards carrying named counters').toBeGreaterThanOrEqual(2);
    expect(report.violations).toEqual([]);
  });
}
