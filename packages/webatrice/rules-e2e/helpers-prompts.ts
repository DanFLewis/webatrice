// Helpers for the server prompt dialog (the floating panel a server-resolved effect waits on) and for the
// game log. Kept apart from helpers.ts so later helper files do not collide with it.

import { expect, type Locator } from '@playwright/test';

import type { Player } from './helpers';

export type PromptKind = 'confirm' | 'options' | 'cards' | 'order' | 'library-search' | 'unless-pay' | 'divide' | 'unsupported';

const BODY_TESTIDS: Record<PromptKind, string> = {
  confirm: 'server-prompt-confirm',
  options: 'server-prompt-options',
  cards: 'server-prompt-cards',
  order: 'server-prompt-order',
  'library-search': 'server-prompt-library-search',
  'unless-pay': 'server-prompt-unless-pay',
  divide: 'server-prompt-divide',
  unsupported: 'server-prompt-unsupported',
};

export interface PromptDialog {
  dialog: Locator;
  kind: PromptKind;
  title: string;
  /** Labels of the answers: buttons (confirm, unless-pay), radio/checkbox labels (options) or card names (cards). */
  options: string[];
  /**
   * Answer by label (string or regex) or index. Buttons answer at once; list prompts select then press the
   * submit button. Several selections are allowed for list prompts.
   */
  answer: (...choices: Array<string | RegExp | number>) => Promise<void>;
  /** Close the prompt with the cancel button. */
  cancel: () => Promise<void>;
}

/** The prompt dialog is a non-modal role=dialog panel containing one of the server-prompt bodies. */
export function promptLocator(player: Player): Locator {
  const bodies = Object.values(BODY_TESTIDS).map((id) => `[data-testid="${id}"]`).join(', ');
  return player.page.getByRole('dialog').filter({ has: player.page.locator(bodies) });
}

/**
 * Wait for the server prompt dialog, read its kind, title and options, and return an answer function.
 * `await expect(promptLocator(p)).toHaveCount(0)` checks that no prompt is open.
 */
export async function promptDialog(player: Player, timeout = 15_000): Promise<PromptDialog> {
  const dialog = promptLocator(player).first();
  await expect(dialog).toBeVisible({ timeout });
  let kind: PromptKind = 'unsupported';
  for (const [k, id] of Object.entries(BODY_TESTIDS) as Array<[PromptKind, string]>) {
    if ((await dialog.getByTestId(id).count()) > 0) {
      kind = k;
      break;
    }
  }
  const title = ((await dialog.getByRole('heading').first().textContent()) ?? '').trim();
  const body = dialog.getByTestId(BODY_TESTIDS[kind]);
  const buttonKind = kind === 'confirm' || kind === 'unless-pay';
  let options: string[] = [];
  if (buttonKind) {
    options = (await body.getByRole('button').allTextContents()).map((s) => s.trim());
  } else if (kind === 'options' || kind === 'divide') {
    options = (await body.locator('label').allTextContents()).map((s) => s.trim());
  } else if (kind === 'cards' || kind === 'order') {
    options = (await body.getByRole('button').evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') ?? '').filter((s) => s !== ''),
    ));
  }

  const pick = (choice: string | RegExp | number, scope: Locator, role: 'button' | 'label'): Locator => {
    if (typeof choice === 'number') {
      return (role === 'button' ? scope.getByRole('button') : scope.locator('label')).nth(choice);
    }
    return role === 'button'
      ? scope.getByRole('button', { name: choice })
      : scope.locator('label').filter({ hasText: choice });
  };

  const answer = async (...choices: Array<string | RegExp | number>): Promise<void> => {
    if (buttonKind) {
      await pick(choices[0], body, 'button').click();
    } else {
      for (const choice of choices) {
        await (kind === 'options' ? pick(choice, body, 'label') : pick(choice, body, 'button')).click();
      }
      await body.getByRole('button', { name: /^(submit|confirm|ok)/i }).last().click();
    }
    await expect(dialog).toBeHidden();
  };
  const cancel = async (): Promise<void> => {
    await dialog.getByRole('button', { name: /^cancel$/i }).last().click();
    await expect(dialog).toBeHidden();
  };
  return { dialog, kind, title, options, answer, cancel };
}

/** Wait until a game-log line matching `text` (substring or regex) is shown to this player. */
export async function expectLog(player: Player, text: string | RegExp, timeout = 15_000): Promise<void> {
  await player.game.selectDockTab('log');
  await expect(player.game.logLine(text).first()).toBeVisible({ timeout });
}
