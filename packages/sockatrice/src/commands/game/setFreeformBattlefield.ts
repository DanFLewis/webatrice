import { create } from '@bufbuild/protobuf';
import {
  Command_SetFreeformBattlefield_ext,
  Command_SetFreeformBattlefieldSchema,
  type SetFreeformBattlefieldParams,
} from '../../generated';
import { WebClient } from '../../WebClient';

export function setFreeformBattlefield(gameId: number, params: SetFreeformBattlefieldParams): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_SetFreeformBattlefield_ext,
    create(Command_SetFreeformBattlefieldSchema, params)
  );
}
