import { create } from '@bufbuild/protobuf';
import { Command_UndoResolve_ext, Command_UndoResolveSchema } from '../../generated';
import { WebClient } from '../../WebClient';

/** Asks the server to undo the most recent resolved spell (games with automated card effects). */
export function undoResolve(gameId: number): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_UndoResolve_ext,
    create(Command_UndoResolveSchema)
  );
}
