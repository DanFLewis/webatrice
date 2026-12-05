import { Swords } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { games, Phase } from '@cockatrice/datatrice';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import { useCombat } from '../../hooks/useCombat';
import { useGameId } from '../ui/GameIdContext';
import { GAME_FOCUS_RING } from '../ui/focusRing';

/**
 * Attack declaration status: how many attackers are declared and a button for the active player
 * to lock them in (which taps the attackers without vigilance on the server). Shown to everyone
 * while there is a combat or the active player may still declare.
 */
export default function CombatBar({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation();
  const gameId = useGameId();
  const { enabled, canDeclare, combat, confirmAttackers } = useCombat();
  const phase = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.activePhase : undefined,
  );

  const attackerCount = combat?.attack.length ?? 0;
  const confirmed = combat?.attackersConfirmed ?? false;
  const mayDeclare = enabled && canDeclare && phase === Phase.DeclareAttackers;
  const visible = gameId != null && (attackerCount > 0 || confirmed || mayDeclare);
  if (!visible) {
    return null;
  }
  const issues = (combat?.issue ?? []).map((i) => i.reason).filter(Boolean).join('; ');
  const canConfirm = enabled && (canDeclare || confirmed) && phase === Phase.DeclareAttackers;

  const pill = (
    <span
      data-testid="combat-bar"
      className={cx(
        'pointer-events-auto flex flex-wrap items-center gap-1 rounded-ui-md border border-red-500/70',
        'bg-bg-surface/95 p-1 shadow-lg backdrop-blur-sm',
      )}
    >
      <span className="flex h-7 items-center gap-1.5 px-2 text-[12px] font-medium text-text-primary">
        <Swords className="h-3.5 w-3.5 text-red-400" aria-hidden="true" />
        <span data-testid="combat-attacker-count">{t('CombatBar.attackers', { count: attackerCount })}</span>
        {confirmed && <span className="text-text-muted">{t('CombatBar.confirmed')}</span>}
      </span>
      {canConfirm && (
        <button
          type="button"
          data-testid="combat-confirm"
          className={cx(
            'flex h-7 items-center rounded-ui-sm bg-accent/15 px-2.5 text-[12px] font-medium text-text-primary',
            'hover:bg-accent/25 board-motion transition-colors disabled:opacity-50',
            GAME_FOCUS_RING,
          )}
          disabled={!confirmed && attackerCount === 0}
          onClick={() => confirmAttackers(confirmed)}
        >
          {confirmed ? t('CombatBar.unconfirm') : t('CombatBar.confirm')}
        </button>
      )}
      {issues && (
        <span data-testid="combat-issues" title={issues} className="max-w-[320px] truncate px-2 text-[12px] text-amber-200">
          {t('CombatBar.issues', { issues })}
        </span>
      )}
    </span>
  );

  if (inline) {
    return pill;
  }
  return (
    <div role="status" aria-live="polite" aria-label={t('CombatBar.label')} className="pointer-events-none">
      {pill}
    </div>
  );
}
