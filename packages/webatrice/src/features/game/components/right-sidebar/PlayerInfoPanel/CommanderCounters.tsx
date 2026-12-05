import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { games } from '@cockatrice/datatrice';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import { useGameId } from '../../ui/GameIdContext';
import { usePlayerSeatContext } from '../../ui/PlayerBoard/PlayerSeatContext';
import { GAME_FOCUS_RING } from '../../ui/focusRing';

// Counters servatrice creates in Commander-rules games: poison on every player, plus a
// commander-tax counter per commander and a commander-damage counter per opposing commander.
const POISON = 'poison';
const TAX_PREFIX = 'Tax: ';
const DAMAGE_PREFIX = 'Cmdr dmg: ';

export function isCommanderCounter(name: string): boolean {
  return name === POISON || name.startsWith(TAX_PREFIX) || name.startsWith(DAMAGE_PREFIX);
}

const stepClass = cx(
  'flex h-4 w-4 items-center justify-center rounded-ui-sm text-[11px] leading-none text-text-muted',
  'hover:bg-bg-elevated hover:text-text-primary',
  GAME_FOCUS_RING,
);

/**
 * The seat's Commander-rules state: monarch and initiative badges, and its poison,
 * commander-tax and commander-damage counters (the owner can step them by one).
 * Renders nothing outside Commander-rules games.
 */
export default function CommanderCounters() {
  const { t } = useTranslation();
  const gameId = useGameId();
  const { playerId, isSelf, counterCommands } = usePlayerSeatContext();
  const commanderRules = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.info.commanderRules ?? false : false,
  );
  const player = useAppSelector((state) =>
    gameId != null ? games.Selectors.getPlayer(state, gameId, playerId) : undefined,
  );
  const counters = useMemo(
    () => Object.values(player?.counters ?? {}).filter((c) => isCommanderCounter(c.name))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [player?.counters],
  );

  if (!commanderRules || !player) {
    return null;
  }
  const { monarch, initiative } = player.properties;
  if (!monarch && !initiative && counters.length === 0) {
    return null;
  }

  const label = (name: string) => {
    if (name === POISON) {
      return t('CommanderCounters.poison');
    }
    if (name.startsWith(TAX_PREFIX)) {
      return t('CommanderCounters.tax', { card: name.slice(TAX_PREFIX.length) });
    }
    return t('CommanderCounters.damage', { source: name.slice(DAMAGE_PREFIX.length) });
  };

  return (
    <div
      role="group"
      aria-label={t('CommanderCounters.label')}
      className="flex shrink-0 flex-wrap justify-center gap-1 text-[11px] text-text-primary"
    >
      {monarch && (
        <span className="rounded-ui-sm border border-accent/50 px-1" data-testid="seat-monarch">
          {t('CommanderCounters.monarch')}
        </span>
      )}
      {initiative && (
        <span className="rounded-ui-sm border border-accent/50 px-1" data-testid="seat-initiative">
          {t('CommanderCounters.initiative')}
        </span>
      )}
      {counters.map((counter) => {
        const text = label(counter.name);
        return (
          <span
            key={counter.id}
            className="flex max-w-full items-center gap-0.5 rounded-ui-sm border border-border-subtle px-1"
            title={text}
          >
            {isSelf && (
              <button
                type="button"
                className={stepClass}
                aria-label={t('CommanderCounters.decrement', { counter: text })}
                onClick={() => counterCommands.increment(counter.id, -1)}
              >
                −
              </button>
            )}
            <span className="truncate">{text}</span>
            <span className="font-semibold tabular-nums">{counter.count}</span>
            {isSelf && (
              <button
                type="button"
                className={stepClass}
                aria-label={t('CommanderCounters.increment', { counter: text })}
                onClick={() => counterCommands.increment(counter.id, 1)}
              >
                +
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}
