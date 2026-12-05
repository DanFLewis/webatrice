import { expect, test } from '../../e2e/fixtures/test';
import { DRAWN, drawAll, handCards, playFromHand, stackMenu, startGame, type Player } from '../helpers';

// (c) A trigger offer lands on the stack ("Resolve it to run, or move it off the
// stack to decline"). Accept, decline, or ignore it: nothing modal blocks play.

async function putVisionaryOnBattlefield(host: Player): Promise<void> {
  await drawAll(host);
  await playFromHand(host, 'Forest');
  await playFromHand(host, 'Elvish Visionary');
  await stackMenu(host, 'Elvish Visionary', /^play$/i); // permanents are put into play by hand
  await expect(host.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: /trigger/i })).toHaveCount(1);
  await expect(handCards(host)).toHaveCount(DRAWN - 2);
}

test('accepting the offered trigger runs it', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true);
  await putVisionaryOnBattlefield(host);
  await host.page.getByTestId('stack-resolve').click();
  await expect(handCards(host)).toHaveCount(DRAWN - 1); // the trigger drew a card
  await expect(host.page.getByTestId('shared-stack').getByRole('option')).toHaveCount(0);
});

test('declining the offered trigger drops it without drawing', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true);
  await putVisionaryOnBattlefield(host);
  await stackMenu(host, /trigger/i, /^move to$/i);
  await host.page.getByRole('menuitem', { name: /exile/i }).click();
  await expect(host.page.getByTestId('shared-stack').getByRole('option')).toHaveCount(0);
  await expect(handCards(host)).toHaveCount(DRAWN - 2);
});

test('ignoring the offer does not block play', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true);
  await putVisionaryOnBattlefield(host);
  // Offer still pending, no dialog open: keep playing.
  await expect(host.page.getByRole('dialog')).toHaveCount(0);
  await playFromHand(host, 'Forest');
  await expect(host.game.cardsOnBoard().filter({ hasText: 'Forest' })).toHaveCount(2);
  await expect(host.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: /trigger/i })).toHaveCount(1);
  // The opponent is not asked anything either.
  await expect(guest.page.getByRole('dialog')).toHaveCount(0);
});
