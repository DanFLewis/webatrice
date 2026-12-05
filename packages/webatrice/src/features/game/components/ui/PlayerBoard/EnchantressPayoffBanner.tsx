import { useState } from 'react';
import { Clock, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import {
  eligibleDanceOfTheManseCards,
  eligibleForestTargets,
  eligibleReplenishCards,
  findFirstLibrarySaga,
  partitionEivorMilledCards,
} from '../SeatCard/enchantressRules';
import { ManaPipCircle } from '../SeatCard/ManaIndicator';
import { WUBRG_ORDER, type WubrgColor } from '../SeatCard/manaIndicators';
import { isEnchantmentCard, manaValueOf } from '../SeatCard/sagaEffects';
import { FloatingPromptItem, useFloatingPromptDragHandle } from '../FloatingPromptStack';
import { GAME_FOCUS_RING } from '../focusRing';
import { PickerCardChip } from './PickerCardChip';
import type { BattlefieldCardViewModel, PlayerCardViewModel } from './playerBoard.types';
import type { EnchantressPrompt } from './useEnchantressPayoffs';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface EnchantressPayoffBannerProps {
  prompt: EnchantressPrompt | null;
  suspendedResurgent: { cardId: string; timeCounters: number } | null;
  tomProtected: boolean;
  ownCards?: readonly BattlefieldCardViewModel[];
  graveyardCards: readonly PlayerCardViewModel[];
  revealedLibraryCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onResolveEnchantmentETB: (prompt: Extract<EnchantressPrompt, { kind: 'enchantment_etb' }>) => void;
  onResolveSagaFinalPayoffs: (prompt: Extract<EnchantressPrompt, { kind: 'saga_final_payoffs' }>) => void;
  onExecuteTomCascade: () => void;
  onResolveNarciSacrifice: () => void;
  onCreateSmotheringTreasures: (count: number) => void;
  onStartEivorMill: (damage: number) => void;
  onConfirmEivorPick: (sagaId: string | null, landId: string | null) => void;
  onStartTerraMill: () => void;
  onConfirmTerraPick: (enchantmentId: string | null) => void;
  onConfirmUtopiaSprawl?: (sourceCardId: string, forestCardId: string | null, color: WubrgColor) => void;
  onConfirmTerraTrance: (sourceCardId: string) => void;
  onConfirmReplenish: (stackCardId: string, selectedGraveIds: readonly string[], spellName: string) => void;
  onCastSuspendedResurgent: (exileCardId: string) => void;
  onConfirmDanceOfTheManse: (stackCardId: string, x: number, selectedGraveIds: readonly string[]) => void;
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

function ReplenishBody({
  stackCardId,
  spellName,
  graveyardCards,
  cardMetaByName,
  onConfirm,
}: {
  stackCardId: string;
  spellName: string;
  graveyardCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirm: (stackCardId: string, selectedGraveIds: readonly string[], spellName: string) => void;
}) {
  const { t } = useTranslation();
  const eligible = eligibleReplenishCards(graveyardCards, cardMetaByName);
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const selectedIds = eligible.filter((c) => !excluded.has(c.id)).map((c) => c.id);

  const toggle = (id: string) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-text-primary">
        {t('EnchantressBanner.replenishTitle', { spell: spellName })}
      </div>
      <div className="flex max-h-28 flex-wrap items-center gap-1 overflow-y-auto">
        {eligible.length === 0 ? (
          <span className="text-[11px] text-text-muted">{t('EnchantressBanner.noMatches')}</span>
        ) : (
          eligible.map((c) => (
            <PickerCardChip
              key={c.id}
              card={c}
              cardMetaByName={cardMetaByName}
              active={!excluded.has(c.id)}
              onClick={() => toggle(c.id)}
            />
          ))
        )}
      </div>
      <button
        type="button"
        className={PRIMARY_BTN}
        onClick={() => onConfirm(stackCardId, selectedIds, spellName)}
      >
        {t('EnchantressBanner.returnSelected', { count: selectedIds.length })}
      </button>
    </div>
  );
}

function DanceBody({
  stackCardId,
  graveyardCards,
  cardMetaByName,
  onConfirm,
}: {
  stackCardId: string;
  graveyardCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirm: (stackCardId: string, x: number, selectedGraveIds: readonly string[]) => void;
}) {
  const { t } = useTranslation();
  const [x, setX] = useState(6);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const eligible = eligibleDanceOfTheManseCards(graveyardCards, cardMetaByName, x);
  const validSelected = selectedIds.filter((id) => eligible.some((c) => c.id === id)).slice(0, x);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const clean = prev.filter((item) => eligible.some((c) => c.id === item));
      if (clean.includes(id)) {
        return clean.filter((item) => item !== id);
      }
      if (clean.length >= x) {
        return [...clean.slice(1), id];
      }
      return [...clean, id];
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-text-primary">{t('EnchantressBanner.danceTitle')}</span>
        {x >= 6 && (
          <span className="rounded bg-status-warning/20 px-1.5 py-0.5 text-[10px] font-bold text-status-warning">
            {t('EnchantressBanner.danceAnimateBadge')}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((val) => (
          <button
            key={val}
            type="button"
            className={cx(CHIP, x === val && CHIP_ACTIVE)}
            onClick={() => setX(val)}
          >
            {t('EnchantressBanner.danceXLabel', { x: val })}
          </button>
        ))}
      </div>
      <div className="flex max-h-24 flex-wrap items-center gap-1 overflow-y-auto">
        {eligible.length === 0 ? (
          <span className="text-[11px] text-text-muted">{t('EnchantressBanner.noMatches')}</span>
        ) : (
          eligible.map((c) => {
            const mv = manaValueOf(cardMetaByName.get(c.name));
            return (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                active={validSelected.includes(c.id)}
                label={`${c.name} (${mv})`}
                onClick={() => toggle(c.id)}
              />
            );
          })
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {eligible.length > 0 && (
          <button
            type="button"
            className={CHIP}
            onClick={() => setSelectedIds(eligible.slice(0, x).map((c) => c.id))}
          >
            {t('EnchantressBanner.selectUpToX', { x })}
          </button>
        )}
        <button
          type="button"
          className={PRIMARY_BTN}
          onClick={() => onConfirm(stackCardId, x, validSelected)}
        >
          {t('EnchantressBanner.confirmDance', { count: validSelected.length, x })}
        </button>
      </div>
    </div>
  );
}

function EivorPickBody({
  excludeIds,
  graveyardCards,
  cardMetaByName,
  onConfirm,
}: {
  excludeIds: readonly string[];
  graveyardCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirm: (sagaId: string | null, landId: string | null) => void;
}) {
  const { t } = useTranslation();
  const [sagaId, setSagaId] = useState<string | null>(null);
  const [landId, setLandId] = useState<string | null>(null);
  const { sagas, lands } = partitionEivorMilledCards(graveyardCards, new Set(excludeIds), cardMetaByName);

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-text-primary">{t('EnchantressBanner.eivorPickTitle')}</div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-semibold text-text-muted">{t('EnchantressBanner.pickSaga')}</span>
        {sagas.length === 0 ? (
          <span className="text-[11px] text-text-muted">{t('EnchantressBanner.noMatches')}</span>
        ) : (
          sagas.map((c) => (
            <PickerCardChip
              key={`s-${c.id}`}
              card={c}
              cardMetaByName={cardMetaByName}
              active={sagaId === c.id}
              onClick={() => setSagaId((cur) => (cur === c.id ? null : c.id))}
            />
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-semibold text-text-muted">{t('EnchantressBanner.pickLand')}</span>
        {lands.length === 0 ? (
          <span className="text-[11px] text-text-muted">{t('EnchantressBanner.noMatches')}</span>
        ) : (
          lands.map((c) => (
            <PickerCardChip
              key={`l-${c.id}`}
              card={c}
              cardMetaByName={cardMetaByName}
              active={landId === c.id}
              onClick={() => setLandId((cur) => (cur === c.id ? null : c.id))}
            />
          ))
        )}
      </div>
      <button type="button" className={PRIMARY_BTN} onClick={() => onConfirm(sagaId, landId)}>
        {t('EnchantressBanner.confirmEivor')}
      </button>
    </div>
  );
}

const EMPTY_OWN_CARDS: readonly BattlefieldCardViewModel[] = [];

function UtopiaSprawlBody({
  sourceCardId,
  ownCards,
  cardMetaByName,
  onConfirm,
}: {
  sourceCardId: string;
  ownCards: readonly BattlefieldCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirm: (sourceCardId: string, forestCardId: string | null, color: WubrgColor) => void;
}) {
  const { t } = useTranslation();
  const sprawl = ownCards.find((c) => c.id === sourceCardId);
  const forests = eligibleForestTargets(ownCards, cardMetaByName);
  const attachedId = sprawl?.attachTargetCardId != null ? String(sprawl.attachTargetCardId) : null;
  const initialForestId = (attachedId && forests.some((f) => f.id === attachedId) ? attachedId : forests[0]?.id) ?? null;
  const [forestId, setForestId] = useState<string | null>(initialForestId);

  const colorLabel = (color: WubrgColor) => {
    switch (color) {
      case 'W': return t('PlayerInfoPanel.mana.W');
      case 'U': return t('PlayerInfoPanel.mana.U');
      case 'B': return t('PlayerInfoPanel.mana.B');
      case 'R': return t('PlayerInfoPanel.mana.R');
      case 'G': return t('PlayerInfoPanel.mana.G');
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-bold text-text-primary">{t('EnchantressBanner.utopiaSprawlTitle')}</div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-semibold text-text-muted">{t('EnchantressBanner.utopiaPickForest')}</span>
        {forests.length === 0 ? (
          <span className="text-[11px] text-text-muted">{t('EnchantressBanner.utopiaNoForests')}</span>
        ) : (
          forests.map((f) => (
            <PickerCardChip
              key={`f-${f.id}`}
              card={f}
              cardMetaByName={cardMetaByName}
              active={forestId === f.id}
              onClick={() => setForestId(f.id)}
            />
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-text-muted">{t('EnchantressBanner.utopiaPickColor')}</span>
        {WUBRG_ORDER.map((color) => {
          const label = colorLabel(color);
          return (
            <button
              key={color}
              type="button"
              aria-label={label}
              className={cx(CHIP, 'inline-flex items-center gap-1')}
              onClick={() => onConfirm(sourceCardId, forestId, color)}
            >
              <ManaPipCircle pip={{ kind: 'color', color }} size={14} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function EnchantressPayoffBanner(props: EnchantressPayoffBannerProps) {
  const { t } = useTranslation();
  const { onDragHandlePointerDown, dragging } = useFloatingPromptDragHandle();
  const {
    prompt,
    suspendedResurgent,
    tomProtected,
    ownCards = EMPTY_OWN_CARDS,
    graveyardCards,
    revealedLibraryCards,
    cardMetaByName,
  } = props;

  if (!prompt && !suspendedResurgent) {
    return null;
  }

  return (
    <FloatingPromptItem
      order={25}
      role="status"
      ariaLabel={t('EnchantressBanner.label')}
      fallbackClassName="pointer-events-none fixed left-1/2 top-16 z-[287] flex max-w-[92vw] -translate-x-1/2 flex-col items-center gap-1.5"
    >
      <div className="flex flex-col items-center gap-1.5">
        {suspendedResurgent && (
          <div
            data-testid="resurgent-suspend-pill"
            onPointerDown={onDragHandlePointerDown}
            className={cx(
              'pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-status-warning/70',
              'bg-bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-status-warning shadow-sm',
              onDragHandlePointerDown && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
            )}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{t('EnchantressBanner.suspendPill', { count: suspendedResurgent.timeCounters })}</span>
          </div>
        )}

        {prompt && (
          <div
            data-testid="enchantress-payoff-banner"
            onPointerDown={onDragHandlePointerDown}
            className={cx(
              'pointer-events-auto flex max-w-[600px] items-start gap-2.5 rounded-ui-md border border-accent/80',
              'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
              onDragHandlePointerDown && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
            )}
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />

            <div className="min-w-0 flex-1">
              {prompt.kind === 'enchantment_etb' && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-text-primary">
                      {t('EnchantressBanner.etbTitle', { card: prompt.enteredCardName })}
                    </div>
                    <div className="text-[11px] text-text-secondary">
                      {t('EnchantressBanner.etbSummary', { sources: prompt.sourceNames.join(', ') })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onResolveEnchantmentETB(prompt)}
                  >
                    {t('EnchantressBanner.resolveAll')}
                  </button>
                </div>
              )}

              {prompt.kind === 'saga_final_payoffs' && (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-text-primary">
                    {t('EnchantressBanner.finalPayoffsTitle', { saga: prompt.sagaName })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-secondary">
                    {prompt.hasNarci && <span>{t('EnchantressBanner.finalNarci', { mv: prompt.sagaManaValue })}</span>}
                    {prompt.hasHistoriansBoon && <span>{t('EnchantressBanner.finalBoon')}</span>}
                    {prompt.hasTomBombadil && <span>{t('EnchantressBanner.finalTom')}</span>}
                  </div>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onResolveSagaFinalPayoffs(prompt)}
                  >
                    {t('EnchantressBanner.resolveAll')}
                  </button>
                </div>
              )}

              {prompt.kind === 'tom_bombadil_cascade' && (() => {
                const hit = findFirstLibrarySaga(revealedLibraryCards, cardMetaByName);
                return (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-text-primary">
                        {t('EnchantressBanner.tomCascadeTitle')}
                      </span>
                      {tomProtected && (
                        <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                          {t('EnchantressBanner.tomProtectedBadge')}
                        </span>
                      )}
                    </div>
                    {revealedLibraryCards.length === 0 ? (
                      <span className="text-[11px] text-text-muted">{t('EnchantressBanner.tomLoading')}</span>
                    ) : hit ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-text-secondary">
                          {t('EnchantressBanner.tomFound', { saga: hit.card.name, pos: hit.index + 1 })}
                        </span>
                        <PickerCardChip
                          card={hit.card}
                          cardMetaByName={cardMetaByName}
                          showLandMana={false}
                          label={t('EnchantressBanner.tomPutIntoPlay', { saga: hit.card.name })}
                          className="border-accent bg-accent text-text-on-accent hover:bg-accent-hover"
                          onClick={props.onExecuteTomCascade}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-text-muted">{t('EnchantressBanner.tomNoneFound')}</span>
                        <button type="button" className={PRIMARY_BTN} onClick={props.onExecuteTomCascade}>
                          {t('EnchantressBanner.shuffleOnly')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {prompt.kind === 'narci_sacrifice' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-text-primary">
                    {t('EnchantressBanner.narciSacTitle', { card: prompt.sacrificedName })}
                  </span>
                  <button type="button" className={PRIMARY_BTN} onClick={props.onResolveNarciSacrifice}>
                    {t('EnchantressBanner.drawOne')}
                  </button>
                </div>
              )}

              {prompt.kind === 'smothering_tithe' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-text-primary">{t('EnchantressBanner.titheTitle')}</div>
                  <div className="flex flex-wrap items-center gap-1">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={PRIMARY_BTN}
                        onClick={() => props.onCreateSmotheringTreasures(n)}
                      >
                        {t('EnchantressBanner.createCount', { count: n })}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {prompt.kind === 'eivor_damage' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-text-primary">{t('EnchantressBanner.eivorDamageTitle')}</div>
                  <div className="flex flex-wrap items-center gap-1">
                    {Array.from(new Set([prompt.defaultDamage, 3, 5, 7, 10])).sort((a, b) => a - b).map((dmg) => (
                      <button
                        key={dmg}
                        type="button"
                        className={dmg === prompt.defaultDamage ? PRIMARY_BTN : CHIP}
                        onClick={() => props.onStartEivorMill(dmg)}
                      >
                        {t('EnchantressBanner.millCount', { count: dmg })}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {prompt.kind === 'eivor_pick' && (
                <EivorPickBody
                  excludeIds={prompt.excludeIds}
                  graveyardCards={graveyardCards}
                  cardMetaByName={cardMetaByName}
                  onConfirm={props.onConfirmEivorPick}
                />
              )}

              {prompt.kind === 'terra_etb' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-text-primary">{t('EnchantressBanner.terraEtbTitle')}</span>
                  <button type="button" className={PRIMARY_BTN} onClick={props.onStartTerraMill}>
                    {t('EnchantressBanner.millFive')}
                  </button>
                </div>
              )}

              {prompt.kind === 'terra_pick' && (() => {
                const excluded = new Set(prompt.excludeIds);
                const milledEnchs = graveyardCards.filter(
                  (c) => !excluded.has(c.id) && isEnchantmentCard(c.name, cardMetaByName.get(c.name)),
                );
                return (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-text-primary">{t('EnchantressBanner.terraPickTitle')}</div>
                    <div className="flex flex-wrap items-center gap-1">
                      {milledEnchs.length === 0 ? (
                        <span className="text-[11px] text-text-muted">{t('EnchantressBanner.noMatches')}</span>
                      ) : (
                        milledEnchs.map((c) => (
                          <PickerCardChip
                            key={c.id}
                            card={c}
                            cardMetaByName={cardMetaByName}
                            onClick={() => props.onConfirmTerraPick(c.id)}
                          />
                        ))
                      )}
                      <button type="button" className={CHIP} onClick={() => props.onConfirmTerraPick(null)}>
                        {t('EnchantressBanner.skip')}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {prompt.kind === 'utopia_sprawl_setup' && props.onConfirmUtopiaSprawl && (
                <UtopiaSprawlBody
                  key={prompt.sourceCardId}
                  sourceCardId={prompt.sourceCardId}
                  ownCards={ownCards}
                  cardMetaByName={cardMetaByName}
                  onConfirm={props.onConfirmUtopiaSprawl}
                />
              )}

              {prompt.kind === 'terra_trance' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-text-primary">
                    {t('EnchantressBanner.terraTranceTitle')}
                  </span>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onConfirmTerraTrance(prompt.sourceCardId)}
                  >
                    {t('EnchantressBanner.confirmTerraTrance')}
                  </button>
                  <button type="button" className={CHIP} onClick={props.onDismiss}>
                    {t('EnchantressBanner.skip')}
                  </button>
                </div>
              )}

              {prompt.kind === 'replenish' && (
                <ReplenishBody
                  key={prompt.stackCardId}
                  stackCardId={prompt.stackCardId}
                  spellName={prompt.spellName}
                  graveyardCards={graveyardCards}
                  cardMetaByName={cardMetaByName}
                  onConfirm={props.onConfirmReplenish}
                />
              )}

              {prompt.kind === 'resurgent_suspend_cast' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-text-primary">
                    {t('EnchantressBanner.suspendCastTitle')}
                  </span>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onCastSuspendedResurgent(prompt.exileCardId)}
                  >
                    {t('EnchantressBanner.castNow')}
                  </button>
                </div>
              )}

              {prompt.kind === 'dance_of_the_manse' && (
                <DanceBody
                  key={prompt.stackCardId}
                  stackCardId={prompt.stackCardId}
                  graveyardCards={graveyardCards}
                  cardMetaByName={cardMetaByName}
                  onConfirm={props.onConfirmDanceOfTheManse}
                />
              )}
            </div>

            <button
              type="button"
              aria-label={t('EnchantressBanner.dismiss')}
              onClick={props.onDismiss}
              className={cx(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-ui-sm text-text-muted',
                'hover:bg-bg-elevated hover:text-text-primary',
                GAME_FOCUS_RING,
              )}
            >
            ×
            </button>
          </div>
        )}
      </div>
    </FloatingPromptItem>
  );
}
