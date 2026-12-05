import { expect, test } from '../../e2e/fixtures/test';
import { battlefieldCard, drawAll, startGame } from '../helpers';
import {
  cardMenuPath, expectLife, expectTapped, graveCount, passTo, putOnBattlefield, resolveTop,
} from '../helpers-board';

const DECK = [['Grizzly Bears', 2], ['Forest', 2]] as const;

async function setup(newContext: Parameters<Parameters<typeof test>[2]>[0]['newContext']) {
  const g = await startGame(() => newContext(), true, { deck: DECK });
  await Promise.all([drawAll(g.host), drawAll(g.guest)]);
  await putOnBattlefield(g.host, 'Grizzly Bears');
  await putOnBattlefield(g.guest, 'Grizzly Bears');
  const attacker = battlefieldCard(g.host, 'Grizzly Bears');
  const blocker = battlefieldCard(g.guest, 'Grizzly Bears');
  await expect(attacker).toHaveCount(1);
  await expect(blocker).toHaveCount(1);
  return { ...g, attacker, blocker };
}

async function declareAttack(g: Awaited<ReturnType<typeof setup>>) {
  const { host, guest, attacker } = g;
  await passTo(host, 'declareAttackers');
  await cardMenuPath(host, attacker, /^attack$/i, new RegExp(`^${guest.name}$`));
  await host.page.getByTestId('combat-confirm').click();
  await expect(host.page.getByTestId('combat-attacker-count')).toContainText('1');
  // Both seats see the declared attack and the attacker is tapped.
  await expect(guest.page.getByTestId('combat-attacker-count')).toContainText('1');
  await expectTapped(attacker);
}

test('an unblocked attacker deals combat damage to the defending player', async ({ newContext }) => {
  const g = await setup(newContext);
  const { host, guest } = g;
  await declareAttack(g);
  await passTo(host, 'declareBlockers');
  await guest.page.getByTestId('combat-confirm-blocks').click();
  await expect(guest.page.getByTestId('combat-blocker-count')).toContainText('0');

  await passTo(host, 'combatDamage');
  await host.page.getByTestId('combat-damage-preview').click();
  await host.page.getByTestId('combat-damage-confirm').click();
  await expectLife(host, guest, 18);
  await expectLife(guest, guest, 18);
  await expect(g.blocker).toHaveCount(1);
});

test('a blocked attacker and its blocker trade in combat damage', async ({ newContext }) => {
  const g = await setup(newContext);
  const { host, guest } = g;
  await declareAttack(g);
  await passTo(host, 'declareBlockers');
  await cardMenuPath(guest, g.blocker, /^block$/i, /grizzly bears/i);
  await expect(guest.page.getByTestId('combat-blocker-count')).toContainText('1');
  await guest.page.getByTestId('combat-confirm-blocks').click();
  await expect(host.page.getByTestId('combat-blocker-count')).toContainText('1');

  await passTo(host, 'combatDamage');
  await host.page.getByTestId('combat-damage-preview').click();
  await host.page.getByTestId('combat-damage-confirm').click();
  // 2 damage each on 2/2s: both die, no damage to the player.
  await expect(g.attacker).toHaveCount(0);
  await expect(g.blocker).toHaveCount(0);
  await expect.poll(() => graveCount(host, host)).toBe(1);
  await expect.poll(() => graveCount(host, guest)).toBe(1);
  await expectLife(host, guest, 20);
});
