import { create } from '@bufbuild/protobuf';
import {
  Command_QueryValidTargets_ext,
  Command_QueryValidTargetsSchema,
  Response_ValidTargets_ext,
  type QueryValidTargetsParams,
  type Response_ValidTargets,
} from '../../generated';
import { WebClient } from '../../WebClient';

/**
 * Asks the server which battlefield cards and players the spell on the requester's stack (or in
 * their hand) could legally target. Advisory only: nothing is broadcast and manual targeting is
 * never restricted. The answer arrives as Response_ValidTargets, passed to `onResult`.
 */
export function queryValidTargets(
  gameId: number,
  params: QueryValidTargetsParams,
  onResult: (response: Response_ValidTargets) => void,
  onError?: () => void,
): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_QueryValidTargets_ext,
    create(Command_QueryValidTargetsSchema, params),
    {
      responseExt: Response_ValidTargets_ext,
      onSuccess: onResult,
      onError: onError ? () => onError() : undefined,
    },
  );
}
