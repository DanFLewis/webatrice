import type { Event_CombatChanged } from '../../generated';
import type { GameEventMeta } from '../../types/WebSocketConfig';
import { WebClient } from '../../WebClient';

export function combatChanged(data: Event_CombatChanged, meta: GameEventMeta): void {
  WebClient.instance.response.game.combatChanged?.(meta.gameId, data.combat);
}
