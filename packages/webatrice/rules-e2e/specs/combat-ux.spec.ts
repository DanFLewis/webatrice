import { expect, test } from '../../e2e/fixtures/test';
import { drawAll } from '../helpers';
import { expectLife, passTo, putOnBattlefield } from '../helpers-board';
import { startGameN } from '../helpers-multi';

// Four seats: A attacks B with two Grizzly Bears and C with one, using defender chips and the attack summary.
// B and C block at the same time from their own block panels; D, who is not attacked, only sees the bar.

const DECK = [['Grizzly Bears', 3], ['Forest', 1]] as const;

// Stacked copies overlap on the board, so click each card's exposed top-left corner.
const corner = { position: { x: 3, y: 3 }, force: true } as const;

test('a four-player attack split across two defenders is blocked by both at once', async ({ newContext }) => {
  const { players } = await startGameN(() => newContext(), 4, DECK);
  const [a, b, c, d] = players;
  await Promise.all(players.map((p) => drawAll(p)));
  // A fields three bears, B and C two each (enough to block with one and keep one back).
  for (let i = 0; i < 3; i++) {
    await putOnBattlefield(a, 'Grizzly Bears');
  }
  for (const p of [b, c]) {
    await putOnBattlefield(p, 'Grizzly Bears');
    await putOnBattlefield(p, 'Grizzly Bears');
  }
  await expect(a.game.cardsOnBoard()).toHaveCount(3);

  // ---- Declare attackers ----
  await passTo(a, 'declareAttackers');
  const bar = a.page.getByTestId('combat-bar');
  await expect(bar).toBeVisible();
  await expect(a.page.getByTestId('attack-summary-row')).toHaveCount(0);
  await expect(a.page.getByTestId('attack-summary-skip')).toBeVisible();
  // One chip per opponent.
  await expect(a.page.locator('[data-testid^="defender-chip-"]')).toHaveCount(3);

  const chip = (who: typeof a) => a.page.getByTestId('defender-chips').getByRole('button', { name: `Attack ${who.name}` });
  await chip(b).click();
  await expect(chip(b)).toHaveAttribute('aria-pressed', 'true');
  await a.game.cardsOnBoard().nth(0).click(corner);
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('1');
  await a.game.cardsOnBoard().nth(1).click(corner);
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('2');
  await chip(c).click();
  await expect(chip(c)).toHaveAttribute('aria-pressed', 'true');
  await a.game.cardsOnBoard().nth(2).click({ force: true });
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('3');
  await a.page.keyboard.press('Escape');
  await expect(chip(c)).toHaveAttribute('aria-pressed', 'false');

  const rows = a.page.getByTestId('attack-summary-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: b.name })).toContainText('4 damage');
  await expect(rows.filter({ hasText: c.name })).toContainText('2 damage');
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('3');

  await a.page.getByTestId('combat-confirm').click();
  for (const p of players) {
    await expect(p.page.getByTestId('combat-attacker-count')).toContainText('3');
  }

  // ---- Declare blockers: both defenders at once ----
  await passTo(a, 'declareBlockers');
  await expect(b.page.getByTestId('block-panel')).toBeVisible();
  await expect(c.page.getByTestId('block-panel')).toBeVisible();
  await expect(d.page.getByTestId('block-panel')).toHaveCount(0);
  await expect(b.page.getByTestId('block-row')).toHaveCount(2);
  await expect(c.page.getByTestId('block-row')).toHaveCount(1);
  await expect(b.page.getByTestId('block-taking')).toContainText('Taking 4');
  await expect(c.page.getByTestId('block-taking')).toContainText('Taking 2');
  await expect(b.page.getByTestId('block-also')).toContainText(`attacks ${c.name}`);
  await expect(c.page.getByTestId('block-also')).toContainText(`attacks ${b.name}`);

  await Promise.all([b, c].map(async (p) => {
    await p.page.getByTestId('block-row-pick').first().click();
    await expect(p.page.getByTestId('block-add-slot')).toBeVisible();
    await p.game.cardsOnBoard().first().click(corner);
    await expect(p.page.getByTestId('block-blocker-chip')).toHaveCount(1);
  }));
  await expect(b.page.getByTestId('block-taking')).toContainText('Taking 2');
  await expect(c.page.getByTestId('block-taking')).toContainText('Taking 0');

  await Promise.all([b, c].map((p) => p.page.getByTestId('combat-confirm-blocks').click()));
  for (const p of players) {
    await expect(p.page.getByTestId('combat-blocker-count')).toContainText('2');
  }

  // ---- Damage: C's attacker trades with the blocker, B takes 2 from the unblocked bear ----
  await passTo(a, 'combatDamage');
  await a.page.getByTestId('combat-damage-preview').click();
  await a.page.getByTestId('combat-damage-confirm').click();
  await expectLife(b, b, 18);
  await expectLife(c, c, 20);
  await expectLife(d, d, 20);
});
