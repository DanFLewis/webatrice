import type { Event_SetCardPrinting } from '../../generated';
import type { GameEventMeta } from '../../types/WebSocketConfig';
import { WebClient } from '../../WebClient';

export function setCardPrinting(data: Event_SetCardPrinting, meta: GameEventMeta): void {
  WebClient.instance.response.game.cardPrintingChanged(meta.gameId, meta.playerId, data);
}
