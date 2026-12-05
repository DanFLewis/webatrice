import { expect, test } from '../../e2e/fixtures/test';
import { battlefieldCard, drawAll, handCards, putOnLibraryTop, startGame } from '../helpers';
import { promptDialog, promptLocator } from '../helpers-prompts';
import { castAndResolve, enterBattlefield, expectNoPrompt, pickCards } from '../helpers-picks';

// Pick dialogs: a discard (PICK_CARDS), choose a color or a creature type as a permanent enters (PICK_MODE through
// the ETB replacement), enters as a copy (PICK_CARDS).

test('discard: the caster picks a card from hand, Confirm needs a pick, the card goes to the graveyard', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: [['Test Rummage', 1], ['Test Bear', 1], ['Forest', 4]],
  });
  await drawAll(host);
  await putOnLibraryTop(host, 'Forest'); // what the rummage draws
  await castAndResolve(host, 'Test Rummage');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('cards');
  expect(prompt.title).toMatch(/Test Rummage/);
  expect(prompt.options).toContain('Test Bear');
  await expect(promptLocator(guest)).toHaveCount(0);
  // min 1: Confirm stays disabled until a card is picked.
  await expect(prompt.dialog.getByRole('button', { name: /^confirm$/i })).toBeDisabled();
  await pickCards(host, 'Test Bear');

  // Hand: 6 drawn, one put back, spell cast, one discarded, one drawn.
  await expect(handCards(host)).toHaveCount(6 - 1 - 1 - 1 + 1);
  await expect(host.game.handCard('Test Bear')).toHaveCount(0);
  await expect.poll(() => host.game.zoneStackCount('grave')).toBe(2); // the spell and the discard
});

test('choose a color as a permanent enters: the dialog lists colors and the permanent enters', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: [['Test Hue', 1], ['Forest', 3]] });
  await drawAll(host);
  await enterBattlefield(host, 'Test Hue');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('options');
  expect(prompt.title).toMatch(/Test Hue/);
  expect(prompt.options.join('|')).toMatch(/red/i);
  expect(prompt.options.join('|')).not.toMatch(/black/i); // Exclude$ black
  await expect(promptLocator(guest)).toHaveCount(0);
  await prompt.answer(/^red/i);

  await expectNoPrompt(host);
  await expect(battlefieldCard(host, 'Test Hue')).toHaveCount(1);
});

test('choose a creature type as a permanent enters: the choice drives the static bonus', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, {
    deck: [['Test Adaptive', 1], ['Test Elf', 1], ['Test Bear', 1], ['Forest', 2]],
  });
  await drawAll(host);
  await enterBattlefield(host, 'Test Elf');
  await enterBattlefield(host, 'Test Bear');
  await enterBattlefield(host, 'Test Adaptive');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('options');
  expect(prompt.options.join('|')).toMatch(/elf/i);
  expect(prompt.options.join('|')).toMatch(/bear/i);
  await prompt.answer(/^elf/i);

  await expectNoPrompt(host);
  // Elf is chosen: the Elf is 2/2, the Bear stays 2/2 (not 3/3).
  await expect(battlefieldCard(host, 'Test Elf')).toContainText('2/2');
  await expect(battlefieldCard(host, 'Test Bear')).toContainText('2/2');
});

test('enters as a copy: pick the creature to copy and the copy shows its source', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: [['Test Clone', 1], ['Test Bear', 1], ['Forest', 2]],
  });
  await drawAll(host);
  await enterBattlefield(host, 'Test Bear');
  await enterBattlefield(host, 'Test Clone');

  // The copy replacement is optional: first yes or no, then which creature.
  let prompt = await promptDialog(host);
  if (prompt.kind === 'confirm') {
    await prompt.answer(/^yes/i);
    prompt = await promptDialog(host);
  }
  expect(prompt.kind).toBe('cards');
  expect(prompt.options).toContain('Test Bear');
  await expect(promptLocator(guest)).toHaveCount(0);
  await pickCards(host, 'Test Bear');

  await expectNoPrompt(host);
  await expect(host.game.cardsOnBoard().filter({ hasText: 'Test Bear' })).toHaveCount(2);
  await expect(battlefieldCard(host, 'Test Clone')).toHaveAttribute('aria-label', /Copy of: Test Bear/);
});

test('enters as a copy: declining enters it as itself', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, {
    deck: [['Test Clone', 1], ['Test Bear', 1], ['Forest', 2]],
  });
  await drawAll(host);
  await enterBattlefield(host, 'Test Bear');
  await enterBattlefield(host, 'Test Clone');
  const prompt = await promptDialog(host);
  if (prompt.kind === 'confirm') {
    await prompt.answer(/^no/i);
  } else {
    await prompt.cancel();
  }
  await expectNoPrompt(host);
  await expect(battlefieldCard(host, 'Test Clone')).toHaveCount(1);
  await expect(battlefieldCard(host, 'Test Clone')).not.toHaveAttribute('aria-label', /Copy of/);
});
