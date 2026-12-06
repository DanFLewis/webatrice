import { expect, test } from '@playwright/test';

import { openHarness, settle } from '../fixtures/harness';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
];

for (const viewport of VIEWPORTS) {
  test(`${viewport.width}x${viewport.height}: the summoning-sick marker sits only on creatures and clear of P/T`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openHarness(page, { players: 2, sick: true });
    await settle(page);
    const report = await page.evaluate(() => {
      const bad: string[] = [];
      let markers = 0;
      let withPt = 0;
      for (const card of document.querySelectorAll<HTMLElement>('.seat-card')) {
        const marker = card.querySelector('[data-summoning-sick]');
        const pt = card.querySelector('[data-pt-box]');
        const where = card.getAttribute('data-card-name') ?? 'card';
        if (pt) {
          withPt++;
        }
        if (!marker) {
          continue;
        }
        markers++;
        if (!pt) {
          bad.push(`${where}: marker without P/T`);
          continue;
        }
        const a = marker.getBoundingClientRect();
        const b = pt.getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) {
          bad.push(`${where}: marker overlaps P/T (${Math.round(w)}x${Math.round(h)})`);
        }
      }
      return { bad, markers, withPt };
    });
    expect(report.markers).toBeGreaterThan(0);
    expect(report.markers).toBeLessThanOrEqual(report.withPt);
    expect(report.bad).toEqual([]);
  });
}
