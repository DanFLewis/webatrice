import { expect, test } from '../../e2e/fixtures/test';
import { drawAll } from '../helpers';
import { expectLife } from '../helpers-board';
import { boardCardNames, expectFourSeatLayout, fillBattlefield, reloadAndRejoin, startFourPlayers } from '../helpers-4p';

// Suite 4 (b): a cluttered four-player board survives a browser reload. One seat reloads mid-game, signs in
// again as the same user, reopens the running game and sees the same four seats, cards and life totals.

const DECK = [['Grizzly Bears', 6], ['Forest', 4]] as const;

test('a reload mid-game on a cluttered 4-player board restores every seat', async ({ newContext }) => {
  const { players, description } = await startFourPlayers(() => newContext(), DECK);
  await Promise.all(players.map((p) => drawAll(p)));
  const [a, b, c, d] = players;
  for (const p of players) {
    await fillBattlefield(p, 'Grizzly Bears', 4);
    await fillBattlefield(p, 'Forest', 2);
  }
  await expect(c.game.cardsOnBoard()).toHaveCount(6);
  const before = await boardCardNames(c);
  expect(before).toHaveLength(6);

  const rejoined = await reloadAndRejoin(c, description);
  await expectFourSeatLayout(rejoined);
  await expect(rejoined.game.cardsOnBoard()).toHaveCount(6);
  expect(await boardCardNames(rejoined)).toEqual(before);
  const opponents = rejoined.page.locator('.game__board-cell--mirrored');
  for (let i = 0; i < 3; i++) {
    await expect(rejoined.game.cardsOnBoard(opponents.nth(i))).toHaveCount(6);
  }
  await expectLife(rejoined, rejoined, 20);

  // The others kept playing and still see the returned seat.
  for (const p of [a, b, d]) {
    await expectFourSeatLayout(p);
  }
});
