import { useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, Play, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import { toRomanNumeral } from '../SeatCard/sagaRules';
import { matchesBattlefieldFilter, matchesGraveyardFilter } from '../SeatCard/sagaEffects';
import { GAME_FOCUS_RING } from '../focusRing';
import { PickerCardChip } from './PickerCardChip';
import type { BattlefieldCardViewModel, PlayerCardViewModel } from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';
import type { SagaChapterNotice, SagaInteraction, SagaReadAheadPrompt } from './useSagaLifecycle';

export interface SagaBannerProps {
  readAhead: SagaReadAheadPrompt | null;
  notices: readonly SagaChapterNotice[];
  handCards?: readonly PlayerCardViewModel[];
  graveyardCards?: readonly PlayerCardViewModel[];
  ownBattlefieldCards?: readonly BattlefieldCardViewModel[];
  cardMetaByName?: ReadonlyMap<string, SeatCardMeta>;
  onChooseReadAhead: (cardId: string, chapter: number) => void;
  onDismissReadAhead: (cardId: string) => void;
  onResolveChapter?: (notice: SagaChapterNotice) => void;
  onPickHandCard?: (noticeCardId: string, handCardId: string) => void;
  onPickGraveyardCard?: (noticeCardId: string, graveCardId: string) => void;
  onShuffleGraveyardSelection?: (noticeCardId: string, graveCardIds: readonly string[]) => void;
  onPickBattlefieldCards?: (noticeCardId: string, selectedCardIds: readonly string[]) => void;
  onPickCopyLore?: (noticeCardId: string, loreCount: number) => void;
  onPickNumberValue?: (noticeCardId: string, value: number) => void;
  onSubmitCardName?: (noticeCardId: string, chosenName: string) => void;
  onConfirmMedomaiDraw?: (noticeCardId: string) => void;
  onConfirmAkroanDeaths?: (noticeCardId: string) => void;
  onSkipInteraction?: (noticeCardId: string) => void;
  onSacrifice: (cardId: string) => void;
  onTransform: (notice: SagaChapterNotice) => void;
  onDismissNotice: (cardId: string) => void;
}

const EMPTY_LIST: readonly PlayerCardViewModel[] = [];
const EMPTY_BF: readonly BattlefieldCardViewModel[] = [];
const EMPTY_META: ReadonlyMap<string, SeatCardMeta> = new Map();

interface InteractionPanelProps {
  notice: SagaChapterNotice;
  interaction: SagaInteraction;
  handCards: readonly PlayerCardViewModel[];
  graveyardCards: readonly PlayerCardViewModel[];
  ownBattlefieldCards: readonly BattlefieldCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onPickHandCard?: (noticeCardId: string, handCardId: string) => void;
  onPickGraveyardCard?: (noticeCardId: string, graveCardId: string) => void;
  onShuffleGraveyardSelection?: (noticeCardId: string, graveCardIds: readonly string[]) => void;
  onPickBattlefieldCards?: (noticeCardId: string, selectedCardIds: readonly string[]) => void;
  onPickCopyLore?: (noticeCardId: string, loreCount: number) => void;
  onPickNumberValue?: (noticeCardId: string, value: number) => void;
  onSubmitCardName?: (noticeCardId: string, chosenName: string) => void;
  onConfirmMedomaiDraw?: (noticeCardId: string) => void;
  onConfirmAkroanDeaths?: (noticeCardId: string) => void;
  onSkipInteraction?: (noticeCardId: string) => void;
}

const CHIP_BTN = cx(
  'max-w-[180px] truncate rounded-ui-sm border border-border-subtle bg-bg-base px-2 py-1',
  'text-[11px] font-semibold text-text-primary hover:border-accent hover:bg-bg-elevated',
  GAME_FOCUS_RING,
);

const CHIP_SELECTED = 'border-accent bg-accent/20 text-accent';

function SagaInteractionPanel({
  notice,
  interaction,
  handCards,
  graveyardCards,
  ownBattlefieldCards,
  cardMetaByName,
  onPickHandCard,
  onPickGraveyardCard,
  onShuffleGraveyardSelection,
  onPickBattlefieldCards,
  onPickCopyLore,
  onPickNumberValue,
  onSubmitCardName,
  onConfirmMedomaiDraw,
  onConfirmAkroanDeaths,
  onSkipInteraction,
}: InteractionPanelProps) {
  const { t } = useTranslation();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nameInput, setNameInput] = useState('');

  const toggleId = (id: string, max?: number) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (max != null && prev.length >= max) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  if (interaction.kind === 'pick_hand_card') {
    const prompt = interaction.mode === 'discard_to_draw'
      ? t('SagaBanner.promptDiscardToDraw')
      : t('SagaBanner.promptDiscard', { count: interaction.remaining });
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">{prompt}</div>
        <div className="flex flex-wrap items-center gap-1">
          {handCards.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('SagaBanner.noMatches')}</span>
          ) : (
            handCards.map((c) => (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                className="max-w-[180px]"
                onClick={() => onPickHandCard?.(notice.cardId, c.id)}
              />
            ))
          )}
          {(interaction.optional || handCards.length === 0) && (
            <button type="button" className={CHIP_BTN} onClick={() => onSkipInteraction?.(notice.cardId)}>
              {t('SagaBanner.skip')}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (interaction.kind === 'pick_graveyard_card') {
    const excluded = interaction.excludeIds ? new Set(interaction.excludeIds) : null;
    const candidates = graveyardCards.filter(
      (c) => (!excluded || !excluded.has(c.id)) && matchesGraveyardFilter(c, interaction.filter, cardMetaByName),
    );
    const prompt = interaction.mode === 'return_to_hand'
      ? t('SagaBanner.promptGraveyardToHand')
      : interaction.mode === 'return_to_battlefield'
        ? t('SagaBanner.promptGraveyardToBattlefield')
        : t('SagaBanner.promptGraveyardExile');
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">{prompt}</div>
        <div className="flex flex-wrap items-center gap-1">
          {candidates.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('SagaBanner.noMatches')}</span>
          ) : (
            candidates.map((c) => (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                className="max-w-[180px]"
                onClick={() => onPickGraveyardCard?.(notice.cardId, c.id)}
              />
            ))
          )}
          <button type="button" className={CHIP_BTN} onClick={() => onSkipInteraction?.(notice.cardId)}>
            {t('SagaBanner.skip')}
          </button>
        </div>
      </div>
    );
  }

  if (interaction.kind === 'pick_graveyard_multi') {
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">
          {t('SagaBanner.promptGraveyardShuffle')}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {graveyardCards.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('SagaBanner.noMatches')}</span>
          ) : (
            graveyardCards.map((c) => (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                active={selectedIds.includes(c.id)}
                className="max-w-[180px]"
                onClick={() => toggleId(c.id)}
              />
            ))
          )}
          <button
            type="button"
            className={cx(
              'rounded-ui-sm bg-accent px-2 py-1 text-[11px] font-bold text-text-on-accent hover:bg-accent-hover',
              GAME_FOCUS_RING,
            )}
            onClick={() => onShuffleGraveyardSelection?.(notice.cardId, selectedIds)}
          >
            {t('SagaBanner.shuffleSelected', { count: selectedIds.length })}
          </button>
        </div>
      </div>
    );
  }

  if (interaction.kind === 'pick_battlefield_card') {
    const candidates = ownBattlefieldCards.filter((c) =>
      matchesBattlefieldFilter(c, interaction.filter, cardMetaByName, notice.cardId),
    );
    const prompt = interaction.mode === 'add_pt_counters'
      ? t('SagaBanner.promptBattlefieldCounters', { amount: interaction.amount ?? 1 })
      : interaction.mode === 'annotate'
        ? t('SagaBanner.promptBattlefieldAnnotate', { max: interaction.maxTargets, note: interaction.note ?? '' })
        : interaction.mode === 'copy_permanent'
          ? t('SagaBanner.promptBattlefieldCopy')
          : interaction.mode === 'exile_own'
            ? t('SagaBanner.promptBattlefieldExile')
            : t('SagaBanner.promptRingBearer');
    const isMulti = interaction.maxTargets > 1;
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">{prompt}</div>
        <div className="flex flex-wrap items-center gap-1">
          {candidates.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('SagaBanner.noMatches')}</span>
          ) : (
            candidates.map((c) => (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                active={isMulti && selectedIds.includes(c.id)}
                className="max-w-[180px]"
                onClick={() => {
                  if (isMulti) {
                    toggleId(c.id, interaction.maxTargets);
                  } else {
                    onPickBattlefieldCards?.(notice.cardId, [c.id]);
                  }
                }}
              />
            ))
          )}
          {isMulti && candidates.length > 0 && (
            <button
              type="button"
              className={cx(
                'rounded-ui-sm bg-accent px-2 py-1 text-[11px] font-bold text-text-on-accent hover:bg-accent-hover',
                GAME_FOCUS_RING,
              )}
              onClick={() => onPickBattlefieldCards?.(notice.cardId, selectedIds)}
            >
              {t('SagaBanner.apply', { count: selectedIds.length })}
            </button>
          )}
          {(interaction.optional || candidates.length === 0) && (
            <button type="button" className={CHIP_BTN} onClick={() => onSkipInteraction?.(notice.cardId)}>
              {t('SagaBanner.skip')}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (interaction.kind === 'pick_number') {
    const nums = Array.from(
      { length: interaction.max - interaction.min + 1 },
      (_, i) => interaction.min + i,
    );
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">
          {t('SagaBanner.promptYojimboCount')}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {nums.map((n) => (
            <button
              key={n}
              type="button"
              className={cx(CHIP_BTN, n === interaction.suggested && CHIP_SELECTED)}
              onClick={() => onPickNumberValue?.(notice.cardId, n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (interaction.kind === 'pick_copy_lore') {
    const nums = Array.from({ length: interaction.maxLore + 1 }, (_, i) => i);
    return (
      <div className="mt-1.5 space-y-1 border-t border-border-subtle/70 pt-1.5">
        <div className="text-[11px] font-semibold text-text-secondary">
          {t('SagaBanner.promptCopyLore', { card: interaction.sourceCardName })}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {nums.map((n) => (
            <button
              key={n}
              type="button"
              className={CHIP_BTN}
              onClick={() => onPickCopyLore?.(notice.cardId, n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (interaction.kind === 'input_card_name') {
    return (
      <form
        className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitCardName?.(notice.cardId, nameInput);
        }}
      >
        <span className="text-[11px] font-semibold text-text-secondary">
          {t('SagaBanner.promptCardName')}
        </span>
        <input
          type="text"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder={t('SagaBanner.cardNamePlaceholder')}
          className={cx(
            'h-7 rounded-ui-sm border border-border-subtle bg-bg-base px-2 text-xs text-text-primary',
            GAME_FOCUS_RING,
          )}
        />
        <button
          type="submit"
          className={cx(
            'h-7 rounded-ui-sm bg-accent px-2 text-xs font-bold text-text-on-accent hover:bg-accent-hover',
            GAME_FOCUS_RING,
          )}
        >
          {t('SagaBanner.saveName')}
        </button>
      </form>
    );
  }

  if (interaction.kind === 'confirm_medomai_draw') {
    const label = interaction.chosenName
      ? t('SagaBanner.medomaiDrawNamed', { name: interaction.chosenName, count: interaction.count })
      : t('SagaBanner.medomaiDrawGeneric', { count: interaction.count });
    return (
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-1.5">
        <button
          type="button"
          className={cx(
            'rounded-ui-sm bg-accent px-2.5 py-1 text-[11px] font-bold text-text-on-accent hover:bg-accent-hover',
            GAME_FOCUS_RING,
          )}
          onClick={() => onConfirmMedomaiDraw?.(notice.cardId)}
        >
          {label}
        </button>
        <button type="button" className={CHIP_BTN} onClick={() => onSkipInteraction?.(notice.cardId)}>
          {t('SagaBanner.skip')}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-1.5">
      <button
        type="button"
        className={cx(
          'rounded-ui-sm bg-status-warning px-2.5 py-1 text-[11px] font-bold text-black hover:opacity-90',
          GAME_FOCUS_RING,
        )}
        onClick={() => onConfirmAkroanDeaths?.(notice.cardId)}
      >
        {t('SagaBanner.akroanDestroyLethal', { count: interaction.lethalCardIds.length })}
      </button>
      <button type="button" className={CHIP_BTN} onClick={() => onSkipInteraction?.(notice.cardId)}>
        {t('SagaBanner.skip')}
      </button>
    </div>
  );
}

export default function SagaBanner({
  readAhead,
  notices,
  handCards = EMPTY_LIST,
  graveyardCards = EMPTY_LIST,
  ownBattlefieldCards = EMPTY_BF,
  cardMetaByName = EMPTY_META,
  onChooseReadAhead,
  onDismissReadAhead,
  onResolveChapter,
  onPickHandCard,
  onPickGraveyardCard,
  onShuffleGraveyardSelection,
  onPickBattlefieldCards,
  onPickCopyLore,
  onPickNumberValue,
  onSubmitCardName,
  onConfirmMedomaiDraw,
  onConfirmAkroanDeaths,
  onSkipInteraction,
  onSacrifice,
  onTransform,
  onDismissNotice,
}: SagaBannerProps) {
  const { t } = useTranslation();

  if (!readAhead && notices.length === 0) {
    return null;
  }

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-label={t('SagaBanner.label')}
      className="pointer-events-none fixed bottom-4 left-1/2 z-[280] flex max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2"
    >
      {readAhead && (
        <div
          data-testid="saga-read-ahead"
          className={cx(
            'pointer-events-auto flex flex-wrap items-center gap-2 rounded-ui-md border border-accent/80',
            'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
          )}
        >
          <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0">
            <div className="text-xs font-bold text-text-primary">
              {t('SagaBanner.readAheadTitle', { card: readAhead.cardName })}
            </div>
            <div className="text-[11px] text-text-muted">{t('SagaBanner.readAheadPrompt')}</div>
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: readAhead.finalChapter }, (_, idx) => {
              const num = idx + 1;
              const roman = toRomanNumeral(num);
              const chText = readAhead.chapters.find((c) => c.chapter === num)?.text;
              return (
                <button
                  key={num}
                  type="button"
                  title={chText}
                  onClick={() => onChooseReadAhead(readAhead.cardId, num)}
                  className={cx(
                    'h-7 min-w-[28px] rounded-ui-sm border border-border-subtle bg-bg-base px-2',
                    'text-xs font-bold text-text-primary hover:border-accent hover:bg-bg-elevated',
                    GAME_FOCUS_RING,
                  )}
                >
                  {roman}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={t('SagaBanner.dismiss', { card: readAhead.cardName })}
            onClick={() => onDismissReadAhead(readAhead.cardId)}
            className={cx(
              'flex h-6 w-6 items-center justify-center rounded-ui-sm text-text-muted',
              'hover:bg-bg-elevated hover:text-text-primary',
              GAME_FOCUS_RING,
            )}
          >
            ×
          </button>
        </div>
      )}

      {notices.map((notice) => {
        const roman = notice.triggeredChapters.length > 0
          ? notice.triggeredChapters.map((c) => c.roman).join(', ')
          : toRomanNumeral(notice.currentLore);
        const chapterBody = notice.isSmaugDeath
          ? t('SagaBanner.smaugDeathBody')
          : notice.triggeredChapters.map((c) => c.text).join(' • ');
        const heading = notice.isSmaugDeath
          ? t('SagaBanner.smaugDeathHeading')
          : t('SagaBanner.chapterHeading', { card: notice.cardName, roman });
        const canResolve = !notice.resolved && !notice.interaction && notice.effects.length > 0 && !!onResolveChapter;
        const hasTransformOnly = notice.isFinalChapter
          && !!notice.transformTarget
          && notice.effects.length === 1
          && notice.effects[0].kind === 'transform';

        return (
          <div
            key={notice.cardId}
            data-testid={`saga-notice-${notice.cardId}`}
            className={cx(
              'pointer-events-auto flex max-w-[580px] items-start gap-2.5 rounded-ui-md border px-3 py-2 shadow-glow backdrop-blur-sm',
              notice.isFinalChapter || notice.isSmaugDeath
                ? 'border-status-warning/80 bg-bg-surface/95'
                : 'border-accent/60 bg-bg-surface/95',
            )}
          >
            <BookOpen
              className={cx(
                'mt-0.5 h-4 w-4 shrink-0',
                notice.isFinalChapter || notice.isSmaugDeath ? 'text-status-warning' : 'text-accent',
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-text-primary">{heading}</span>
                {notice.resolved && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                    <Check className="h-3 w-3" aria-hidden />
                    {t('SagaBanner.resolved')}
                  </span>
                )}
              </div>
              {chapterBody && (
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-text-secondary" title={chapterBody}>
                  {chapterBody}
                </p>
              )}
              {notice.statusNote && (
                <div className="mt-1 text-[11px] font-semibold text-accent">{notice.statusNote}</div>
              )}
              {notice.watchers.length > 0 && (
                <div
                  className={cx(
                    'mt-1 inline-flex items-center gap-1 rounded bg-status-warning/15',
                    'px-1.5 py-0.5 text-[11px] font-semibold text-status-warning',
                  )}
                >
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
                  <span>{t('SagaBanner.triggers', { names: notice.watchers.join(', ') })}</span>
                </div>
              )}
              {notice.interaction && (
                <SagaInteractionPanel
                  notice={notice}
                  interaction={notice.interaction}
                  handCards={handCards}
                  graveyardCards={graveyardCards}
                  ownBattlefieldCards={ownBattlefieldCards}
                  cardMetaByName={cardMetaByName}
                  onPickHandCard={onPickHandCard}
                  onPickGraveyardCard={onPickGraveyardCard}
                  onShuffleGraveyardSelection={onShuffleGraveyardSelection}
                  onPickBattlefieldCards={onPickBattlefieldCards}
                  onPickCopyLore={onPickCopyLore}
                  onPickNumberValue={onPickNumberValue}
                  onSubmitCardName={onSubmitCardName}
                  onConfirmMedomaiDraw={onConfirmMedomaiDraw}
                  onConfirmAkroanDeaths={onConfirmAkroanDeaths}
                  onSkipInteraction={onSkipInteraction}
                />
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {canResolve && !hasTransformOnly && (
                <button
                  type="button"
                  onClick={() => onResolveChapter(notice)}
                  className={cx(
                    'inline-flex h-7 items-center gap-1 rounded-ui-sm bg-accent px-2.5 text-xs font-bold text-text-on-accent',
                    'hover:bg-accent-hover',
                    GAME_FOCUS_RING,
                  )}
                >
                  <Play className="h-3 w-3" aria-hidden />
                  <span>{notice.isSmaugDeath ? t('SagaBanner.createTreasures') : t('SagaBanner.resolve')}</span>
                </button>
              )}
              {notice.isFinalChapter && (
                notice.transformTarget ? (
                  <button
                    type="button"
                    onClick={() => onTransform(notice)}
                    className={cx(
                      'h-7 rounded-ui-sm bg-accent px-2.5 text-xs font-bold text-text-on-accent',
                      'hover:bg-accent-hover',
                      GAME_FOCUS_RING,
                    )}
                  >
                    {t('SagaBanner.transform', { name: notice.transformTarget.name })}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSacrifice(notice.cardId)}
                    className={cx(
                      'h-7 rounded-ui-sm bg-status-warning px-2.5 text-xs font-bold text-black',
                      'hover:opacity-90',
                      GAME_FOCUS_RING,
                    )}
                  >
                    {t('SagaBanner.sacrifice')}
                  </button>
                )
              )}
              <button
                type="button"
                aria-label={t('SagaBanner.dismiss', { card: notice.cardName })}
                onClick={() => onDismissNotice(notice.cardId)}
                className={cx(
                  'flex h-7 w-7 items-center justify-center rounded-ui-sm text-text-muted',
                  'hover:bg-bg-elevated hover:text-text-primary',
                  GAME_FOCUS_RING,
                )}
              >
                ×
              </button>
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
