import { expect, test } from '../../e2e/fixtures/test';
import { drawAll, playFromHand, startGame } from '../helpers';
import { arrows, drawArrow, expectLife, graveCount, playerTarget, resolveTop, sharedStackItems } from '../helpers-board';

test('a counterspell aimed at a spell on the stack counters it', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: { host: [['Lightning Bolt', 2], ['Forest', 2]], guest: [['Test Counterspell', 2], ['Mountain', 2]] },
  });
  await Promise.all([drawAll(host), drawAll(guest)]);

  await playFromHand(host, 'Lightning Bolt');
  const bolt = sharedStackItems(host).filter({ hasText: 'Lightning Bolt' });
  await expect(bolt).toHaveCount(1);
  await drawArrow(host, bolt, playerTarget(host, guest));
  await expect(arrows(host)).toHaveCount(1);

  // The guest answers with a counterspell aimed at the Bolt (a card on the stack is a target).
  await playFromHand(guest, 'Test Counterspell');
  const counter = sharedStackItems(guest).filter({ hasText: 'Test Counterspell' });
  await expect(counter).toHaveCount(1);
  await drawArrow(guest, counter, sharedStackItems(guest).filter({ hasText: 'Lightning Bolt' }), { x: 0.5, y: 0.9 }, { x: 0.5, y: 0.08 });
  await expect(arrows(guest)).toHaveCount(2);

  await resolveTop(guest); // the counterspell is on top
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expect.poll(() => graveCount(host, host)).toBe(1); // the countered Bolt
  await expect.poll(() => graveCount(host, guest)).toBe(1); // the counterspell
  await expectLife(host, guest, 20);
  await expectLife(guest, guest, 20);
});
