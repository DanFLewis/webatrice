import { create } from '@bufbuild/protobuf';
import { Command_SetDesignation_ext, Command_SetDesignationSchema, type SetDesignationParams } from '../../generated';
import { WebClient } from '../../WebClient';

/** Gives the monarch or the initiative to a player (Commander rules). playerId -1 clears it. */
export function setDesignation(gameId: number, params: SetDesignationParams): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_SetDesignation_ext,
    create(Command_SetDesignationSchema, params)
  );
}
