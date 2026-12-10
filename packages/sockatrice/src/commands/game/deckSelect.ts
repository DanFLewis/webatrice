import { create, getExtension, hasExtension } from '@bufbuild/protobuf';
import {
  Command_DeckSelect_ext,
  Command_DeckSelectSchema,
  Response_DeckDownload_ext,
  Response_DeckValidation_ext,
  type DeckSelectParams,
} from '../../generated';
import { WebClient } from '../../WebClient';
import type { RequestId } from '../../types/RequestId';

export function deckSelect(gameId: number, params: DeckSelectParams, ...correlation: [requestId?: RequestId]): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_DeckSelect_ext,
    create(Command_DeckSelectSchema, params),
    {
      responseExt: Response_DeckDownload_ext,
      onSuccess: (resp) => WebClient.instance.response.game.deckSelected?.(gameId, resp.deck, ...correlation),
      onError: (responseCode, raw, failure) => {
        // A prerelease game names what's wrong with the deck (cockatrice-commander#722).
        if (raw && hasExtension(raw, Response_DeckValidation_ext)) {
          WebClient.instance.response.game.deckRejected?.(gameId, [...getExtension(raw, Response_DeckValidation_ext).problems]);
        }
        WebClient.instance.response.game.deckSelectFailed?.(gameId, responseCode, failure, ...correlation);
      },
    },
  );
}
