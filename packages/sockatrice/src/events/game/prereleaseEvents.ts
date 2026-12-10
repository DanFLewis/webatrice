import type { Event_DrawOffer, Event_MatchScore, Event_PrereleasePairings, Event_PrereleaseStandings } from '../../generated';
import type { GameEventMeta } from '../../types/WebSocketConfig';
import { WebClient } from '../../WebClient';

export function prereleasePairings(data: Event_PrereleasePairings, meta: GameEventMeta): void {
  WebClient.instance.response.game.prereleasePairings?.(meta.gameId, data);
}

export function prereleaseStandings(data: Event_PrereleaseStandings, meta: GameEventMeta): void {
  WebClient.instance.response.game.prereleaseStandings?.(meta.gameId, data);
}

export function drawOffer(data: Event_DrawOffer, meta: GameEventMeta): void {
  WebClient.instance.response.game.drawOffer?.(meta.gameId, data.playerId);
}

export function matchScore(data: Event_MatchScore, meta: GameEventMeta): void {
  WebClient.instance.response.game.matchScore?.(meta.gameId, data);
}
