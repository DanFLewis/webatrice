import { Skull } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { games, type Enriched } from '@cockatrice/datatrice';
import { useAppDispatch, useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import { useLocalIdentity } from '../../hooks/useLocalIdentity';
import { useGameDialogActions } from '../ui/GameDialogActionsContext';
import { useGameId } from '../ui/GameIdContext';
import { useGameReadOnly } from '../ui/GameReadOnlyContext';
import { GAME_FOCUS_RING } from '../ui/focusRing';

function formatLethalMessage(
  t: ReturnType<typeof useTranslation>['t'],
  alert: Enriched.LethalAlert,
  isSelf: boolean,
  name: string,
): string {
  if (isSelf) {
    switch (alert.reason) {
      case 'life': return t('LethalAlertBanner.self.life');
      case 'poison': return t('LethalAlertBanner.self.poison');
      case 'commanderDamage': return t('LethalAlertBanner.self.commanderDamage');
      case 'emptyLibrary': return t('LethalAlertBanner.self.emptyLibrary');
    }
  }
  switch (alert.reason) {
    case 'life': return t('LethalAlertBanner.other.life', { name });
    case 'poison': return t('LethalAlertBanner.other.poison', { name });
    case 'commanderDamage': return t('LethalAlertBanner.other.commanderDamage', { name });
    case 'emptyLibrary': return t('LethalAlertBanner.other.emptyLibrary', { name });
  }
}

/**
 * Tier 1 non-blocking crimson alert stack shown at the top-center of the board whenever
 * a player triggers a lethal state-based condition (0 life, 10 poison, 21 commander damage,
 * or drawing from an empty library). Offers a one-click Concede action to the affected
 * player without locking the board (preserving takebacks and Platinum Angel-style effects).
 */
export default function LethalAlertBanner({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation();
  const gameId = useGameId();
  const readOnly = useGameReadOnly();
  const dispatch = useAppDispatch();
  const { localPlayerId, isSpectator } = useLocalIdentity();
  const { onRequestConcede } = useGameDialogActions();

  const started = useAppSelector((state) =>
    gameId != null ? games.Selectors.isStarted(state, gameId) : false,
  );
  const alerts = useAppSelector((state) =>
    gameId != null ? games.Selectors.getLethalAlerts(state, gameId) : [],
  );
  const players = useAppSelector((state) =>
    gameId != null ? games.Selectors.getPlayers(state, gameId) : undefined,
  );

  if (gameId == null || readOnly || !started || alerts.length === 0) {
    return null;
  }

  const pills = alerts.map((alert) => {
    const isSelf = !isSpectator && alert.playerId === localPlayerId;
    const playerName = players?.[alert.playerId]?.properties.userInfo?.name
      ?? t('GameLog.player.number', { id: alert.playerId });
    const message = formatLethalMessage(t, alert, isSelf, playerName);
    const dismissLabel = isSelf ? t('LethalAlertBanner.dismissSelf') : t('LethalAlertBanner.dismiss');

    return (
      <div
        key={alert.id}
        role="alert"
        aria-live="assertive"
        data-testid="lethal-alert"
        data-lethal-reason={alert.reason}
        data-lethal-player-id={alert.playerId}
        className={cx(
          'pointer-events-auto flex flex-wrap items-center gap-2 rounded-ui-md border border-status-error/80',
          'bg-bg-surface/95 px-2.5 py-1.5 text-[12px] font-medium text-text-primary shadow-lg backdrop-blur-sm',
        )}
      >
        <span className="flex items-center gap-1.5 text-status-error font-semibold">
          <Skull className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </span>
        {isSelf && onRequestConcede && (
          <button
            type="button"
            data-testid="lethal-concede"
            onClick={onRequestConcede}
            className={cx(
              'flex h-6 items-center rounded-ui-sm bg-status-error px-2.5 text-[11px] font-semibold',
              'text-white hover:bg-status-error/90 board-motion transition-colors',
              GAME_FOCUS_RING,
            )}
          >
            {t('LethalAlertBanner.concede')}
          </button>
        )}
        <button
          type="button"
          data-testid="lethal-dismiss"
          aria-label={dismissLabel}
          title={dismissLabel}
          onClick={() => dispatch(games.Actions.lethalAlertDismissed({ gameId, id: alert.id }))}
          className={cx(
            'flex h-6 items-center justify-center rounded-ui-sm px-1.5 text-[11px] text-text-muted',
            'hover:bg-bg-elevated hover:text-text-primary board-motion transition-colors',
            GAME_FOCUS_RING,
          )}
        >
          {isSelf ? t('LethalAlertBanner.dismissSelf') : '×'}
        </button>
      </div>
    );
  });

  if (inline) {
    return <>{pills}</>;
  }

  return (
    <div
      aria-label={t('LethalAlertBanner.label')}
      className="pointer-events-none absolute inset-x-0 top-2.5 z-30 flex flex-col items-center gap-1.5 px-3"
    >
      {pills}
    </div>
  );
}
