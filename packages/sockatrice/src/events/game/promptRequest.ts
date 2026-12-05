import type { Event_PromptRequest } from '../../generated';
import type { GameEventMeta } from '../../types/WebSocketConfig';
import { WebClient } from '../../WebClient';

export function promptRequest(data: Event_PromptRequest, meta: GameEventMeta): void {
  if (!data.prompt) {
    return;
  }
  WebClient.instance.response.game.promptRequest?.(meta.gameId, data.prompt);
}
