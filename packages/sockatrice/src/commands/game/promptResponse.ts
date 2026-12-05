import { create } from '@bufbuild/protobuf';
import { Command_PromptResponse_ext, Command_PromptResponseSchema, type PromptResponseParams } from '../../generated';
import { WebClient } from '../../WebClient';

/**
 * Answers (or cancels) the server prompt a card resolve is waiting on. `option` holds indexes into the
 * options the server listed; `amount` is used by DIVIDE prompts.
 */
export function promptResponse(gameId: number, params: PromptResponseParams): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_PromptResponse_ext,
    create(Command_PromptResponseSchema, params)
  );
}
