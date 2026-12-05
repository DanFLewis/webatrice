import { useMemo } from 'react';

import { useWebClient } from '@cockatrice/datatrice/react';
import { Command_ConfirmCombat_Step } from '@cockatrice/sockatrice/generated';

export interface CombatCommands {
  declareAttacker(cardId: number, defenderPlayerId: number, defenderCardId: number, force: boolean): void;
  removeAttacker(cardId: number): void;
  confirmAttackers(unconfirm: boolean): void;
  declareBlocker(cardId: number, attackerPlayerId: number, attackerCardId: number, force: boolean): void;
  removeBlocker(cardId: number): void;
  confirmBlockers(unconfirm: boolean, force: boolean): void;
}

// The last unforced declaration or confirmation per game, resent with `force` when the server
// refuses it and the player picks "Declare anyway". Any other combat command replaces it, so the
// retry always matches the command the refusal answered.
const forceRetries = new Map<number, () => void>();

export function hasCombatForceRetry(gameId: number | undefined): boolean {
  return gameId != null && forceRetries.has(gameId);
}

/** Resends the last refused combat command with `force`. Returns false when there is nothing to resend. */
export function runCombatForceRetry(gameId: number | undefined): boolean {
  const retry = gameId != null ? forceRetries.get(gameId) : undefined;
  if (gameId == null || !retry) {
    return false;
  }
  forceRetries.delete(gameId);
  retry();
  return true;
}

export function clearCombatForceRetry(gameId: number | undefined): void {
  if (gameId != null) {
    forceRetries.delete(gameId);
  }
}

/** Combat command port. Takes the game id explicitly because callers can sit above the GameIdProvider. */
export function useCombatCommands(gameId: number | undefined): CombatCommands | undefined {
  const webClient = useWebClient();
  return useMemo(() => {
    if (gameId == null) {
      return undefined;
    }
    const game = webClient.request.game;
    // Sends a command; when it is unforced, remembers how to send it again with force.
    const sendForceable = (send: (force: boolean) => void, force: boolean) => {
      if (force) {
        forceRetries.delete(gameId);
      } else {
        forceRetries.set(gameId, () => send(true));
      }
      send(force);
    };
    const sendPlain = (send: () => void) => {
      forceRetries.delete(gameId);
      send();
    };
    return {
      declareAttacker: (cardId, defenderPlayerId, defenderCardId, force) =>
        sendForceable((f) => game.declareAttacker(gameId, { cardId, defenderPlayerId, defenderCardId, force: f }), force),
      removeAttacker: (cardId) => sendPlain(() => game.declareAttacker(gameId, { cardId, remove: true })),
      confirmAttackers: (unconfirm) =>
        sendPlain(() => game.confirmCombat(gameId, { step: Command_ConfirmCombat_Step.ATTACKERS, unconfirm })),
      declareBlocker: (cardId, attackerPlayerId, attackerCardId, force) =>
        sendForceable((f) => game.declareBlocker(gameId, { cardId, attackerPlayerId, attackerCardId, force: f }), force),
      removeBlocker: (cardId) => sendPlain(() => game.declareBlocker(gameId, { cardId, remove: true })),
      confirmBlockers: (unconfirm, force) => {
        const send = (f: boolean) =>
          game.confirmCombat(gameId, { step: Command_ConfirmCombat_Step.BLOCKERS, unconfirm, force: f });
        if (unconfirm) {
          sendPlain(() => send(false));
        } else {
          sendForceable(send, force);
        }
      },
    };
  }, [gameId, webClient]);
}
