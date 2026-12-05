import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { GameCommands } from '@cockatrice/sockatrice';
import { ManaPipCircle } from '../SeatCard/ManaIndicator';
import type { ManaColorCode, ManaCostPip } from '../SeatCard/manaIndicators';
import { GAME_FOCUS_RING } from '../focusRing';

type ManaAmounts = GameCommands.PayCostPlan['pool'];
type ManaKey = keyof ManaAmounts;

const MANA_KEYS: readonly ManaKey[] = ['w', 'u', 'b', 'r', 'g', 'c'];

function toPip(key: ManaKey): ManaCostPip {
  return key === 'c' ? { kind: 'colorless' } : { kind: 'color', color: key.toUpperCase() as Exclude<ManaColorCode, 'C'> };
}

const NO_MANA: ManaAmounts = { w: 0, u: 0, b: 0, r: 0, g: 0, c: 0 };

const total = (m: ManaAmounts) => MANA_KEYS.reduce((sum, k) => sum + m[k], 0);

type PayCostStatus = PayCostError | GameCommands.PayCostPlan['status'];

function formatStatus(
  t: ReturnType<typeof useTranslation>['t'],
  statusKey: PayCostStatus,
  shortfall: number,
): string {
  switch (statusKey) {
    case 'forced':
      return t('PayCostDialog.forced');
    case 'needsChoice':
      return t('PayCostDialog.needsChoice');
    case 'insufficient':
      return t('PayCostDialog.insufficient', { shortfall });
    case 'unsupported':
      return t('PayCostDialog.unsupported');
    case 'unsupportedCommand':
      return t('PayCostDialog.unsupportedCommand');
    case 'refused':
      return t('PayCostDialog.refused');
  }
}

/** What went wrong asking the server, shown in place of (or beside) a plan. */
export type PayCostError = 'unsupportedCommand' | 'refused';

export interface PayCostDialogProps {
  cardName: string;
  /** The server's plan; null when the server gave none (see `error`). */
  plan: GameCommands.PayCostPlan | null;
  error?: PayCostError | null;
  onConfirm: (payment: ManaAmounts, life: number) => void;
  onCancel: () => void;
}

/**
 * Offers to pay a spell's cost from the pool: shows the cost, the pool and what the server would
 * spend, lets the caster adjust the spend, and sends it on confirm. Never required: dismissing it
 * leaves the spell as it was and manual payment keeps working.
 */
export default function PayCostDialog({ cardName, plan, error, onConfirm, onCancel }: PayCostDialogProps) {
  const { t } = useTranslation();
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const [spend, setSpend] = useState<ManaAmounts>(plan?.spend ?? NO_MANA);

  useEffect(() => {
    setSpend(plan?.spend ?? NO_MANA);
  }, [plan]);

  useEffect(() => {
    confirmRef.current?.focus();
  }, [plan]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onCancel]);

  const adjust = (key: ManaKey, delta: number) => {
    setSpend((prev) => ({ ...prev, [key]: Math.max(0, Math.min(plan?.pool[key] ?? 0, prev[key] + delta)) }));
  };

  const title = t('PayCostDialog.title', { card: cardName });
  const shown = error ? null : plan;
  const statusKey = error ?? shown?.status ?? 'refused';
  const confirmLabel = shown?.status === 'forced' ? t('PayCostDialog.confirm') : t('PayCostDialog.confirmAnyway');
  const buttonClass = 'rounded-md border border-border-subtle px-3 py-1 text-xs font-medium text-text-secondary '
    + 'hover:bg-bg-elevated hover:text-text-primary '
    + GAME_FOCUS_RING;

  return createPortal(
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm rounded-xl border border-border-subtle bg-bg-surface p-4 text-text-primary shadow-glow"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="text-sm font-bold leading-snug text-text-primary">{title}</h2>
        <p className="mt-0.5 text-xs text-text-muted">
          {shown && (
            <>
              {t('PayCostDialog.cost')}: <span data-testid="pay-cost-cost">{shown.cost}</span>
              {shown.commanderTax > 0 && ` (${t('PayCostDialog.commanderTax', { amount: shown.commanderTax })})`}
            </>
          )}
        </p>

        <p role="status" className="mt-3 text-xs text-text-secondary">
          {formatStatus(t, statusKey, shown?.shortfall ?? 0)}
        </p>

        {shown && (
          <div className="mt-3 flex flex-col gap-2">
            <div className="grid grid-cols-6 gap-1.5 text-center text-[11px] text-text-muted">
              {MANA_KEYS.map((key) => (
                <div key={key} className="flex flex-col items-center gap-1">
                  <ManaPipCircle pip={toPip(key)} size={24} />
                  <span aria-label={`${t('PayCostDialog.pool')} ${key.toUpperCase()}`} className="tabular-nums">
                    {shown.pool[key]}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={t('PayCostDialog.decrease', { color: key.toUpperCase() })}
                      disabled={spend[key] <= 0}
                      onClick={() => adjust(key, -1)}
                      className={`rounded px-1 ${GAME_FOCUS_RING} disabled:opacity-40`}
                    >
                      -
                    </button>
                    <span
                      aria-label={`${t('PayCostDialog.spend')} ${key.toUpperCase()}`}
                      className="min-w-[1ch] font-semibold text-text-primary tabular-nums"
                    >
                      {spend[key]}
                    </span>
                    <button
                      type="button"
                      aria-label={t('PayCostDialog.increase', { color: key.toUpperCase() })}
                      disabled={spend[key] >= shown.pool[key]}
                      onClick={() => adjust(key, 1)}
                      className={`rounded px-1 ${GAME_FOCUS_RING} disabled:opacity-40`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {shown.life > 0 && (
              <p className="text-xs text-text-secondary">{t('PayCostDialog.life', { amount: shown.life })}</p>
            )}
            {shown.issues.length > 0 && (
              <ul className="list-disc pl-4 text-xs text-text-muted">
                {shown.issues.map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            )}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={buttonClass}>
            {t('PayCostDialog.cancel')}
          </button>
          {shown && (
            <button
              ref={confirmRef}
              type="button"
              disabled={total(spend) === 0 && shown.life === 0}
              onClick={() => onConfirm(spend, shown.life)}
              className={`${buttonClass} disabled:opacity-40`}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
