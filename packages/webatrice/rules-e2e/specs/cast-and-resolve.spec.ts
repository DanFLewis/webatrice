import { expect, test } from '../../e2e/fixtures/test';
import { DRAWN, battlefieldCard, drawAll, handCards, playFromHand, startGame } from '../helpers';

// (b) Play a land, cast a spell onto the stack and resolve it with the Resolve button.
test('land to the battlefield, spell to the stack, Resolve moves it to the graveyard', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true);
  await drawAll(host);

  await playFromHand(host, 'Forest');
  await expect(battlefieldCard(host, 'Forest')).toHaveCount(1);
  // The opponent sees the land too.
  await expect(guest.game.cardsOnBoard(guest.game.opponentBoard).filter({ hasText: 'Forest' })).toHaveCount(1);

  await playFromHand(host, 'Quick Study');
  const stack = host.page.getByTestId('shared-stack');
  await expect(stack.getByRole('option').filter({ hasText: 'Quick Study' })).toHaveCount(1);
  await expect(handCards(host)).toHaveCount(DRAWN - 2);

  await host.page.getByTestId('stack-resolve').click();

  await expect(stack.getByRole('option')).toHaveCount(0);
  // Drew two cards, the spell sits in the graveyard.
  await expect(handCards(host)).toHaveCount(DRAWN);
  await expect.poll(() => host.game.zoneStackCount('grave')).toBe(1);
});
