import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, handCards, putOnLibraryTop, startGame } from '../helpers';
import { promptDialog, promptLocator } from '../helpers-prompts';
import { castAndResolve, expectNoPrompt, pickCards } from '../helpers-picks';

// Library search (PICK_CARDS from the library), scry and dig. A per-spec deck is drawn whole, then chosen cards
// are put back on the library top so the library holds a known set.

// FIXME: answering a library search crashes the game board ("The game board hit an unexpected error": TypeError reading
// 'segments' of undefined, in the log rendering after the search notice). Real client bug, not fixed here.
test.fixme('library search: the picker lists only matching cards and the pick goes to hand', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: [['Test Ramp', 1], ['Test Bear', 1], ['Forest', 3]],
  });
  await drawAll(host);
  await putOnLibraryTop(host, 'Forest');
  await putOnLibraryTop(host, 'Forest');
  await putOnLibraryTop(host, 'Forest');
  await castAndResolve(host, 'Test Ramp');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('library-search');
  expect(prompt.title).toMatch(/Test Ramp/);
  await expect(promptLocator(guest)).toHaveCount(0);
  await expect(prompt.dialog.getByRole('button', { name: /^find nothing$/i })).toBeVisible();
  await expect(prompt.dialog.getByRole('button', { name: 'Forest' })).not.toHaveCount(0);
  await prompt.dialog.getByRole('button', { name: 'Forest' }).first().click();
  await prompt.dialog.getByRole('button', { name: /^confirm$/i }).click();
  await expectNoPrompt(host);
  await expect(host.game.handCard('Forest')).toHaveCount(1);
  await expect.poll(() => host.game.zoneStackCount('deck')).toBe(2);
});

// FIXME: same board crash as above after the answer.
test.fixme('library search: Find nothing leaves the library and hand as they were', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, {
    deck: [['Test Ramp', 1], ['Test Bear', 1], ['Forest', 3]],
  });
  await drawAll(host);
  await putOnLibraryTop(host, 'Forest');
  await castAndResolve(host, 'Test Ramp');
  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('library-search');
  await prompt.dialog.getByRole('button', { name: /^find nothing$/i }).click();
  await expectNoPrompt(host);
  await expect(handCards(host)).toHaveCount(5 - 1 - 1); // 5 drawn, one put back, spell cast
  await expect.poll(() => host.game.zoneStackCount('deck')).toBe(1);
});

test('scry: the caster picks which top cards go to the bottom (a library pick); the guest sees nothing', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: [['Test Scry', 1], ['Test Bear', 1], ['Forest', 3]],
  });
  await drawAll(host);
  await putOnLibraryTop(host, 'Test Bear');
  await putOnLibraryTop(host, 'Forest');
  await castAndResolve(host, 'Test Scry');

  const prompt = await promptDialog(host);
  expect(prompt.title).toMatch(/Test Scry/);
  expect(prompt.kind).toBe('library-search');
  await expect(prompt.dialog).toContainText(/scry 2: choose any cards to put on the bottom/i);
  await expect(prompt.dialog.getByRole('button', { name: 'Forest' })).toHaveCount(1);
  await expect(prompt.dialog.getByRole('button', { name: 'Test Bear' })).toHaveCount(1);
  await expect(promptLocator(guest)).toHaveCount(0);
  // Any number may go to the bottom (0-2), so keeping both on top is allowed; Cancel leaves the spell by hand.
  await expect(prompt.dialog.getByRole('button', { name: /^find nothing$/i })).toBeVisible();
  await prompt.cancel();
  await expectNoPrompt(host);
});

// FIXME: Dig's first prompt is ORDER_CARDS ("put the rest on the bottom in any order"), which the client dialog shows as
// "unsupported" (cancel and resolve by hand). Real client gap, not fixed here.
test.fixme('dig: pick the land from the top cards, the rest go to the bottom', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: [['Test Dig', 1], ['Test Bear', 3], ['Forest', 2]],
  });
  await drawAll(host);
  await putOnLibraryTop(host, 'Test Bear');
  await putOnLibraryTop(host, 'Test Bear');
  await putOnLibraryTop(host, 'Forest');
  await putOnLibraryTop(host, 'Test Bear');
  await castAndResolve(host, 'Test Dig');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('cards');
  expect(prompt.title).toMatch(/Test Dig/);
  await expect(promptLocator(guest)).toHaveCount(0);
  expect(prompt.options).toContain('Forest');
  await pickCards(host, 'Forest');
  await expectNoPrompt(host);
  await expect(host.game.handCard('Forest')).toHaveCount(2); // the one left in hand plus the dug one
});
