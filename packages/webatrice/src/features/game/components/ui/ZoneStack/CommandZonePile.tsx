import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown } from 'lucide-react';

import { ScryfallImageSize, games } from '@cockatrice/datatrice';
import { ZoneName } from '@cockatrice/sockatrice';
import { CardImage, isContextMenuKey, type MenuAnchor } from '@app/components';
import { getScryfallUrlByIdOrExactName } from '@app/services';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import type { SeatZone } from '../../../hooks/seatDropPlan';
import { ContextMenuPopup, contextMenuAnchor, type ContextMenuItem } from '../../context-menus/ContextMenu/ContextMenu';
import { useCardPreviewActions } from '../CardPreviewContext';
import { useCanActFor } from '../CardVisualStateContext';
import { COMMAND_ZONE } from '../GameBoardCell/useCommanderCommands';
import { useGameId } from '../GameIdContext';
import { useGameReadOnly } from '../GameReadOnlyContext';
import type { PlayerCardViewModel } from '../PlayerBoard/playerBoard.types';
import { usePlayerSeatContext } from '../PlayerBoard/PlayerSeatContext';
import { useSeatDragSource } from '../SeatDragContext';
import { CARD_WIDTH } from '../SeatCard/cardSize';
import { GAME_FOCUS_RING } from '../focusRing';
import { OVER_ART_SHADOW } from '../seatColors/seatColors';
import { INFO_GAP_EM } from '../seatFit';

const COMMAND_SEAT_ZONE: SeatZone = { kind: 'custom', name: COMMAND_ZONE };
// Servatrice keeps one tax counter per commander, named after the card, holding the extra
// mana the next cast from the command zone costs.
const TAX_PREFIX = 'Tax: ';

/** The seat's command zone cards and each one's tax, or null outside Commander-rules games. */
export function useCommandZone(): { cards: readonly PlayerCardViewModel[]; taxFor: (name: string) => number } | null {
  const gameId = useGameId();
  const { playerId, zones } = usePlayerSeatContext();
  const commanderRules = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.info.commanderRules ?? false : false,
  );
  const counters = useAppSelector((state) =>
    gameId != null ? games.Selectors.getPlayer(state, gameId, playerId)?.counters : undefined,
  );
  const zone = zones.customZones?.find((z) => z.name === COMMAND_ZONE);
  const taxFor = useMemo(() => {
    const tax = new Map<string, number>();
    for (const counter of Object.values(counters ?? {})) {
      if (counter.name.startsWith(TAX_PREFIX)) {
        tax.set(counter.name.slice(TAX_PREFIX.length), counter.count);
      }
    }
    return (name: string) => tax.get(name) ?? 0;
  }, [counters]);
  return commanderRules && zone ? { cards: zone.cards, taxFor } : null;
}

const TAX_CLASS = cx(
  'pointer-events-none absolute bottom-[0.2em] right-[0.35em] font-modern text-[1.4em] font-bold',
  'leading-none tabular-nums text-over-art-text',
);

const TRAY_ROW_CLASS = cx(
  'flex h-[40px] min-h-0 w-full items-center gap-2 rounded-ui-sm border border-accent/50 bg-bg-sunken px-2',
  'text-[12px] text-text-secondary hover:border-accent board-motion transition-colors select-none',
  GAME_FOCUS_RING,
);

/**
 * The seat's command zone as a pile next to the graveyard and exile: each commander's face
 * with its current tax. The owner clicks a commander to cast it (it goes to the stack, and
 * the server raises the tax), drags it to the battlefield or stack, or opens its menu with a
 * right-click or Enter. Everyone else clicks to view the zone, which is public. Renders
 * nothing outside Commander-rules games.
 */
export default function CommandZonePile({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const readOnly = useGameReadOnly();
  const canActFor = useCanActFor();
  const { playerId, seatDrag, zoneCommands, openZoneView } = usePlayerSeatContext();
  const { setHoveredCard } = useCardPreviewActions();
  const command = useCommandZone();
  const canAct = !readOnly && canActFor(playerId);
  const dragOptions = useMemo(
    () => ({ seatPlayerId: playerId, zone: COMMAND_SEAT_ZONE, canMoveFor: canActFor, disabled: !canAct }),
    [playerId, canActFor, canAct],
  );
  const startDrag = useSeatDragSource(`seat-${playerId}-command`, dragOptions);
  const [menu, setMenu] = useState<{ card: PlayerCardViewModel; anchor: MenuAnchor } | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  if (!command) {
    return null;
  }

  const zoneLabel = t('ZoneStack.commandZone');
  const viewZone = () => openZoneView({ playerId, zoneName: COMMAND_ZONE });
  const moveTo = (card: PlayerCardViewModel, zone: typeof ZoneName.STACK | typeof ZoneName.TABLE) =>
    zoneCommands.moveCards(COMMAND_ZONE, [Number(card.id)], { zone, index: 'end' });
  const menuItems = (card: PlayerCardViewModel): ContextMenuItem[] => [
    { label: t('ZoneStack.castCommander'), onClick: () => moveTo(card, ZoneName.STACK) },
    { label: t('ZoneStack.commanderToBattlefield'), onClick: () => moveTo(card, ZoneName.TABLE) },
    { divider: true },
    { label: t('ZoneStack.viewCommandZone'), onClick: viewZone },
  ];
  const isDragged = (card: PlayerCardViewModel) =>
    seatDrag?.seatPlayerId === playerId
    && typeof seatDrag.zone !== 'string'
    && seatDrag.zone.name === COMMAND_ZONE
    && seatDrag.cards.some((c) => c.id === card.id);

  const tileProps = (card: PlayerCardViewModel) => {
    const label = t('ZoneStack.commander', { card: card.name, tax: command.taxFor(card.name) });
    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': label,
      title: label,
      'aria-haspopup': canAct ? ('menu' as const) : undefined,
      'data-command-card': card.id,
      onMouseEnter: () => setHoveredCard(card),
      onPointerDown: canAct
        ? (e: PointerEvent<HTMLElement>) => startDrag(e, [card], () => moveTo(card, ZoneName.STACK))
        : undefined,
      onClick: canAct ? undefined : viewZone,
      onContextMenu: (event: MouseEvent<HTMLElement>) => {
        event.preventDefault();
        if (canAct) {
          triggerRef.current = event.currentTarget;
          setMenu({ card, anchor: contextMenuAnchor(event) });
        }
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (!isContextMenuKey(event) && event.key !== 'Enter' && event.key !== ' ') {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (!canAct) {
          viewZone();
          return;
        }
        triggerRef.current = event.currentTarget;
        setMenu({ card, anchor: { rect: event.currentTarget.getBoundingClientRect(), placement: 'below' } });
      },
      style: {
        cursor: canAct ? 'grab' : 'pointer',
        touchAction: canAct ? 'none' : undefined,
        opacity: isDragged(card) ? 0.4 : undefined,
      },
    };
  };

  const popup = menu && (
    <ContextMenuPopup
      items={menuItems(menu.card)}
      anchor={menu.anchor}
      label={menu.card.name}
      onClose={() => setMenu(null)}
      triggerRef={triggerRef}
    />
  );

  const empty = command.cards.length === 0 && (
    <div
      role="button"
      tabIndex={0}
      aria-label={t('ZoneStack.pile', { zone: zoneLabel, count: 0 })}
      title={t('ZoneStack.pile', { zone: zoneLabel, count: 0 })}
      onClick={viewZone}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          viewZone();
        }
      }}
      className={compact
        ? TRAY_ROW_CLASS
        : cx('flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-accent/50',
          'text-[0.9em] text-text-muted select-none', GAME_FOCUS_RING)}
      style={compact ? undefined : { height: CARD_WIDTH }}
    >
      <Crown size={compact ? 13 : '1.2em'} className="shrink-0 text-accent" aria-hidden />
      <span className={compact ? 'flex-1 truncate text-left' : 'truncate'}>{zoneLabel}</span>
      {compact && <span className="font-semibold tabular-nums text-text-primary">0</span>}
    </div>
  );

  if (compact) {
    return (
      <div role="group" aria-label={zoneLabel} data-command-zone={playerId} className="flex w-full flex-col gap-1">
        {empty}
        {command.cards.map((card) => (
          <div key={card.id} {...tileProps(card)} className={TRAY_ROW_CLASS}>
            <Crown size={13} className="shrink-0 text-accent" aria-hidden />
            <span className="flex-1 truncate text-left">{card.name}</span>
            <span className="font-semibold tabular-nums text-text-primary">+{command.taxFor(card.name)}</span>
          </div>
        ))}
        {popup}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={zoneLabel}
      data-command-zone={playerId}
      className="grid"
      style={{ gap: `${INFO_GAP_EM}em`, gridTemplateColumns: `repeat(${Math.max(1, command.cards.length)}, minmax(0, 1fr))` }}
    >
      {empty}
      {command.cards.map((card) => {
        const props = tileProps(card);
        return (
          <div
            key={card.id}
            {...props}
            className={cx('relative min-w-0 overflow-hidden rounded-md border border-accent/60 bg-bg-base/60 select-none', GAME_FOCUS_RING)}
            style={{ ...props.style, height: CARD_WIDTH }}
          >
            <CardImage
              src={getScryfallUrlByIdOrExactName(card, ScryfallImageSize.Large)}
              name={card.name}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
            />
            <span
              className="pointer-events-none absolute left-[0.3em] top-[0.3em] text-accent"
              style={{ filter: 'drop-shadow(0 0 2px rgb(0 0 0 / 0.8))' }}
              aria-hidden
            >
              <Crown size="1em" />
            </span>
            <span
              className={TAX_CLASS}
              style={{ textShadow: OVER_ART_SHADOW }}
              aria-hidden
            >
            +{command.taxFor(card.name)}
            </span>
          </div>
        );
      })}
      {popup}
    </div>
  );
}
