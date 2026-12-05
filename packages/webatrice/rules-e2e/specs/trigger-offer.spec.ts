import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, handCards, playFromHand, putOnLibraryTop, startGame, stackMenu, type Player } from '../helpers';
import { expectLog } from '../helpers-prompts';

// Known deck: the hand is exactly this list, and a Mountain is put on the library top for the draw.
const DECK = [['Elvish Visionary', 2], ['Forest', 4], ['Mountain', 2]] as const;
const HAND = 8;

// (c) A trigger offer lands on the stack ("Resolve it to run, or move it off the
// stack to decline"). Accept, decline, or ignore it: nothing modal blocks play.

async function putVisionaryOnBattlefield(host: Player): Promise<void> {
  await drawAll(host);
  await putOnLibraryTop(host, 'Mountain');
  await playFromHand(host, 'Forest');
  await playFromHand(host, 'Elvish Visionary');
  await stackMenu(host, 'Elvish Visionary', /^play$/i); // permanents are put into play by hand
  await expect(host.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: /trigger/i })).toHaveCount(1);
  await expect(handCards(host)).toHaveCount(HAND - 3);
}

test('accepting the offered trigger runs it', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await putVisionaryOnBattlefield(host);
  await host.page.getByTestId('stack-resolve').click();
  await expect(handCards(host)).toHaveCount(HAND - 2); // the trigger drew a card
  await expectLog(host, /draws 1 card/i);
  await expect(host.page.getByTestId('shared-stack').getByRole('option')).toHaveCount(0);
});

test('declining the offered trigger drops it without drawing', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await putVisionaryOnBattlefield(host);
  await stackMenu(host, /trigger/i, /^move to$/i);
  await host.page.getByRole('menuitem', { name: /exile/i }).click();
  await expect(host.page.getByTestId('shared-stack').getByRole('option')).toHaveCount(0);
  await expect(handCards(host)).toHaveCount(HAND - 3);
});

test('ignoring the offer does not block play', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: DECK });
  await putVisionaryOnBattlefield(host);
  // Offer still pending, no dialog open: keep playing.
  await expect(host.page.getByRole('dialog')).toHaveCount(0);
  await playFromHand(host, 'Forest');
  await expect(host.game.cardsOnBoard().filter({ hasText: 'Forest' })).toHaveCount(2);
  await expect(host.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: /trigger/i })).toHaveCount(1);
  // The opponent is not asked anything either.
  await expect(guest.page.getByRole('dialog')).toHaveCount(0);
});
