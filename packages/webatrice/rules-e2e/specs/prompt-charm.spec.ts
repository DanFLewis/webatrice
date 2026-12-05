import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, handCards, playFromHand, putOnLibraryTop, startGame } from '../helpers';
import { promptDialog, promptLocator } from '../helpers-prompts';

// A modal spell asks its controller which mode to run (server prompt, PICK_MODE). The per-spec deck
// makes the hand exactly the deck list and putOnLibraryTop fixes the next draw, so no random draw decides it.
const DECK = [['Twin Study', 2], ['Forest', 4]] as const;

test('a Charm spell prompts for its mode and runs the chosen one', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host); // the whole deck: the hand is exactly the deck list
  await putOnLibraryTop(host, 'Forest'); // the card the Draw mode will take
  await expect(handCards(host)).toHaveCount(5);
  await playFromHand(host, 'Twin Study');
  const stack = host.page.getByTestId('shared-stack');
  await expect(stack.getByRole('option').filter({ hasText: 'Twin Study' })).toHaveCount(1);
  const before = 4;
  await host.page.getByTestId('stack-resolve').click();

  const prompt = await promptDialog(host);
  expect(prompt.title).toMatch(/Twin Study/);
  expect(prompt.options.join('|')).toMatch(/draw a card/i);
  expect(prompt.options.join('|')).toMatch(/gain 3 life/i);
  // Only the caster is asked.
  await expect(promptLocator(guest)).toHaveCount(0);
  await prompt.answer(/draw a card/i);

  await expect(handCards(host)).toHaveCount(before + 1);
  await expect(stack.getByRole('option')).toHaveCount(0);
});
