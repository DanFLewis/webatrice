import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import {
  describeLandSearchTarget,
  matchesLandSearch,
  type LandSearchSpec,
} from '../SeatCard/landSearchRules';
import { isCreatureCard, isLegendaryCard } from '../SeatCard/sagaEffects';
import { GAME_FOCUS_RING } from '../focusRing';
import type { BattlefieldCardViewModel, PlayerCardViewModel } from './playerBoard.types';
import type { LandSearchPrompt } from './useLandSearch';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface LandSearchBannerProps {
  prompt: LandSearchPrompt | null;
  ownCards: readonly BattlefieldCardViewModel[];
  revealedLibraryCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onCrackFetchland: (card: BattlefieldCardViewModel, replaceActive: boolean) => void;
  onStartRamp: (stackCard: PlayerCardViewModel, replaceActive: boolean) => void;
  onConfirmSearch: (
    spec: LandSearchSpec,
    battlefieldIds: readonly string[],
    handIds: readonly string[],
    stackCardId?: string,
  ) => void;
  onFailToFind: (spec: LandSearchSpec, stackCardId?: string) => void;
  onConfirmPlazaProtect: (plazaCardId: string, targetCreatureId: string) => void;
  onDismiss: () => void;
}

const CHIP = cx(
  'rounded-ui-sm border border-border-subtle bg-bg-base px-2 py-1 text-[11px] font-semibold',
  'text-text-primary hover:border-accent hover:bg-bg-elevated',
  GAME_FOCUS_RING,
);

const CHIP_ACTIVE = 'border-accent bg-accent/20 text-accent';

const PRIMARY_BTN = cx(
  'rounded-ui-sm bg-accent px-2.5 py-1 text-[11px] font-bold text-text-on-accent',
  'hover:bg-accent-hover',
  GAME_FOCUS_RING,
);

function SearchLibraryBody({
  spec,
  stackCardId,
  revealedLibraryCards,
  cardMetaByName,
  onConfirmSearch,
  onFailToFind,
}: {
  spec: LandSearchSpec;
  stackCardId?: string;
  revealedLibraryCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirmSearch: LandSearchBannerProps['onConfirmSearch'];
  onFailToFind: LandSearchBannerProps['onFailToFind'];
}) {
  const { t } = useTranslation();
  const [battlefieldId, setBattlefieldId] = useState<string | null>(null);
  const [handId, setHandId] = useState<string | null>(null);

  const matching = revealedLibraryCards.filter((c) => matchesLandSearch(c, cardMetaByName.get(c.name), spec));
  const targetDesc = describeLandSearchTarget(spec);
  const isSplit = spec.toBattlefield > 0 && spec.toHand > 0;

  if (revealedLibraryCards.length === 0) {
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-text-primary">
          {t('LandSearchBanner.searchTitle', { source: spec.sourceName, target: targetDesc })}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-text-muted">{t('LandSearchBanner.loadingLibrary')}</span>
          <button type="button" className={CHIP} onClick={() => onFailToFind(spec, stackCardId)}>
            {t('LandSearchBanner.failToFind')}
          </button>
        </div>
      </div>
    );
  }

  if (matching.length === 0) {
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-text-primary">
          {t('LandSearchBanner.searchTitle', { source: spec.sourceName, target: targetDesc })}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-text-muted">{t('LandSearchBanner.noMatchingLands')}</span>
          <button type="button" className={PRIMARY_BTN} onClick={() => onFailToFind(spec, stackCardId)}>
            {t('LandSearchBanner.failToFind')}
          </button>
        </div>
      </div>
    );
  }

  if (!isSplit) {
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-text-primary">
          {t('LandSearchBanner.searchTitle', { source: spec.sourceName, target: targetDesc })}
        </div>
        <div className="flex max-h-36 flex-wrap items-center gap-1 overflow-y-auto">
          {matching.map((c) => {
            const meta = cardMetaByName.get(c.name);
            const willEnterTapped = spec.entersTapped || Boolean(meta?.cipt);
            return (
              <button
                key={c.id}
                type="button"
                className={CHIP}
                onClick={() =>
                  onConfirmSearch(
                    spec,
                    spec.toBattlefield > 0 ? [c.id] : [],
                    spec.toHand > 0 ? [c.id] : [],
                    stackCardId,
                  )}
              >
                {willEnterTapped && spec.toBattlefield > 0
                  ? `${c.name} ${t('LandSearchBanner.entersTappedTag')}`
                  : c.name}
              </button>
            );
          })}
          <button type="button" className={CHIP} onClick={() => onFailToFind(spec, stackCardId)}>
            {t('LandSearchBanner.failToFind')}
          </button>
        </div>
      </div>
    );
  }

  const bfChoices = matching.filter((c) => c.id !== handId);
  const handChoices = matching.filter((c) => c.id !== battlefieldId);

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-text-primary">
        {t('LandSearchBanner.searchTitle', { source: spec.sourceName, target: targetDesc })}
      </div>
      <div className="space-y-1">
        <div className="text-[11px] font-semibold text-text-secondary">
          {t('LandSearchBanner.pickBattlefieldTapped')}
        </div>
        <div className="flex max-h-20 flex-wrap items-center gap-1 overflow-y-auto">
          {bfChoices.map((c) => (
            <button
              key={`bf-${c.id}`}
              type="button"
              className={cx(CHIP, battlefieldId === c.id && CHIP_ACTIVE)}
              onClick={() => setBattlefieldId((cur) => (cur === c.id ? null : c.id))}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1">
        <div className="text-[11px] font-semibold text-text-secondary">{t('LandSearchBanner.pickHand')}</div>
        <div className="flex max-h-20 flex-wrap items-center gap-1 overflow-y-auto">
          {handChoices.map((c) => (
            <button
              key={`hand-${c.id}`}
              type="button"
              className={cx(CHIP, handId === c.id && CHIP_ACTIVE)}
              onClick={() => setHandId((cur) => (cur === c.id ? null : c.id))}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <button
          type="button"
          className={PRIMARY_BTN}
          onClick={() =>
            onConfirmSearch(
              spec,
              battlefieldId ? [battlefieldId] : [],
              handId ? [handId] : [],
              stackCardId,
            )}
        >
          {t('LandSearchBanner.confirmSplit')}
        </button>
        <button type="button" className={CHIP} onClick={() => onFailToFind(spec, stackCardId)}>
          {t('LandSearchBanner.failToFind')}
        </button>
      </div>
    </div>
  );
}

export default function LandSearchBanner({
  prompt,
  ownCards,
  revealedLibraryCards,
  cardMetaByName,
  onCrackFetchland,
  onStartRamp,
  onConfirmSearch,
  onFailToFind,
  onConfirmPlazaProtect,
  onDismiss,
}: LandSearchBannerProps) {
  const { t } = useTranslation();

  if (!prompt) {
    return null;
  }

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-label={t('LandSearchBanner.label')}
      className="pointer-events-none fixed left-1/2 top-16 z-[286] flex max-w-[92vw] -translate-x-1/2 flex-col items-center"
    >
      <div
        data-testid="land-search-banner"
        className={cx(
          'pointer-events-auto flex max-w-[600px] items-start gap-2.5 rounded-ui-md border border-accent/80',
          'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
        )}
      >
        {prompt.kind === 'plaza_protect' ? (
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        ) : (
          <Compass className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        )}

        <div className="min-w-0 flex-1">
          {prompt.kind === 'confirm_fetch' && (() => {
            const card = ownCards.find((c) => c.id === prompt.cardId);
            const target = describeLandSearchTarget(prompt.spec);
            return (
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-text-primary">
                    {t('LandSearchBanner.confirmFetchTitle', { card: prompt.cardName })}
                  </div>
                  <div className="text-[11px] text-text-secondary">
                    {prompt.spec.lifeCost > 0
                      ? t('LandSearchBanner.confirmFetchWithLife', { life: prompt.spec.lifeCost, target })
                      : t('LandSearchBanner.confirmFetchFree', { target })}
                  </div>
                </div>
                {card && (
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => onCrackFetchland(card, true)}
                  >
                    {t('LandSearchBanner.crackAndSearch')}
                  </button>
                )}
              </div>
            );
          })()}

          {prompt.kind === 'confirm_ramp' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-xs font-bold text-text-primary">
                {t('LandSearchBanner.confirmRampTitle', {
                  card: prompt.spec.sourceName,
                  target: describeLandSearchTarget(prompt.spec),
                })}
              </div>
              <button
                type="button"
                className={PRIMARY_BTN}
                onClick={() => onStartRamp({ id: prompt.stackCardId, name: prompt.spec.sourceName, scryfallId: '' }, true)}
              >
                {t('LandSearchBanner.searchLibrary')}
              </button>
            </div>
          )}

          {prompt.kind === 'search_library' && (
            <SearchLibraryBody
              key={`${prompt.spec.sourceName}-${prompt.stackCardId ?? 'bf'}`}
              spec={prompt.spec}
              stackCardId={prompt.stackCardId}
              revealedLibraryCards={revealedLibraryCards}
              cardMetaByName={cardMetaByName}
              onConfirmSearch={onConfirmSearch}
              onFailToFind={onFailToFind}
            />
          )}

          {prompt.kind === 'plaza_protect' && (() => {
            const legends = ownCards.filter((c) => {
              const meta = cardMetaByName.get(c.name);
              return !c.faceDown && isCreatureCard(c, meta) && isLegendaryCard(c.name, meta);
            });
            return (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-text-primary">{t('LandSearchBanner.plazaTitle')}</div>
                <div className="flex flex-wrap items-center gap-1">
                  {legends.length === 0 ? (
                    <span className="text-[11px] text-text-muted">{t('LandSearchBanner.noLegendaryCreatures')}</span>
                  ) : (
                    legends.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={CHIP}
                        onClick={() => onConfirmPlazaProtect(prompt.sourceCardId, c.id)}
                      >
                        {c.name}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        <button
          type="button"
          aria-label={t('LandSearchBanner.dismiss')}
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
    </div>,
    document.body,
  );
}
