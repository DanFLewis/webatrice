// Shared prologue for the rules specs: two players log in to the local
// servatrice (authentication "none": any name works), one creates a game with
// "Automate card effects" on or off, both load fixtures/decks/rules.cod, ready
// up and land on the board. Reuses the main e2e suite's page objects.

import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';

import { GamePage, LoginPage, RoomsPage } from '../e2e/pages';
import { joinFirstRoom } from '../e2e/fixtures/flows';
import { WS_PORT } from './ports';

export const RULES_DECK = resolve(__dirname, 'fixtures', 'decks', 'rules.cod');
/** Cards drawn by drawAll: the rest (5) stays in the library so draw effects have cards to draw. */
export const DRAWN = 55;
export const HOST_LABEL = 'rules-e2e';

export interface Player {
  page: Page;
  rooms: RoomsPage;
  game: GamePage;
  name: string;
}

async function login(page: Page): Promise<Player> {
  const loginPage = new LoginPage(page);
  const rooms = new RoomsPage(page);
  const name = `rules_${randomBytes(3).toString('hex')}`;
  await loginPage.goto();
  await loginPage.addHost(HOST_LABEL, '127.0.0.1', WS_PORT);
  await loginPage.selectHost(HOST_LABEL);
  await loginPage.login(name, 'password123');
  // A commander-rules server newer than the vendored protocol makes the app show an
  // "additional features" notice (Information dialog); close it like a player would.
  const notice = page.getByRole('dialog').filter({ hasText: /supports additional features/i });
  await notice.getByRole('button', { name: /^ok$/i }).click({ timeout: 15_000 }).catch(() => undefined);
  await rooms.waitForRoomList();
  await joinFirstRoom(page, rooms);
  return { page, rooms, game: new GamePage(page), name };
}

/** Create a game from the room's dialog with the "Automate card effects" switch set as asked. */
export async function createGame(host: Player, description: string, automate: boolean): Promise<void> {
  const { page } = host;
  await page.getByRole('main').getByRole('button', { name: /^create game$/i }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: /create a game in/i });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/^description$/i).fill(description);
  await dialog.getByLabel(/^seats$/i).fill('2');
  const automation = dialog.getByRole('switch', { name: /automate card effects/i });
  await expect(automation).toBeEnabled();
  if ((await automation.getAttribute('aria-checked')) !== String(automate)) {
    await automation.click();
  }
  await expect(automation).toHaveAttribute('aria-checked', String(automate));
  await dialog.getByRole('button', { name: /^create game$/i }).click();
  await expect(page.getByTestId('game-container').or(page.getByTestId('game-lobby'))).toBeVisible({ timeout: 30_000 });
}

/** Two players in a started game; the host's seat is first to act. */
export async function startGame(
  newContext: () => Promise<BrowserContext>,
  automate: boolean,
): Promise<{ host: Player; guest: Player; description: string }> {
  const [hostPage, guestPage] = await Promise.all([
    newContext().then((c) => c.newPage()),
    newContext().then((c) => c.newPage()),
  ]);
  const [host, guest] = await Promise.all([login(hostPage), login(guestPage)]);
  const description = `rules-${randomBytes(3).toString('hex')}`;
  await createGame(host, description, automate);
  await guest.rooms.joinGame(description);
  await Promise.all([host.game.deckSelect.waitForOpen(), guest.game.deckSelect.waitForOpen()]);
  for (const p of [host, guest]) {
    await p.game.deckSelect.loadDeckFile(RULES_DECK);
    await p.game.deckSelect.submitDeck();
  }
  await Promise.all([host.game.deckSelect.setReady(), guest.game.deckSelect.setReady()]);
  await Promise.all([host.game.waitForBoard(), guest.game.waitForBoard()]);
  return { host, guest, description };
}

export function handCards(player: Player): Locator {
  return player.page.locator('[data-card][data-zone="hand"]');
}

/** Draw most of the 60-card library through the "Draw cards" dialog, so specs can pick cards by name. */
export async function drawAll(player: Player): Promise<void> {
  const { page } = player;
  await page.getByRole('button', { name: /^draw n/i }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: /draw cards/i });
  await dialog.getByLabel('Number of cards').first().fill(String(DRAWN));
  await dialog.getByRole('button', { name: /^draw$/i }).click();
  await expect(dialog).toBeHidden();
  await expect(handCards(player)).toHaveCount(DRAWN);
}

/** Hand context menu > Play (lands go to the battlefield, spells to the stack). */
export async function playFromHand(player: Player, cardName: string): Promise<void> {
  const card = player.game.handCard(cardName);
  await card.scrollIntoViewIfNeeded();
  await card.click({ button: 'right' });
  await player.page.getByRole('menuitem', { name: /^play$/i }).click();
}

export function stackCards(player: Player): Locator {
  return player.page.locator('[data-zone="stack"] [data-card], [data-card][data-zone="stack"]');
}

/** Right-click a card in the shared stack and pick a menu item. */
export async function stackMenu(player: Player, cardName: string | RegExp, item: RegExp): Promise<void> {
  const card = player.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: cardName }).first();
  await card.click({ button: 'right' });
  await player.page.getByRole('menuitem', { name: item }).click();
}

export function battlefieldCard(player: Player, name: string): Locator {
  return player.game.cardsOnBoard().filter({ hasText: name });
}
