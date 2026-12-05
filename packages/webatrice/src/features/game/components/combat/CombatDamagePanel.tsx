import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { games } from '@cockatrice/datatrice';
import {
  Response_CombatDamagePlan_Issue_Severity as Severity,
  type Response_CombatDamagePlan,
  type Response_CombatDamagePlan_PlayerTotal,
} from '@cockatrice/sockatrice/generated';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import { useCombat } from '../../hooks/useCombat';
import { useGameId } from '../ui/GameIdContext';
import { GAME_FOCUS_RING } from '../ui/focusRing';

const BUTTON_CLASS = cx(
  'flex h-7 items-center rounded-ui-sm bg-accent/15 px-2.5 text-[12px] font-medium text-text-primary',
  'hover:bg-accent/25 board-motion transition-colors disabled:opacity-50',
  GAME_FOCUS_RING,
);

/** Issues the server could not decide are shown as plain text next to the step. Nothing here is modal. */
function severityKey(severity: Severity): 'manual' | 'refused' | 'info' {
  if (severity === Severity.MANUAL) {
    return 'manual';
  }
  return severity === Severity.REFUSED ? 'refused' : 'info';
}

function formatIssue(t: ReturnType<typeof useTranslation>['t'], severity: Severity, reason: string): string {
  if (severity === Severity.MANUAL) {
    return t('CombatDamage.issue.manual', { reason });
  }
  if (severity === Severity.REFUSED) {
    return t('CombatDamage.issue.refused', { reason });
  }
  return t('CombatDamage.issue.info', { reason });
}

/**
 * The active player's "Deal damage" control for the combat damage step. It asks the server for a
 * preview first and shows the per-player totals and issues; confirming sends the deal. Life totals,
 * counters and damage stay editable by hand the whole time.
 */
export default function CombatDamagePanel() {
  const { t } = useTranslation();
  const gameId = useGameId();
  const { canDealDamage, combat, previewDamage, dealDamage, undoDamage } = useCombat();
  const players = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.players : undefined,
  );
  const [plan, setPlan] = useState<Response_CombatDamagePlan>();
  const [failed, setFailed] = useState(false);
  const [dealt, setDealt] = useState(false);

  const damageStep = combat?.damageStep ?? 0;
  // A new step, or an undo done from elsewhere, makes the shown preview stale.
  useEffect(() => {
    setPlan(undefined);
    setFailed(false);
    if (damageStep === 0) {
      setDealt(false);
    }
  }, [damageStep]);

  if (!canDealDamage) {
    return null;
  }

  const nameOf = (playerId: number) => {
    const name = players?.[playerId]?.properties.userInfo?.name;
    return name ?? `#${playerId}`;
  };
  const showUndo = dealt && damageStep > 0;
  const mayDeal = damageStep < 2;

  const renderTotal = (total: Response_CombatDamagePlan_PlayerTotal) => {
    const parts: string[] = [];
    if (total.lifeDelta !== 0) {
      parts.push(t('CombatDamage.life', { delta: total.lifeDelta }));
    }
    if (total.poisonDelta !== 0) {
      parts.push(t('CombatDamage.poison', { delta: total.poisonDelta }));
    }
    for (const cmd of total.commanderDamage) {
      parts.push(t('CombatDamage.commander', { source: nameOf(cmd.sourcePlayerId), amount: cmd.amount }));
    }
    return (
      <li key={total.playerId} data-testid={`combat-damage-total-${total.playerId}`}>
        {t('CombatDamage.total', { player: nameOf(total.playerId), changes: parts.join(', ') || t('CombatDamage.none') })}
      </li>
    );
  };

  return (
    <span data-testid="combat-damage" className="flex basis-full flex-col gap-1 px-1 pb-0.5 text-[12px] text-text-primary">
      <span className="flex flex-wrap items-center gap-1">
        {mayDeal && !plan && (
          <button
            type="button"
            data-testid="combat-damage-preview"
            className={BUTTON_CLASS}
            onClick={() => {
              setFailed(false);
              previewDamage(setPlan, () => setFailed(true));
            }}
          >
            {t('CombatDamage.deal')}
          </button>
        )}
        {plan && (
          <>
            <button
              type="button"
              data-testid="combat-damage-confirm"
              className={BUTTON_CLASS}
              disabled={!plan.canDeal}
              onClick={() => {
                setFailed(false);
                setPlan(undefined);
                setDealt(true);
                dealDamage(() => {
                  setDealt(false);
                  setFailed(true);
                });
              }}
            >
              {t('CombatDamage.confirm')}
            </button>
            <button
              type="button"
              data-testid="combat-damage-cancel"
              className={BUTTON_CLASS}
              onClick={() => setPlan(undefined)}
            >
              {t('CombatDamage.cancel')}
            </button>
          </>
        )}
        {showUndo && (
          <button
            type="button"
            data-testid="combat-damage-undo"
            className={BUTTON_CLASS}
            onClick={() => {
              setDealt(false);
              undoDamage();
            }}
          >
            {t('CombatDamage.undo')}
          </button>
        )}
        {failed && (
          <span role="alert" data-testid="combat-damage-failed" className="text-amber-200">
            {t('CombatDamage.failed')}
          </span>
        )}
      </span>
      {plan && (
        <span data-testid="combat-damage-plan" className="flex flex-col gap-0.5">
          <span className="text-text-muted">
            {plan.step === 1 ? t('CombatDamage.stepFirstStrike') : t('CombatDamage.stepRegular')}
          </span>
          {!plan.canDeal && (
            <span data-testid="combat-damage-cannot-deal" className="text-amber-200">
              {t('CombatDamage.cannotDeal')}
            </span>
          )}
          {plan.total.length > 0 && <ul className="list-disc pl-4">{plan.total.map(renderTotal)}</ul>}
          {plan.issue.length > 0 && (
            <ul data-testid="combat-damage-issues" className="max-h-24 list-disc overflow-y-auto pl-4 text-amber-200">
              {plan.issue.map((issue, index) => (
                <li key={`${issue.playerId}-${issue.cardId}-${index}`} data-severity={severityKey(issue.severity)}>
                  {formatIssue(t, issue.severity, issue.reason)}
                </li>
              ))}
            </ul>
          )}
        </span>
      )}
    </span>
  );
}
