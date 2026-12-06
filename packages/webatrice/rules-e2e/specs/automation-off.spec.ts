import { expect, test } from '../../e2e/fixtures/test';
import { DRAWN, drawAll, handCards, playFromHand, stackMenu, startGame } from '../helpers';
import { putOnBattlefield } from '../helpers-board';

// (d) The same actions with "Automate card effects" off: no automatic prompt, no trigger offer,
// no automation menu entries; play by hand still works.
test('automation off: no trigger offer, no prompt, manual play works', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), false);
  await drawAll(host);

  // Not Play: with the card data still loading, Play can send a land to the stack, which is not what this spec checks.
  await putOnBattlefield(host, 'Forest');
  await playFromHand(host, 'Elvish Visionary');
  const stack = host.page.getByTestId('shared-stack');
  await expect(stack.getByRole('option').filter({ hasText: 'Elvish Visionary' })).toHaveCount(1);

  // Automated games add "Pay cost..." to the stack card's menu; this one must not.
  await stack.getByRole('option').first().click({ button: 'right' });
  await expect(host.page.getByRole('menuitem', { name: /^play$/i })).toBeVisible();
  await expect(host.page.getByRole('menuitem', { name: /pay cost/i })).toHaveCount(0);
  await host.page.keyboard.press('Escape');

  // Put it into play by hand: the enters-the-battlefield trigger is not offered.
  await stackMenu(host, 'Elvish Visionary', /^play$/i);
  await expect(host.game.cardsOnBoard().filter({ hasText: 'Elvish Visionary' })).toHaveCount(1);
  await host.page.waitForTimeout(2_000); // time for the server to offer something if it were going to
  await expect(stack.getByRole('option')).toHaveCount(0);
  await expect(host.page.getByRole('dialog')).toHaveCount(0);
  await expect(guest.page.getByRole('dialog')).toHaveCount(0);
  await expect(handCards(host)).toHaveCount(DRAWN - 2); // no draw from the trigger
});
