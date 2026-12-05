import { expect, test } from '../../e2e/fixtures/test';
import { battlefieldCard, drawAll, handCards, playFromHand, startGame } from '../helpers';
import { expectTapped, resolveTop, sharedStackItems } from '../helpers-board';

async function stackNames(player: Parameters<typeof sharedStackItems>[0]): Promise<string[]> {
  return (await sharedStackItems(player).allTextContents()).map((t) => (/Quick Study|Test Cantrip/.exec(t) ?? [''])[0]);
}

test("both players' spells share one stack and resolve top first", async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: { host: [['Quick Study', 2], ['Forest', 3]], guest: [['Test Cantrip', 2], ['Mountain', 3]] },
  });
  await Promise.all([drawAll(host, 3), drawAll(guest, 3)]);
  const hostHand = await handCards(host).count();
  const guestHand = await handCards(guest).count();

  await playFromHand(host, 'Quick Study');
  await expect(sharedStackItems(guest)).toHaveCount(1);
  await playFromHand(guest, 'Test Cantrip');
  for (const p of [host, guest]) {
    await expect(sharedStackItems(p)).toHaveCount(2);
    // Same order on both pages: first cast at the bottom, the latest on top.
    expect(await stackNames(p)).toEqual(['Quick Study', 'Test Cantrip']);
  }

  // The top item is the guest's: only the guest gets the Resolve button.
  await expect(host.page.getByTestId('stack-waiting')).toBeVisible();
  await expect(host.page.getByTestId('stack-resolve')).toHaveCount(0);
  await resolveTop(guest);
  for (const p of [host, guest]) {
    await expect(sharedStackItems(p)).toHaveCount(1);
    expect(await stackNames(p)).toEqual(['Quick Study']);
  }
  await expect(handCards(guest)).toHaveCount(guestHand - 1 + 1); // cast one, drew one

  await resolveTop(host);
  for (const p of [host, guest]) {
    await expect(sharedStackItems(p)).toHaveCount(0);
  }
  await expect(handCards(host)).toHaveCount(hostHand - 1 + 2); // cast one, drew two
});

// PERM-RESOLVE: Resolve on a permanent spell is refused ("not a spell with an effect to resolve") by servatrice
// builds before the fix; the stack's Play entry is the way today.
test.fixme('Resolve on a creature spell puts it onto the battlefield (PERM-RESOLVE, needs a server with the fix)', async ({ newContext }) => {
  const { host } = await startGame(() => newContext(), true, { deck: [['Grizzly Bears', 2], ['Forest', 2]] });
  await drawAll(host);
  await playFromHand(host, 'Grizzly Bears');
  await expect(sharedStackItems(host)).toHaveCount(1);
  await resolveTop(host);
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expect(battlefieldCard(host, 'Grizzly Bears')).toHaveCount(1);
  await expectTapped(battlefieldCard(host, 'Grizzly Bears'), false);
});
