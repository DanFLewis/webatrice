import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, handCards, putOnLibraryTop, startGame } from '../helpers';
import { promptDialog, promptLocator } from '../helpers-prompts';
import { castAndResolve, expectLife, expectNoPrompt } from '../helpers-picks';

// "You may" (Optional$ True) asks the controller yes or no before the effect runs (a CONFIRM prompt);
// ChoosePlayer asks for a player (PICK_PLAYER). Both are only asked of the caster.
const DECK = [['Test Boon', 1], ['Test Favor', 1], ['Forest', 6]] as const;
const HAND = 6; // 8 cards drawn, two Forests put back on the library

test('an optional effect asks yes or no: Yes runs it', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await putOnLibraryTop(host, 'Forest');
  await putOnLibraryTop(host, 'Forest');
  await castAndResolve(host, 'Test Boon');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('confirm');
  expect(prompt.title).toMatch(/Test Boon/);
  expect(prompt.options.join('|')).toMatch(/yes/i);
  expect(prompt.options.join('|')).toMatch(/no/i);
  await expect(promptLocator(guest)).toHaveCount(0);
  await prompt.answer(/^yes/i);

  await expect(handCards(host)).toHaveCount(HAND - 1 + 2);
  await expect.poll(() => host.game.zoneStackCount('grave')).toBe(1);
});

test('an optional effect asks yes or no: No leaves the state unchanged and play continues', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await putOnLibraryTop(host, 'Forest');
  await putOnLibraryTop(host, 'Forest');
  await castAndResolve(host, 'Test Boon');

  const prompt = await promptDialog(host);
  await prompt.answer(/^no/i);

  await expectNoPrompt(host);
  await expect(handCards(host)).toHaveCount(HAND - 1); // nothing drawn
  await expect(host.page.getByTestId('shared-stack').getByRole('option')).toHaveCount(0);
});

test('an optional prompt can be left unanswered: nothing modal blocks play', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await castAndResolve(host, 'Test Boon');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('confirm');
  // Play something else with the prompt still open: the floating panel does not block the board.
  await host.game.playCardFromHand('Forest');
  await expect(host.game.cardsOnBoard().filter({ hasText: 'Forest' })).toHaveCount(1);
  await prompt.cancel();
  await expect(promptLocator(host)).toHaveCount(0);
});

test('ChoosePlayer asks the caster for a player and the effect uses the choice', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await castAndResolve(host, 'Test Favor');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('options');
  expect(prompt.title).toMatch(/Test Favor/);
  expect(prompt.options).toHaveLength(2); // both players
  await expect(promptLocator(guest)).toHaveCount(0);
  await prompt.answer(host.name);

  await expectLife(host, 25);
});
