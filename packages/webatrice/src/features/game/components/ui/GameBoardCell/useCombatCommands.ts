import { useMemo } from 'react';

import { useWebClient } from '@cockatrice/datatrice/react';
import { Command_ConfirmCombat_Step } from '@cockatrice/sockatrice/generated';

export interface CombatCommands {
  declareAttacker(cardId: number, defenderPlayerId: number, defenderCardId: number, force: boolean): void;
  removeAttacker(cardId: number): void;
  confirmAttackers(unconfirm: boolean): void;
}

/** Combat command port. Takes the game id explicitly because callers can sit above the GameIdProvider. */
export function useCombatCommands(gameId: number | undefined): CombatCommands | undefined {
  const webClient = useWebClient();
  return useMemo(() => {
    if (gameId == null) {
      return undefined;
    }
    return {
      declareAttacker: (cardId, defenderPlayerId, defenderCardId, force) =>
        webClient.request.game.declareAttacker(gameId, { cardId, defenderPlayerId, defenderCardId, force }),
      removeAttacker: (cardId) => webClient.request.game.declareAttacker(gameId, { cardId, remove: true }),
      confirmAttackers: (unconfirm) =>
        webClient.request.game.confirmCombat(gameId, { step: Command_ConfirmCombat_Step.ATTACKERS, unconfirm }),
    };
  }, [gameId, webClient]);
}
