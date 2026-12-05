import { useMemo } from 'react';

import { useWebClient } from '@cockatrice/datatrice/react';
import type { GameCommands } from '@cockatrice/sockatrice';

export interface ManaCommands {
  tapForMana(
    cardId: number,
    abilityIndex: number,
    choice: readonly string[] | undefined,
    onResult: (result: GameCommands.TapForManaResult) => void,
  ): void;
  undoMana(): void;
  payCost(params: GameCommands.PayCostParams, onResult: (result: GameCommands.PayCostResult) => void): void;
}

/** Tap-for-mana and pay-cost command port (games with automated card effects). */
export function useManaCommands(gameId: number | undefined): ManaCommands | undefined {
  const webClient = useWebClient();
  return useMemo(() => {
    if (gameId == null) {
      return undefined;
    }
    return {
      tapForMana: (cardId, abilityIndex, choice, onResult) =>
        webClient.request.game.tapForMana(gameId, { cardId, abilityIndex, choice: [...(choice ?? [])] }, onResult),
      undoMana: () => webClient.request.game.undoMana(gameId),
      payCost: (params, onResult) => webClient.request.game.payCost(gameId, params, onResult),
    };
  }, [gameId, webClient]);
}
