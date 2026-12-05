import { Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import { FloatingPromptItem, useFloatingPromptDragHandle } from '../FloatingPromptStack';
import { GAME_FOCUS_RING } from '../focusRing';
import { PickerCardChip } from './PickerCardChip';
import type { PlayerCardViewModel } from './playerBoard.types';
import type { InteractionSpellPrompt } from './useInteractionSpells';

export interface InteractionSpellBannerProps {
  prompt: InteractionSpellPrompt | null;
  ownStackCards: readonly PlayerCardViewModel[];
  onResolveHeroic: (stackCardId: string) => void;
  onTargetOpponent: (prompt: InteractionSpellPrompt) => void;
  onResolveOpponent: (prompt: InteractionSpellPrompt) => void;
  onCounterOwn: (prompt: InteractionSpellPrompt, targetStackCardId: string) => void;
  onDismiss: () => void;
}

const CHIP = cx(
  'rounded-ui-sm border border-border-subtle bg-bg-base px-2 py-1 text-[11px] font-semibold',
  'text-text-primary hover:border-accent hover:bg-bg-elevated',
  GAME_FOCUS_RING,
);

const PRIMARY_BTN = cx(
  'rounded-ui-sm bg-accent px-2.5 py-1 text-[11px] font-bold text-text-on-accent',
  'hover:bg-accent-hover',
  GAME_FOCUS_RING,
);

export default function InteractionSpellBanner({
  prompt,
  ownStackCards,
  onResolveHeroic,
  onTargetOpponent,
  onResolveOpponent,
  onCounterOwn,
  onDismiss,
}: InteractionSpellBannerProps) {
  const { t } = useTranslation();
  const { onDragHandlePointerDown, dragging } = useFloatingPromptDragHandle();

  if (!prompt) {
    return null;
  }

  const otherOwnStack = ownStackCards.filter((c) => c.id !== prompt.stackCardId);

  return (
    <FloatingPromptItem
      order={10}
      role="status"
      ariaLabel={t('InteractionBanner.label')}
      fallbackClassName="pointer-events-none fixed left-1/2 top-16 z-[288] flex max-w-[92vw] -translate-x-1/2 flex-col items-center"
    >
      <div
        data-testid="interaction-spell-banner"
        onPointerDown={onDragHandlePointerDown}
        className={cx(
          'pointer-events-auto flex max-w-[600px] items-start gap-2.5 rounded-ui-md border border-accent/80',
          'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
          onDragHandlePointerDown && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        )}
      >
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />

        <div className="min-w-0 flex-1 space-y-1.5">
          {prompt.kind === 'heroic_intervention' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-text-primary">{t('InteractionBanner.heroicTitle')}</span>
              <button
                type="button"
                className={PRIMARY_BTN}
                onClick={() => onResolveHeroic(prompt.stackCardId)}
              >
                {t('InteractionBanner.resolveHeroic')}
              </button>
            </div>
          ) : (
            <>
              <div className="text-xs font-bold text-text-primary">
                {prompt.kind === 'an_offer_you_cant_refuse'
                  ? t('InteractionBanner.offerTitle')
                  : t('InteractionBanner.swanTitle')}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" className={CHIP} onClick={() => onTargetOpponent(prompt)}>
                  {t('InteractionBanner.targetOpponentSpell')}
                </button>
                <button type="button" className={PRIMARY_BTN} onClick={() => onResolveOpponent(prompt)}>
                  {t('InteractionBanner.resolveToGrave')}
                </button>
                {otherOwnStack.map((sc) => (
                  <PickerCardChip
                    key={sc.id}
                    card={sc}
                    showLandMana={false}
                    label={
                      prompt.kind === 'an_offer_you_cant_refuse'
                        ? t('InteractionBanner.counterOwnOffer', { card: sc.name })
                        : t('InteractionBanner.counterOwnSwan', { card: sc.name })
                    }
                    onClick={() => onCounterOwn(prompt, sc.id)}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={t('InteractionBanner.dismiss')}
          onClick={onDismiss}
          className={cx(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-ui-sm text-text-muted',
            'hover:bg-bg-elevated hover:text-text-primary',
            GAME_FOCUS_RING,
          )}
        >
          ×
        </button>
      </div>
    </FloatingPromptItem>
  );
}
