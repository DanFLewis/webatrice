import { create } from '@bufbuild/protobuf';
import {
  Command_DealCombatDamage_ext,
  Command_DealCombatDamageSchema,
  Response_CombatDamagePlan_ext,
  type DealCombatDamageParams,
  type Response_CombatDamagePlan,
} from '../../generated';
import { WebClient } from '../../WebClient';

export interface DealCombatDamageHandlers {
  /** The server's plan; sent for every successful preview, never for a deal. */
  onPlan?: (plan: Response_CombatDamagePlan) => void;
  /** The server refused the command (not the active player, no combat, an attacker needs a decision). */
  onError?: (responseCode: number) => void;
}

/**
 * Deals combat damage (games with automated card effects). With `preview` the server only
 * answers with a Response_CombatDamagePlan and changes nothing; without it the deal happens and
 * players see the result through the normal life, counter and combat events.
 */
export function dealCombatDamage(
  gameId: number,
  params: DealCombatDamageParams,
  handlers: DealCombatDamageHandlers = {},
): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_DealCombatDamage_ext,
    create(Command_DealCombatDamageSchema, params),
    {
      responseExt: Response_CombatDamagePlan_ext,
      onSuccess: (plan) => {
        if (params.preview) {
          handlers.onPlan?.(plan);
        }
      },
      onError: (code) => handlers.onError?.(code),
    },
  );
}
