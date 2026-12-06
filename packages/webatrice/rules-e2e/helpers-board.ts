// Board helpers for the targeting, combat, stack-order and counterspell specs: the second player acting,
// a turn and phase driver, arrows drawn with the mouse, and battlefield state locators. Kept apart from
// helpers.ts and helpers-prompts.ts so parallel spec files do not collide with them.

import { expect, type Locator } from '@playwright/test';

import { stackMenu, type Player } from './helpers';

// ---- Guest actions -------------------------------------------------------------------------------

/** Either seat acts through the same helpers (`playFromHand(guest, ...)`, `stackMenu(guest, ...)`); this is the Resolve button. */
export async function resolveTop(player: Player): Promise<void> {
  await player.page.getByTestId('stack-resolve').click();
}

/** Cards in the shared stack, as seen by `player`. */
export function sharedStackItems(player: Player): Locator {
  return player.page.getByTestId('shared-stack').getByRole('option');
}

/** Right-click a stack item and pick a menu entry, for either seat. */
export { stackMenu };

// ---- Turn and phase driver -----------------------------------------------------------------------

export const PHASE = {
  untap: 0,
  upkeep: 1,
  draw: 2,
  main1: 3,
  beginCombat: 4,
  declareAttackers: 5,
  declareBlockers: 6,
  combatDamage: 7,
  endCombat: 8,
  main2: 9,
  end: 10,
} as const;
export type PhaseName = keyof typeof PHASE;

/** The phase-track button of a phase (the active one has aria-current="step"). */
export function phaseButton(player: Player, phase: PhaseName): Locator {
  return player.page.getByTestId('phase-bar').locator(`button[data-phase="${PHASE[phase]}"]`);
}

/** Name shown in the turn bar as the active player (the whole "<name>'s turn" label). */
export function turnLabel(player: Player): Locator {
  return player.page.getByTestId('turn-bar-active');
}

export async function expectActive(player: Player, who: Player): Promise<void> {
  await expect(turnLabel(player)).toContainText(who.name);
}

/** The player whose turn it is clicks a phase on the track and waits for it to be the current step. */
export async function passTo(player: Player, phase: PhaseName): Promise<void> {
  // Outside combat the combat steps are folded into a "Combat" group whose panel opens on hover.
  if (PHASE[phase] >= PHASE.beginCombat && PHASE[phase] <= PHASE.endCombat && (await phaseButton(player, phase).count()) === 0) {
    await player.page.getByTestId('phase-bar').locator('[data-phase-group="combat"]').hover();
  }
  await phaseButton(player, phase).click();
  await expect(phaseButton(player, phase)).toHaveAttribute('aria-current', 'step');
}

/** The active player passes the turn (Game menu > Next turn); waits until `next` is the active player. */
export async function nextTurn(player: Player, next: Player): Promise<void> {
  await player.game.clickGameMenuItem('GameMenu.item.nextTurn');
  await expectActive(player, next);
  await expectActive(next, next);
}

// ---- Arrows --------------------------------------------------------------------------------------

/** The player panel of `owner` as an arrow target (life total block). */
export function playerTarget(viewer: Player, owner: Player): Locator {
  const board = owner === viewer ? viewer.game.localBoard : viewer.game.opponentBoard;
  return board.locator('[data-arrow-target-kind="player"]').first();
}

/**
 * Draw an arrow with the right mouse button from `source` (a card on the board or on the stack) to `target`,
 * as the app's arrow drag expects (mousedown button 2, move past the threshold, release over the target).
 */
export async function drawArrow(
  player: Player,
  source: Locator,
  target: Locator,
  /** Where on the source to press, as fractions of its box (default the centre). A committed arrow starts at the centre and covers it, so a second arrow from the same card needs another point. */
  from: { x: number; y: number } = { x: 0.5, y: 0.5 },
  /** Where on the target to release, as fractions of its box (stack cards overlap, so a covered centre may belong to the card above). */
  to: { x: number; y: number } = { x: 0.5, y: 0.5 },
): Promise<void> {
  const { page } = player;
  await source.scrollIntoViewIfNeeded();
  const s = await source.boundingBox();
  await target.scrollIntoViewIfNeeded();
  const t = await target.boundingBox();
  if (!s || !t) {
    throw new Error('drawArrow: source or target is not visible');
  }
  const sx = s.x + s.width * from.x;
  const sy = s.y + s.height * from.y;
  await page.mouse.move(sx, sy);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(sx + 12, sy + 12, { steps: 3 });
  await page.mouse.move(t.x + t.width * to.x, t.y + t.height * to.y, { steps: 12 });
  await page.mouse.up({ button: 'right' });
}

/** The committed arrows drawn on this player's page. */
export function arrows(player: Player): Locator {
  return player.page.getByTestId('game-arrow-overlay').locator('path[data-testid^="arrow-"]');
}

/** Legal targets are marked `data-valid-target` while a stack spell is hovered or an arrow is aimed from it. */
export function validTargetMarks(player: Player): Locator {
  return player.page.locator('[data-valid-target]');
}

export async function expectValidTarget(target: Locator, legal = true): Promise<void> {
  if (legal) {
    await expect(target).toHaveAttribute('data-valid-target', '');
  } else {
    await expect(target).not.toHaveAttribute('data-valid-target', '');
  }
}

// ---- Battlefield state ---------------------------------------------------------------------------

/** Tapped cards are rotated 90 degrees in place (the style is on a wrapper inside the card or on the card). */
export async function isTapped(card: Locator): Promise<boolean> {
  return card.first().evaluate((el) => {
    const rotated = (n: Element) => (n as HTMLElement).style.transform.includes('rotate(90deg)');
    return rotated(el) || Array.from(el.querySelectorAll('*')).some(rotated);
  });
}

export async function expectTapped(card: Locator, tapped = true): Promise<void> {
  await expect.poll(() => isTapped(card)).toBe(tapped);
}

/** Damage marked on a creature: the "-N" badge, 0 when there is none. */
export async function damageOn(card: Locator): Promise<number> {
  const badge = card.first().getByTestId('damage-badge');
  if ((await badge.count()) === 0) {
    return 0;
  }
  return Number(((await badge.textContent()) ?? '').replace(/[^0-9]/g, '')) || 0;
}

export async function expectDamage(card: Locator, damage: number): Promise<void> {
  await expect.poll(() => damageOn(card)).toBe(damage);
}

/** The card's tooltip carries its name, counters and damage lines. */
export function cardTitle(card: Locator): Locator {
  return card.first().locator('[title]').first();
}

/** Life total of `owner` as `viewer` sees it. */
export async function lifeOf(viewer: Player, owner: Player): Promise<number> {
  const board = owner === viewer ? viewer.game.localBoard : viewer.game.opponentBoard;
  const text = await board.locator('span.font-modern.tabular-nums').first().textContent();
  return Number((text ?? '').replace(/[^0-9-]/g, ''));
}

export async function expectLife(viewer: Player, owner: Player, life: number): Promise<void> {
  await expect.poll(() => lifeOf(viewer, owner)).toBe(life);
}

/** Cards in `owner`'s graveyard pile, read from the viewer's page (the pile shows its count to both seats). */
export async function graveCount(viewer: Player, owner: Player): Promise<number> {
  return owner === viewer
    ? viewer.game.zoneStackCount('grave')
    : viewer.game.zoneStackCount('grave', viewer.game.opponentBoard);
}

/** Hand card > Move to > Battlefield (the way a creature gets onto the board without Resolve on a permanent spell). */
export async function putOnBattlefield(player: Player, cardName: string): Promise<void> {
  await player.game.moveViaCardMenu(player.game.handCard(cardName), 'table');
}

/** Card context menu > Tap / Untap. */
export async function toggleTap(player: Player, card: Locator): Promise<void> {
  await card.first().click({ button: 'right' });
  await player.page.getByRole('menuitem', { name: /^tap \/ untap$/i }).click();
}

/** Right-click a battlefield card and walk a menu path ("Attack", "<opponent>"): hover the parents, click the last. */
export async function cardMenuPath(player: Player, card: Locator, ...path: Array<string | RegExp>): Promise<void> {
  await card.first().click({ button: 'right' });
  for (let i = 0; i < path.length; i++) {
    const item = player.page.getByRole('menu').getByText(path[i]).last();
    if (i < path.length - 1) {
      await item.hover();
    } else {
      await item.click();
    }
  }
}
