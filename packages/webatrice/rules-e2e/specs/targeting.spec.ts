import { expect, test } from '../../e2e/fixtures/test';
import { battlefieldCard, drawAll, playFromHand, startGame } from '../helpers';
import {
  arrows, drawArrow, expectDamage, expectLife, expectTapped, toggleTap, expectValidTarget, graveCount, playerTarget,
  putOnBattlefield, resolveTop, sharedStackItems, validTargetMarks,
} from '../helpers-board';
import { expectLog } from '../helpers-prompts';

const HOST_DECK = [['Lightning Bolt', 3], ['Forest', 2]] as const;
const GUEST_DECK = [['Grizzly Bears', 2], ['Mountain', 2]] as const;

test('a Bolt aimed by arrow at a creature damages it and the creature dies', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: { host: HOST_DECK, guest: GUEST_DECK } });
  await Promise.all([drawAll(host), drawAll(guest)]);
  await putOnBattlefield(guest, 'Grizzly Bears');
  const bears = battlefieldCard(host, 'Grizzly Bears').or(host.game.cardsOnBoard(host.game.opponentBoard).filter({ hasText: 'Grizzly Bears' }));
  await expect(bears).toHaveCount(1);

  await playFromHand(host, 'Lightning Bolt');
  const bolt = sharedStackItems(host).filter({ hasText: 'Lightning Bolt' });
  await expect(bolt).toHaveCount(1);
  await drawArrow(host, bolt, bears);
  await expect(arrows(host)).toHaveCount(1);
  await expect(arrows(guest)).toHaveCount(1);

  await resolveTop(host);
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expect.poll(() => graveCount(host, guest)).toBe(1);
  await expect(bears).toHaveCount(0);
});

test('a Bolt aimed at the opponent takes 3 life', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: { host: HOST_DECK, guest: GUEST_DECK } });
  await Promise.all([drawAll(host), drawAll(guest)]);
  await playFromHand(host, 'Lightning Bolt');
  const bolt = sharedStackItems(host).filter({ hasText: 'Lightning Bolt' });
  await drawArrow(host, bolt, playerTarget(host, guest));
  await expect(arrows(host)).toHaveCount(1);
  await resolveTop(host);
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expectLife(host, guest, 17);
  await expectLife(guest, guest, 17);
});

test('hovering a spell on the stack marks only its legal targets', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, { deck: { host: HOST_DECK, guest: GUEST_DECK } });
  await Promise.all([drawAll(host), drawAll(guest)]);
  await putOnBattlefield(guest, 'Grizzly Bears');
  const bears = host.game.cardsOnBoard(host.game.opponentBoard).filter({ hasText: 'Grizzly Bears' });
  await expect(bears).toHaveCount(1);
  await playFromHand(host, 'Lightning Bolt');
  const bolt = sharedStackItems(host).filter({ hasText: 'Lightning Bolt' });
  await expect(bolt).toHaveCount(1);

  // Casting starts a click-to-target pick that lights the legal targets; drop it (Escape), then nothing is lit
  // until a spell is hovered (or aimed).
  await expect(validTargetMarks(host)).not.toHaveCount(0);
  await host.page.keyboard.press('Escape');
  await expect(validTargetMarks(host)).toHaveCount(0);
  await bolt.hover();
  await expectValidTarget(bears);
  await expectValidTarget(playerTarget(host, guest));
  // The highlight is advisory and goes away with the hover.
  await host.page.getByTestId('game-container').hover({ position: { x: 5, y: 5 } });
  await expect(validTargetMarks(host)).toHaveCount(0);
});

test('a multi-target spell takes one arrow per target and hits each', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: { host: [['Test Volley', 2], ['Forest', 2]], guest: GUEST_DECK },
  });
  await Promise.all([drawAll(host), drawAll(guest)]);
  await putOnBattlefield(guest, 'Grizzly Bears');
  const bears = host.game.cardsOnBoard(host.game.opponentBoard).filter({ hasText: 'Grizzly Bears' });
  await expect(bears).toHaveCount(1);
  await playFromHand(host, 'Test Volley');
  const volley = sharedStackItems(host).filter({ hasText: 'Test Volley' });
  await expect(volley).toHaveCount(1);

  await drawArrow(host, volley, bears);
  await expect(arrows(host)).toHaveCount(1);
  await drawArrow(host, volley, playerTarget(host, guest), { x: 0.5, y: 0.9 });
  await expect(arrows(host)).toHaveCount(2);

  await resolveTop(host);
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expect(bears).toHaveCount(0); // 2 damage kills the 2/2
  await expectLife(host, guest, 18);
  await expectLife(guest, guest, 18);
});

// The servatrice.exe these specs were written against (83e1c01, before TGT-LINKS #158) refuses the resolve
// ("<target> is not a legal target") and leaves the spell on the stack; #158 drops illegal targets and fizzles.
test.fixme('a target that is illegal when the spell resolves makes it fizzle (needs a server with #158)', async ({ newContext }) => {
  const { host, guest } = await startGame(() => newContext(), true, {
    deck: { host: [['Test Smite', 2], ['Forest', 2]], guest: GUEST_DECK },
  });
  await Promise.all([drawAll(host), drawAll(guest)]);
  await putOnBattlefield(guest, 'Grizzly Bears');
  const bears = host.game.cardsOnBoard(host.game.opponentBoard).filter({ hasText: 'Grizzly Bears' });
  await expect(bears).toHaveCount(1);

  await playFromHand(host, 'Test Smite');
  await drawArrow(host, sharedStackItems(host).last(), bears);
  await expect(arrows(host)).toHaveCount(1);
  // The creature taps in response, so "untapped creature" no longer holds when the spell resolves.
  await toggleTap(guest, guest.game.cardsOnBoard().filter({ hasText: 'Grizzly Bears' }));
  await expectTapped(bears);

  await resolveTop(host);
  await expect(sharedStackItems(host)).toHaveCount(0);
  await expect.poll(() => graveCount(host, host)).toBe(1); // the spell is finished
  await expect(bears).toHaveCount(1); // and did nothing
  await expectDamage(bears, 0);
  await expectLog(host, /fizzle|no legal target|illegal|not resolved|target/i);
});
