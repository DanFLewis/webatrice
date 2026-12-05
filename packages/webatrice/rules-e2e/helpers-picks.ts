// Helpers for the prompt and pick specs (prompt-*.spec.ts). Kept in their own file so helpers.ts and
// helpers-prompts.ts stay untouched.

import { expect, type Locator } from '@playwright/test';

import { playFromHand, stackMenu, type Player } from './helpers';
import { promptLocator } from './helpers-prompts';

/** Cast a spell from hand (Play puts it on the stack) and wait for it to show there. */
export async function castFromHand(player: Player, name: string): Promise<void> {
  await playFromHand(player, name);
  await expect(
    player.page.getByTestId('shared-stack').getByRole('option').filter({ hasText: name }),
  ).toHaveCount(1);
}

/** Press the stack's Resolve button (the server resolves the top item, or opens its prompt). */
export async function resolveTop(player: Player): Promise<void> {
  await player.page.getByTestId('stack-resolve').click();
}

/** Cast a spell and press Resolve. */
export async function castAndResolve(player: Player, name: string): Promise<void> {
  await castFromHand(player, name);
  await resolveTop(player);
}

/** Put a permanent spell from the stack onto the battlefield (the stack's Play entry: Resolve refuses permanents). */
export async function enterBattlefield(player: Player, name: string): Promise<void> {
  await playFromHand(player, name);
  await stackMenu(player, name, /^play$/i);
}

/** The player's own life total (the spinbutton on their info panel). */
export function lifeSpin(player: Player): Locator {
  return player.page.getByRole('spinbutton', { name: /life/i });
}

export async function expectLife(player: Player, life: number): Promise<void> {
  await expect(lifeSpin(player)).toHaveAttribute('aria-valuenow', String(life));
}

const MANA_NAME = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless' } as const;

/** The mana pip of the player's own pool (left click adds one). */
export function manaPip(player: Player, color: keyof typeof MANA_NAME): Locator {
  return player.page
    .getByRole('group', { name: /^mana pool$/i })
    .getByRole('spinbutton', { name: new RegExp(`^${MANA_NAME[color]}$`, 'i') });
}

export async function addMana(player: Player, color: keyof typeof MANA_NAME, count = 1): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await manaPip(player, color).click();
  }
  await expect(manaPip(player, color)).toHaveAttribute('aria-valuenow', String(count));
}

/** No server prompt is open for this player (nothing modal blocks play). */
export async function expectNoPrompt(player: Player): Promise<void> {
  await expect(promptLocator(player)).toHaveCount(0);
}

/** The prompt dialog's body text (the question the server asked). */
export async function promptText(player: Player): Promise<string> {
  return (await promptLocator(player).first().textContent()) ?? '';
}

/** Click a card cell of a PICK_CARDS dialog by name, then press its submit button. */
export async function pickCards(player: Player, ...names: Array<string | RegExp>): Promise<void> {
  const dialog = promptLocator(player).first();
  for (const name of names) {
    await dialog.getByRole('button', { name }).first().click();
  }
  await dialog.getByRole('button', { name: /^submit$/i }).click();
  await expect(dialog).toBeHidden();
}

/** Number of cards in the player's graveyard / library pile. */
export async function pile(player: Player, zone: 'grave' | 'deck' | 'rfg'): Promise<number> {
  return player.game.zoneStackCount(zone);
}
