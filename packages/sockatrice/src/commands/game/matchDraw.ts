import { create } from '@bufbuild/protobuf';
import { Command_AcceptDraw_ext, Command_AcceptDrawSchema, Command_OfferDraw_ext, Command_OfferDrawSchema } from '../../generated';
import { WebClient } from '../../WebClient';

/** Offers a draw in a prerelease match game; any other game action withdraws it (Event_DrawOffer). */
export function offerDraw(gameId: number): void {
  WebClient.instance.protobuf.sendGameCommand(gameId, Command_OfferDraw_ext, create(Command_OfferDrawSchema));
}

/** Accepts the opponent's pending draw offer: the match ends as a draw and the game closes. */
export function acceptDraw(gameId: number): void {
  WebClient.instance.protobuf.sendGameCommand(gameId, Command_AcceptDraw_ext, create(Command_AcceptDrawSchema));
}
