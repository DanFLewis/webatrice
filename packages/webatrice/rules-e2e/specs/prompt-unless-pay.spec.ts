import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, startGame } from '../helpers';
import { promptDialog, promptLocator } from '../helpers-prompts';
import { addMana, castAndResolve, expectLife, expectNoPrompt, manaPip } from '../helpers-picks';

// UNLESS_PAY (server kind 7): "gain 2 life unless you pay {1}". The payer is the spell's controller here
// (UnlessPayer$ You), so one player suffices; an opponent payer needs a second acting player (E2E-B's guest helpers).
const DECK = [['Test Tax', 1], ['Forest', 3]] as const;

test('Pay spends the mana from the pool and the effect does not happen', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await addMana(host, 'G', 1);
  await castAndResolve(host, 'Test Tax');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('unless-pay');
  expect(prompt.title).toMatch(/Test Tax/);
  expect(prompt.dialog).toContainText(/pay 1, or the effect of Test Tax happens/i);
  await expect(promptLocator(guest)).toHaveCount(0);
  await prompt.answer(/^pay/i);

  await expect(manaPip(host, 'G')).toHaveAttribute('aria-valuenow', '0');
  await expectLife(host, 20);
  await expectNoPrompt(host);
});

test('Declining to pay lets the effect happen and keeps the mana', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await addMana(host, 'G', 1);
  await castAndResolve(host, 'Test Tax');

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('unless-pay');
  await prompt.answer(/^(don't|decline|do not)/i);

  await expectLife(host, 22);
  await expect(manaPip(host, 'G')).toHaveAttribute('aria-valuenow', '1');
});

test('with an empty pool the prompt still appears and declining runs the effect', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: DECK });
  await drawAll(host);
  await castAndResolve(host, 'Test Tax');
  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('unless-pay');
  await prompt.answer(/^(don't|decline|do not)/i);
  await expectLife(host, 22);
});
