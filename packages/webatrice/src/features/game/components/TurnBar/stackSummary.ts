import { ZoneName } from '@cockatrice/sockatrice';
import type { Enriched } from '@cockatrice/datatrice';
import type { ServerInfo_Card } from '@cockatrice/sockatrice/generated';

export interface StackSummaryItem {
  key: string;
  playerId: number;
  cardId: number;
  playerName: string | undefined;
  card: { name: string; scryfallId: string; annotation?: string; destroyOnZoneChange?: boolean };
}

interface StackSeat {
  properties: { playerId: number; userInfo?: { name?: string } };
  zones: Record<string, { order: number[]; byId: Record<number, ServerInfo_Card> } | undefined>;
}

export function summarizeStack(
  seats: readonly StackSeat[],
  stackOrder?: readonly Enriched.StackOrderRef[],
): StackSummaryItem[] {
  const byKey = new Map<string, StackSummaryItem>();
  const seatItems: StackSummaryItem[] = [];
  for (const seat of seats) {
    const playerId = seat.properties.playerId;
    const stack = seat.zones[ZoneName.STACK];
    if (!stack) {
      continue;
    }
    for (const id of stack.order) {
      const card = stack.byId[id];
      const key = `${playerId}:${id}`;
      const item: StackSummaryItem = {
        key,
        playerId,
        cardId: id,
        playerName: seat.properties.userInfo?.name,
        card: {
          name: card?.name ?? '',
          scryfallId: card?.providerId ?? '',
          annotation: card?.annotation || undefined,
          ...(card?.destroyOnZoneChange ? { destroyOnZoneChange: true } : {}),
        },
      };
      byKey.set(key, item);
      seatItems.push(item);
    }
  }
  if (!stackOrder?.length) {
    return seatItems;
  }
  const ordered: StackSummaryItem[] = [];
  const seen = new Set<string>();
  for (const ref of stackOrder) {
    const key = `${ref.playerId}:${ref.cardId}`;
    const item = byKey.get(key);
    if (item && !seen.has(key)) {
      seen.add(key);
      ordered.push(item);
    }
  }
  for (const item of seatItems) {
    if (!seen.has(item.key)) {
      ordered.push(item);
    }
  }
  return ordered;
}
