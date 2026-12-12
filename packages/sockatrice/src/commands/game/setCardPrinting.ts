import { create } from '@bufbuild/protobuf';
import { Command_SetCardPrinting_ext, Command_SetCardPrintingSchema } from '../../generated';
import type { CommandOptionsWithoutResponse } from '../../services/command-options';
import { WebClient } from '../../WebClient';

/**
 * Change the printing (art) one of your own cards shows for the rest of this game. Everyone who can see the card
 * sees the new art; the deck is unchanged. An empty provider id goes back to drawing the card by name.
 */
export function setCardPrinting(
  gameId: number,
  params: { zone: string; cardId: number; providerId: string },
  options?: Omit<CommandOptionsWithoutResponse, 'judgeTargetId'>,
): void {
  WebClient.instance.protobuf.sendGameCommand(
    gameId,
    Command_SetCardPrinting_ext,
    create(Command_SetCardPrintingSchema, { ...params, providerId: params.providerId.trim() }),
    { ...options },
  );
}
