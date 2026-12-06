// Four-seat prologue for the combat UX spec: four players log in to the local servatrice, the first creates a
// four-seat automated game, the rest join, all load the same custom deck and ready up. Kept apart from
// helpers.ts so parallel spec files do not collide with it.

import { randomBytes } from 'node:crypto';

import type { BrowserContext } from '@playwright/test';

import { createGame, login, RULES_DECK, writeDeck, type DeckSpec, type Player } from './helpers';

/** `players[0]` created the game and is first to act. */
export async function startGameN(
  newContext: () => Promise<BrowserContext>,
  seats: number,
  deck: DeckSpec,
): Promise<{ players: Player[]; description: string }> {
  const pages = await Promise.all(Array.from({ length: seats }, () => newContext().then((c) => c.newPage())));
  const players = await Promise.all(pages.map((page) => login(page)));
  const [host, ...guests] = players;
  const description = `combat-ux-${randomBytes(3).toString('hex')}`;
  await createGame(host, description, true, seats);
  for (const guest of guests) {
    await guest.rooms.joinGame(description);
  }
  await Promise.all(players.map((p) => p.game.deckSelect.waitForOpen()));
  const file = deck.length > 0 ? writeDeck(deck) : RULES_DECK;
  for (const p of players) {
    p.deckSize = deck.reduce((sum, [, n]) => sum + n, 0) || undefined;
    await p.game.deckSelect.loadDeckFile(file);
    await p.game.deckSelect.submitDeck();
  }
  await Promise.all(players.map((p) => p.game.deckSelect.setReady()));
  await Promise.all(players.map((p) => p.game.waitForBoard()));
  return { players, description };
}
