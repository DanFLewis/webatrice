import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, startGame } from '../helpers';
import {
  arrows, drawArrow, expectLife, playerTarget, putOnBattlefield, resolveTop, sharedStackItems,
} from '../helpers-board';
import { promptDialog } from '../helpers-prompts';
import { castFromHand, expectNoPrompt } from '../helpers-picks';

const HOST_DECK = [['Test Split', 2], ['Forest', 2]] as const;
const GUEST_DECK = [['Grizzly Bears', 2], ['Mountain', 2]] as const;

// Test Split: "deal 2 damage divided as you choose among up to two targets" (DIVIDE, one amount per target).
async function aimSplitAtBearsAndGuest(host: Parameters<typeof drawAll>[0], guest: Parameters<typeof drawAll>[0]) {
  await putOnBattlefield(guest, 'Grizzly Bears');
  const bears = host.game.cardsOnBoard(host.game.opponentBoard).filter({ hasText: 'Grizzly Bears' });
  await expect(bears).toHaveCount(1);
  await castFromHand(host, 'Test Split');
  const split = sharedStackItems(host).filter({ hasText: 'Test Split' });
  await expect(split).toHaveCount(1);
  await drawArrow(host, split, bears);
  await drawArrow(host, split, playerTarget(host, guest), { x: 0.5, y: 0.9 });
  await expect(arrows(host)).toHaveCount(2);
  await resolveTop(host);
  return bears;
}

test('divide damage: the caster splits N among the targets and a bad split is refused', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: { host: HOST_DECK, guest: GUEST_DECK } });
  await Promise.all([drawAll(host), drawAll(guest)]);
  const bears = await aimSplitAtBearsAndGuest(host, guest);

  const prompt = await promptDialog(host);
  expect(prompt.kind).toBe('divide');
  expect(prompt.title).toMatch(/Test Split/);
  expect(prompt.options).toHaveLength(2);
  const confirm = prompt.dialog.getByRole('button', { name: /^confirm$/i });
  const shares = prompt.dialog.getByRole('spinbutton');
  await expect(shares).toHaveCount(2);
  // The server's even split starts in the boxes; 2 + 2 is more than the 2 to divide, so Confirm is refused.
  await shares.nth(0).fill('2');
  await shares.nth(1).fill('2');
  await expect(confirm).toBeDisabled();
  await expect(prompt.dialog.getByTestId('server-prompt-divide-progress')).toContainText(/4/);

  // All of it on the creature: it dies, the player is untouched.
  await shares.nth(0).fill('2');
  await shares.nth(1).fill('0');
  const toCreature = await prompt.dialog.getByRole('spinbutton').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(toCreature.reduce((a, b) => a + Number(b), 0)).toBe(2);
  // A zero share is under the minimum of 1 the server asks for, so the split is refused there too.
  await expect(confirm).toBeDisabled();

  await shares.nth(0).fill('1');
  await shares.nth(1).fill('1');
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(prompt.dialog).toBeHidden();
  await expectNoPrompt(host);
  await expectLife(host, guest, 19);
  await expect(bears).toHaveCount(1); // 1 damage does not kill a 2/2
});

test.fixme('remove a counter of any kind: the caster picks the counter kind', async () => {
  // Test Strip (RemoveCounter, CounterType$ Any) on a creature with two counter kinds; no helper puts counters on a card yet.
});
