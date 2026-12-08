import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { games } from '@cockatrice/datatrice';
import { useAppSelector } from '@app/store';

import { COMMAND_ZONE } from '../../ui/GameBoardCell/useCommanderCommands';
import { useGameId } from '../../ui/GameIdContext';
import { usePlayerSeatContext } from '../../ui/PlayerBoard/PlayerSeatContext';

/** The server keeps the Ring's level and a dungeon's current room as counters on a command-zone token. */
export const RING_LEVEL_COUNTER = 'level';
export const DUNGEON_ROOM_COUNTER = 'room';

export interface MechanicIndicatorsModel {
  /** Ring level (1 to 4) and the Ring-bearer's name when the server's annotation names one. */
  ring?: { level: number; bearer?: string; detail: string };
  /** The dungeon token's name, the room the marker is in (1-based) and the room's name from the annotation. */
  dungeon?: { name: string; room: number; detail: string };
}

interface CommandCard {
  name?: string;
  annotation?: string;
  counterList?: readonly { counterType?: string; value: number }[];
}

function counterValue(card: CommandCard, type: string): number | undefined {
  return card.counterList?.find((c) => c.counterType === type)?.value;
}

/** "Ring level 2. Ring-bearer: Frodo. ..." -> "Frodo"; "none" or no match -> undefined. */
export function ringBearerFrom(annotation: string | undefined): string | undefined {
  const match = /Ring-bearer:\s*(.+?)\.(?:\s|$)/.exec(annotation ?? '');
  const name = match?.[1]?.trim();
  return name && name.toLowerCase() !== 'none' ? name : undefined;
}

/** Derives the Ring and dungeon indicators from a player's command-zone cards (counter-based, never by card name). */
export function deriveMechanicIndicators(cards: readonly CommandCard[]): MechanicIndicatorsModel {
  const model: MechanicIndicatorsModel = {};
  for (const card of cards) {
    const level = counterValue(card, RING_LEVEL_COUNTER);
    if (!model.ring && level != null && level > 0) {
      model.ring = { level, bearer: ringBearerFrom(card.annotation), detail: card.annotation ?? '' };
    }
    const room = counterValue(card, DUNGEON_ROOM_COUNTER);
    if (!model.dungeon && room != null && room > 0) {
      model.dungeon = { name: card.name ?? '', room, detail: card.annotation ?? '' };
    }
  }
  return model;
}

const chipClass = 'rounded-ui-sm border border-accent/60 bg-accent-soft/50 px-1 py-0 font-medium';

/** Presentational half, so the render conditions are testable without a store. */
export function MechanicIndicatorChips({ model }: { model: MechanicIndicatorsModel }) {
  const { t } = useTranslation();
  const { ring, dungeon } = model;
  if (!ring && !dungeon) {
    return null;
  }
  return (
    <div
      role="group"
      aria-label={t('MechanicIndicators.label')}
      className="flex shrink-0 flex-wrap justify-center gap-0.5 text-[10px] leading-[1.35] text-text-primary"
    >
      {ring && (
        <span
          className={chipClass}
          data-testid="seat-ring-level"
          title={ring.detail || t('MechanicIndicators.ringTitle', { level: ring.level })}
        >
          {t('MechanicIndicators.ring', { level: ring.level })}
        </span>
      )}
      {ring?.bearer && (
        <span
          className={chipClass}
          data-testid="seat-ring-bearer"
          title={t('MechanicIndicators.bearerTitle', { name: ring.bearer })}
        >
          {t('MechanicIndicators.bearer', { name: ring.bearer })}
        </span>
      )}
      {dungeon && (
        <span
          className={chipClass}
          data-testid="seat-dungeon-room"
          title={dungeon.detail || t('MechanicIndicators.dungeonTitle', { name: dungeon.name, room: dungeon.room })}
        >
          {t('MechanicIndicators.dungeon', { room: dungeon.room })}
        </span>
      )}
    </div>
  );
}

/** The seat's Ring level, Ring-bearer and dungeon room, read from its command-zone tokens. Renders nothing without them. */
export default function MechanicIndicators() {
  const gameId = useGameId();
  const { seat } = usePlayerSeatContext();
  const zone = useAppSelector((state) =>
    gameId != null ? games.Selectors.getZone(state, gameId, seat.playerId, COMMAND_ZONE) : undefined,
  );
  const model = useMemo(
    () => deriveMechanicIndicators(zone ? zone.order.flatMap((id) => zone.byId[id] ?? []) : []),
    [zone],
  );
  return <MechanicIndicatorChips model={model} />;
}
