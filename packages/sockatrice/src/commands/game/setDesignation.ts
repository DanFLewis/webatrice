import { create } from '@bufbuild/protobuf';
import { Command_SetDesignation_ext, Command_SetDesignationSchema, type SetDesignationParams } from '../../generated';
import { WebClient } from '../../WebClient';

/** Grants or clears a player designation (MONARCH/INITIATIVE exclusive, CITYS_BLESSING per-player). playerId -1 clears all. */
export function setDesignation(gameId: number, params: SetDesignationParams): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_SetDesignation_ext,
    create(Command_SetDesignationSchema, params)
  );
}
