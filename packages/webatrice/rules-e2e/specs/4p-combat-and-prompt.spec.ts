import { expect, test } from '../../e2e/fixtures/test';
import { drawAll } from '../helpers';
import { expectLife, passTo } from '../helpers-board';
import { castAndResolve, expectNoPrompt } from '../helpers-picks';
import { promptDialog, promptLocator } from '../helpers-prompts';
import { CORNER, expectFourSeatLayout, fillBattlefield, startFourPlayers } from '../helpers-4p';

// Suite 4 (a): four browser contexts. Every seat sees a four-cell board, defender chips split an attack across
// two opponents, both defenders get a block panel at once while the bystander gets none, and a server prompt
// reaches only the player it belongs to.

const DECK = [['Grizzly Bears', 4], ['Test Tax', 1], ['Forest', 2]] as const;

test('4-seat layout, split attack with simultaneous block panels, and a prompt for one seat only', async ({ newContext }) => {
  const { players } = await startFourPlayers(() => newContext(), DECK);
  const [a, b, c, d] = players;
  await Promise.all(players.map((p) => drawAll(p)));

  // ---- Layout: every browser sees four seats, itself plus three opponents ----
  for (const p of players) {
    await expectFourSeatLayout(p);
  }

  await fillBattlefield(a, 'Grizzly Bears', 2);
  await fillBattlefield(b, 'Grizzly Bears', 2);
  await fillBattlefield(c, 'Grizzly Bears', 2);
  await expect(a.game.cardsOnBoard()).toHaveCount(2);

  // ---- Declare attackers: one chip per opponent, one bear at B and one at C ----
  await passTo(a, 'declareAttackers');
  await expect(a.page.getByTestId('combat-bar')).toBeVisible();
  await expect(a.page.locator('[data-testid^="defender-chip-"]')).toHaveCount(3);
  const chip = (who: typeof a) => a.page.getByTestId('defender-chips').getByRole('button', { name: `Attack ${who.name}` });
  await chip(b).click();
  await expect(chip(b)).toHaveAttribute('aria-pressed', 'true');
  await a.game.cardsOnBoard().nth(0).click(CORNER);
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('1');
  await chip(c).click();
  await expect(chip(c)).toHaveAttribute('aria-pressed', 'true');
  await a.game.cardsOnBoard().nth(1).click({ force: true });
  await expect(a.page.getByTestId('combat-attacker-count')).toContainText('2');
  await a.page.keyboard.press('Escape');
  const rows = a.page.getByTestId('attack-summary-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: b.name })).toContainText('2 damage');
  await expect(rows.filter({ hasText: c.name })).toContainText('2 damage');
  await a.page.getByTestId('combat-confirm').click();
  for (const p of players) {
    await expect(p.page.getByTestId('combat-attacker-count')).toContainText('2');
  }

  // ---- Declare blockers: B and C see a panel at the same time, D (not attacked) and A do not ----
  await passTo(a, 'declareBlockers');
  await expect(b.page.getByTestId('block-panel')).toBeVisible();
  await expect(c.page.getByTestId('block-panel')).toBeVisible();
  await expect(d.page.getByTestId('block-panel')).toHaveCount(0);
  await expect(a.page.getByTestId('block-panel')).toHaveCount(0);
  await expect(b.page.getByTestId('block-also')).toContainText(`attacks ${c.name}`);
  await expect(c.page.getByTestId('block-also')).toContainText(`attacks ${b.name}`);
  await Promise.all([b, c].map((p) => p.page.getByTestId('combat-confirm-blocks').click()));
  await expect(b.page.getByTestId('block-panel')).toHaveCount(0);
  await expect(c.page.getByTestId('block-panel')).toHaveCount(0);

  // ---- Damage: unblocked bears hit B and C for 2 each; D is untouched ----
  await passTo(a, 'combatDamage');
  await a.page.getByTestId('combat-damage-preview').click();
  await a.page.getByTestId('combat-damage-confirm').click();
  await expectLife(b, b, 18);
  await expectLife(c, c, 18);
  await expectLife(d, d, 20);

  // ---- Prompt: A's "unless you pay" question shows on A's page only ----
  await castAndResolve(a, 'Test Tax');
  const prompt = await promptDialog(a);
  expect(prompt.kind).toBe('unless-pay');
  for (const p of [b, c, d]) {
    await expect(promptLocator(p)).toHaveCount(0);
  }
  await prompt.cancel().catch(() => prompt.answer(/^(no|decline|don't|do not)/i));
  await expectNoPrompt(a);
});
