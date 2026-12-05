import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, startGame, stackMenu } from '../helpers';
import { addMana, castFromHand } from '../helpers-picks';

// Still failing against the current server: the client sends no X in Command_PayCost and PayCostDialog has no X input
// (the vendored protocol predates Command_PayCost.x / Response_PayCost.x_paid), so the plan shows an empty cost.
// X costs. The cast-time X chooser (CastManaDialog) needs the card database (lookupCard), which the offline harness
// does not have, and the stack's "Pay cost..." plan for an X spell shows "The server cannot work this cost out"
// with an empty Cost line (the cost is not sent for the fixture card), so there is no X dialog to drive yet.
test.fixme('Pay cost on an X spell shows its cost and lets the caster choose X', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: [['Test Insight', 1], ['Forest', 4]] });
  await drawAll(host);
  await addMana(host, 'G', 2);
  await addMana(host, 'U', 1);
  await castFromHand(host, 'Test Insight');
  await stackMenu(host, 'Test Insight', /^pay cost/i);
  const dialog = host.page.getByRole('dialog', { name: /Test Insight/ });
  await expect(dialog).toBeVisible();
  await expect(host.page.getByTestId('pay-cost-cost')).toContainText(/X/);
});
