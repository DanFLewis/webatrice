import type { Event_PromptClosed } from '../../generated';
import type { GameEventMeta } from '../../types/WebSocketConfig';
import { WebClient } from '../../WebClient';

export function promptClosed(data: Event_PromptClosed, meta: GameEventMeta): void {
  WebClient.instance.response.game.promptClosed?.(meta.gameId, data.promptId, data.reason);
}
