// Four-browser-context helpers for the Suite 4 smoke specs (4p-*.spec.ts): a four-seat game on the shared deck
// shape, board-layout reads, a clutter loader, and the reload-and-rejoin path. Kept apart from helpers.ts so
// parallel spec files do not collide with it.

import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';

import { LoginPage, RoomsPage } from '../e2e/pages';
import { GamePage } from '../e2e/pages';
import { joinFirstRoom } from '../e2e/fixtures/flows';
import { HOST_LABEL, type DeckSpec, type Player } from './helpers';
import { putOnBattlefield } from './helpers-board';
import { startGameN } from './helpers-multi';
import { WS_PORT } from './ports';

/** Cards a clicked-through battlefield card's exposed top-left corner (stacked copies overlap). */
export const CORNER = { position: { x: 3, y: 3 }, force: true } as const;

/** Four logged-in players in a started four-seat automated game; `players[0]` is first to act. */
export async function startFourPlayers(
  newContext: () => Promise<BrowserContext>,
  deck: DeckSpec,
): Promise<{ players: [Player, Player, Player, Player]; description: string }> {
  const { players, description } = await startGameN(newContext, 4, deck);
  return { players: players as [Player, Player, Player, Player], description };
}

/** Every seat's board cell on this player's page: the local one plus three mirrored opponents. */
export function seatCells(player: Player): { all: Locator; local: Locator; opponents: Locator } {
  return {
    all: player.page.locator('.game__board-cell'),
    local: player.game.localBoard,
    opponents: player.page.locator('.game__board-cell.game__board-cell--mirrored'),
  };
}

/** Assert the four-seat layout: four cells, one local and three opponents, each visible with a size. */
export async function expectFourSeatLayout(player: Player): Promise<void> {
  const { all, local, opponents } = seatCells(player);
  await expect(all).toHaveCount(4);
  await expect(local).toHaveCount(1);
  await expect(opponents).toHaveCount(3);
  for (let i = 0; i < 4; i++) {
    await expect(all.nth(i)).toBeVisible();
    const box = await all.nth(i).boundingBox();
    expect(box && box.width > 40 && box.height > 40, `seat cell ${i} has a real size`).toBe(true);
  }
}

/** Put `count` copies of a card from hand onto the battlefield, one after another. */
export async function fillBattlefield(player: Player, cardName: string, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    await putOnBattlefield(player, cardName);
  }
}

/** Sorted names of the cards on the player's own battlefield, read from the card titles. */
export async function boardCardNames(player: Player, board: Locator = player.game.localBoard): Promise<string[]> {
  const cards = player.game.cardsOnBoard(board);
  const names = await cards.evaluateAll((els) =>
    els.map((el) => el.querySelector('[title]')?.getAttribute('title')?.split('\n')[0] ?? ''),
  );
  return names.sort();
}

/** Reload the page, sign in again as the same user and open the still-running game from the room list. */
export async function reloadAndRejoin(player: Player, description: string): Promise<Player> {
  const page: Page = player.page;
  await page.reload();
  const login = new LoginPage(page);
  const rooms = new RoomsPage(page);
  await login.goto().catch(() => undefined);
  await login.addHost(HOST_LABEL, '127.0.0.1', WS_PORT).catch(() => undefined);
  await login.selectHost(HOST_LABEL);
  await login.login(player.name, 'password123');
  const notice = page.getByRole('dialog').filter({ hasText: /supports additional features/i });
  await notice.getByRole('button', { name: /^ok$/i }).click({ timeout: 15_000 }).catch(() => undefined);
  await rooms.waitForRoomList();
  await joinFirstRoom(page, rooms);
  await rooms.joinGame(description);
  const rejoined: Player = { ...player, rooms, game: new GamePage(page) };
  await rejoined.game.waitForBoard();
  return rejoined;
}
