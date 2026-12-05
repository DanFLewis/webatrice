import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, startGame, stackMenu } from '../helpers';
import { addMana, castFromHand, manaPip } from '../helpers-picks';

// X costs: "Pay cost..." on an X spell asks for X, the server prices the plan at it (Command_PayCost.x), and paying
// sends the chosen X; the server answers with x_paid, which the dialog shows.
test('Pay cost on an X spell shows its cost and lets the caster choose X', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: [['Test Insight', 1], ['Forest', 4]] });
  await drawAll(host);
  await addMana(host, 'G', 2);
  await addMana(host, 'U', 1);
  await castFromHand(host, 'Test Insight');
  await stackMenu(host, 'Test Insight', /^pay cost/i);
  const dialog = host.page.getByRole('dialog', { name: /Test Insight/ });
  await expect(dialog).toBeVisible();

  // The cost has X and cannot be priced until the caster picks one: no Pay yet.
  await expect(dialog.getByRole('spinbutton')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^pay/i })).toBeDisabled();

  await dialog.getByRole('spinbutton').fill('2');
  await expect(host.page.getByTestId('pay-cost-x-paid')).toContainText('2');
  await expect(host.page.getByTestId('pay-cost-cost')).toContainText(/U/);
  await expect(host.page.getByTestId('pay-cost-cost')).not.toContainText(/X/);

  await dialog.getByRole('button', { name: /^pay/i }).click();
  await expect(dialog).toHaveCount(0);
  await expect(manaPip(host, 'G')).toHaveAttribute('aria-valuenow', '0');
  await expect(manaPip(host, 'U')).toHaveAttribute('aria-valuenow', '0');
});
