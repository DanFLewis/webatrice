import { useMemo } from 'react';

import { useWebClient } from '@cockatrice/datatrice/react';
import type { GameCommands } from '@cockatrice/sockatrice';

export interface ActivateAbilityCommands {
  activateAbility(
    params: GameCommands.ActivateAbilityParams,
    onResult: (result: GameCommands.ActivateAbilityResult) => void,
  ): void;
}

/** Activate-ability command port (games with automated card effects). */
export function useActivateAbilityCommands(gameId: number | undefined): ActivateAbilityCommands | undefined {
  const webClient = useWebClient();
  return useMemo(() => {
    if (gameId == null) {
      return undefined;
    }
    return {
      activateAbility: (params, onResult) => webClient.request.game.activateAbility(gameId, params, onResult),
    };
  }, [gameId, webClient]);
}
