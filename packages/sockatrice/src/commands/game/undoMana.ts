import { create } from '@bufbuild/protobuf';
import { Command_UndoMana_ext, Command_UndoManaSchema } from '../../generated';
import { WebClient } from '../../WebClient';

/**
 * Asks the server to undo the sender's most recent tap for mana (games with automated card effects).
 * A refusal arrives as an UNDO_MANA_FAILED notice.
 */
export function undoMana(gameId: number): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_UndoMana_ext,
    create(Command_UndoManaSchema)
  );
}
