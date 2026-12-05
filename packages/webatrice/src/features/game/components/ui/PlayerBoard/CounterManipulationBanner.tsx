import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import {
  activeCountersOf,
  counterSlotShortName,
  formatCardCounters,
  goldberryPullableCounterIds,
  hasAnyCounter,
  isCounterArtifact,
  isCounterCreature,
  isCounterNonland,
  isCounterSaga,
  isEnchantmentCreature,
} from '../SeatCard/counterRules';
import { LORE_COUNTER_ID, loreCounterValue } from '../SeatCard/sagaRules';
import { FloatingPromptItem, useFloatingPromptDragHandle } from '../FloatingPromptStack';
import { GAME_FOCUS_RING } from '../focusRing';
import { PickerCardChip } from './PickerCardChip';
import type { BattlefieldCardViewModel, PlayerCardViewModel } from './playerBoard.types';
import type { CounterPrompt } from './useCounterManipulation';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface CounterManipulationBannerProps {
  prompt: CounterPrompt | null;
  ownCards: readonly BattlefieldCardViewModel[];
  graveyardCards: readonly PlayerCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onConfirmSatsukiLore: (sourceCardId: string) => void;
  onChooseTapSubAbility: (
    kind: 'goldberry_pull' | 'goldberry_push' | 'xavier_populate_remove' | 'xavier_proliferate_sac',
    sourceCardId: string,
  ) => void;
  onPickPowerConduitSource: (sourceCardId: string, targetCardId: string, counterId: number) => void;
  onPickPowerConduitDest: (targetCardId: string, mode: 'plus_one' | 'charge') => void;
  onPickGoldberryPull: (goldberryId: string, fromCardId: string) => void;
  onPickGoldberryPush: (goldberryId: string, toCardId: string, counterIds: readonly number[]) => void;
  onConfirmHexParasite: (
    sourceCardId: string,
    targetCardId: string | null,
    counterId: number,
    amount: number,
    payLife: boolean,
  ) => void;
  onConfirmThrullRemove: (sourceCardId: string, targetCardId: string | null, counterId: number) => void;
  onConfirmThrullExtort: (opponentCount: number) => void;
  onPickOakaDraw: (sourceCardId: string, targetCardId: string, counterId: number) => void;
  onPickScholarSearch: (sourceCardId: string, targetCardId: string, counterId: number) => void;
  onPickSigurdBoast: (sagaCardId: string, delta: 1 | -1) => void;
  onPickSigurdTriggerCreature: (creatureCardId: string) => void;
  onPickSatsukiReturn: (zone: 'battlefield' | 'graveyard', cardId: string) => void;
  onPickXavierPopulateSource: (sourceCardId: string, targetCardId: string, counterId: number) => void;
  onPickXavierPopulateCopy: (tokenCardId: string) => void;
  onPickXavierProliferateSacrifice: (sourceCardId: string, sacrificeCardId: string) => void;
  onConfirmClockspinning: (
    stackCardId: string,
    targetCardId: string | null,
    counterId: number,
    delta: 1 | -1,
    buyback: boolean,
  ) => void;
  onConfirmProliferate: (
    selectedCardIds: readonly string[],
    options: { fromStackCardId?: string; phaseOutAfter?: boolean; sourceName: string },
  ) => void;
  onConfirmRipplesPhaseOut: (stackCardId: string, selectedCardIds: readonly string[]) => void;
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

function CounterChipList({
  cards,
  cardMetaByName,
  onPick,
  emptyLabel,
}: {
  cards: readonly BattlefieldCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  onPick: (cardId: string, counterId: number) => void;
  emptyLabel: string;
}) {
  if (cards.length === 0) {
    return <span className="text-[11px] text-text-muted">{emptyLabel}</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      {cards.flatMap((c) =>
        activeCountersOf(c).map((cnt) => (
          <PickerCardChip
            key={`${c.id}-${cnt.id}`}
            card={c}
            cardMetaByName={cardMetaByName}
            label={`${c.name} (${counterSlotShortName(cnt.id, cnt.counterType)} ×${cnt.value})`}
            onClick={() => onPick(c.id, cnt.id)}
          />
        )),
      )}
    </div>
  );
}

function BannerBody(props: Omit<CounterManipulationBannerProps, 'prompt'> & { prompt: CounterPrompt }) {
  const { t } = useTranslation();
  const { prompt, ownCards, graveyardCards, cardMetaByName } = props;

  const [conduitMode, setConduitMode] = useState<'plus_one' | 'charge'>('plus_one');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hexPayLife, setHexPayLife] = useState(true);
  const [hexAmount, setHexAmount] = useState(1);
  const [buyback, setBuyback] = useState(false);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  switch (prompt.kind) {
    case 'power_conduit_source': {
      const candidates = ownCards.filter((c) => !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titlePowerConduitSource')}</div>
          <CounterChipList
            cards={candidates}
            cardMetaByName={cardMetaByName}
            emptyLabel={t('CounterBanner.noCandidates')}
            onPick={(cardId, cid) => props.onPickPowerConduitSource(prompt.sourceCardId, cardId, cid)}
          />
        </div>
      );
    }

    case 'power_conduit_dest': {
      const targets = ownCards.filter((c) => {
        const meta = cardMetaByName.get(c.name);
        return conduitMode === 'plus_one' ? isCounterCreature(c, meta) : isCounterArtifact(c.name, meta);
      });
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titlePowerConduitDest')}</div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={cx(CHIP, conduitMode === 'plus_one' && CHIP_ACTIVE)}
              onClick={() => setConduitMode('plus_one')}
            >
              {t('CounterBanner.modePlusOne')}
            </button>
            <button
              type="button"
              className={cx(CHIP, conduitMode === 'charge' && CHIP_ACTIVE)}
              onClick={() => setConduitMode('charge')}
            >
              {t('CounterBanner.modeCharge')}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {targets.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              targets.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickPowerConduitDest(c.id, conduitMode)}
                />
              ))
            )}
          </div>
        </div>
      );
    }

    case 'goldberry_choose':
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleGoldberryChoose')}</div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onChooseTapSubAbility('goldberry_pull', prompt.sourceCardId)}
            >
              {t('CounterBanner.chooseGoldberryPull')}
            </button>
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onChooseTapSubAbility('goldberry_push', prompt.sourceCardId)}
            >
              {t('CounterBanner.chooseGoldberryPush')}
            </button>
            <button type="button" className={CHIP} onClick={props.onDismiss}>
              {t('CounterBanner.skip')}
            </button>
          </div>
        </div>
      );

    case 'goldberry_pull': {
      const goldberry = ownCards.find((c) => c.id === prompt.sourceCardId);
      const candidates = goldberry
        ? ownCards.filter((c) => c.id !== goldberry.id && goldberryPullableCounterIds(goldberry, c).length > 0)
        : [];
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleGoldberryPull')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              candidates.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  label={`${c.name} (${formatCardCounters(c)})`}
                  onClick={() => props.onPickGoldberryPull(prompt.sourceCardId, c.id)}
                />
              ))
            )}
          </div>
        </div>
      );
    }

    case 'goldberry_push': {
      const goldberry = ownCards.find((c) => c.id === prompt.sourceCardId);
      const gbCounters = goldberry ? activeCountersOf(goldberry) : [];
      const others = ownCards.filter((c) => c.id !== prompt.sourceCardId && !c.faceDown);
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleGoldberryPush')}</div>
          {gbCounters.length === 0 || others.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {others.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() =>
                    props.onPickGoldberryPush(
                      prompt.sourceCardId,
                      c.id,
                      gbCounters.map((cnt) => cnt.id),
                    )}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'hex_parasite': {
      const candidates = ownCards.filter((c) => !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleHexParasite')}</div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={cx(CHIP, hexPayLife && CHIP_ACTIVE)}
              onClick={() => setHexPayLife(true)}
            >
              {t('CounterBanner.payTwoLife')}
            </button>
            <button
              type="button"
              className={cx(CHIP, !hexPayLife && CHIP_ACTIVE)}
              onClick={() => setHexPayLife(false)}
            >
              {t('CounterBanner.payBlack')}
            </button>
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                className={cx(CHIP, hexAmount === n && CHIP_ACTIVE)}
                onClick={() => setHexAmount(n)}
              >
                {t('CounterBanner.removeCount', { count: n })}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.flatMap((c) =>
              activeCountersOf(c).map((cnt) => (
                <PickerCardChip
                  key={`${c.id}-${cnt.id}`}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  label={`${c.name} (${counterSlotShortName(cnt.id, cnt.counterType)} ×${cnt.value})`}
                  onClick={() =>
                    props.onConfirmHexParasite(prompt.sourceCardId, c.id, cnt.id, hexAmount, hexPayLife)}
                />
              )),
            )}
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onConfirmHexParasite(prompt.sourceCardId, null, LORE_COUNTER_ID, hexAmount, hexPayLife)}
            >
              {t('CounterBanner.targetOpponent')}
            </button>
          </div>
        </div>
      );
    }

    case 'thrull_remove': {
      const candidates = ownCards.filter(
        (c) => !c.faceDown && hasAnyCounter(c) && isCounterNonland(c.name, cardMetaByName.get(c.name)),
      );
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleThrullRemove')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.flatMap((c) =>
              activeCountersOf(c).map((cnt) => (
                <PickerCardChip
                  key={`${c.id}-${cnt.id}`}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  label={`${c.name} (${counterSlotShortName(cnt.id, cnt.counterType)} ×${cnt.value})`}
                  onClick={() => props.onConfirmThrullRemove(prompt.sourceCardId, c.id, cnt.id)}
                />
              )),
            )}
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onConfirmThrullRemove(prompt.sourceCardId, null, LORE_COUNTER_ID)}
            >
              {t('CounterBanner.targetOpponent')}
            </button>
          </div>
        </div>
      );
    }

    case 'thrull_extort':
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleThrullExtort')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={PRIMARY_BTN}
                onClick={() => props.onConfirmThrullExtort(n)}
              >
                {t('CounterBanner.opponentsCount', { count: n })}
              </button>
            ))}
          </div>
        </div>
      );

    case 'oaka_draw': {
      const candidates = ownCards.filter(
        (c) => !c.faceDown && hasAnyCounter(c) && isCounterNonland(c.name, cardMetaByName.get(c.name)),
      );
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleOakaDraw')}</div>
          <CounterChipList
            cards={candidates}
            cardMetaByName={cardMetaByName}
            emptyLabel={t('CounterBanner.noCandidates')}
            onPick={(cardId, cid) => props.onPickOakaDraw(prompt.sourceCardId, cardId, cid)}
          />
        </div>
      );
    }

    case 'satsuki_lore': {
      const sagas = ownCards.filter((c) => !c.faceDown && isCounterSaga(c.name, cardMetaByName.get(c.name)));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleSatsukiLore')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {sagas.length > 0 ? (
              <button
                type="button"
                className={PRIMARY_BTN}
                onClick={() => props.onConfirmSatsukiLore(prompt.sourceCardId)}
              >
                {t('CounterBanner.confirmSatsukiLore', { count: sagas.length })}
              </button>
            ) : (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            )}
            <button type="button" className={CHIP} onClick={props.onDismiss}>
              {t('CounterBanner.skip')}
            </button>
          </div>
        </div>
      );
    }

    case 'scholar_search': {
      const candidates = ownCards.filter((c) => !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleScholarSearch')}</div>
          <CounterChipList
            cards={candidates}
            cardMetaByName={cardMetaByName}
            emptyLabel={t('CounterBanner.noCandidates')}
            onPick={(cardId, cid) => props.onPickScholarSearch(prompt.sourceCardId, cardId, cid)}
          />
        </div>
      );
    }

    case 'sigurd_boast': {
      const sagas = ownCards.filter((c) => !c.faceDown && isCounterSaga(c.name, cardMetaByName.get(c.name)));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleSigurdBoast')}</div>
          {sagas.length === 0 ? (
            <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {sagas.map((s) => (
                <div key={s.id} className="inline-flex items-center gap-1 rounded-ui-sm border border-border-subtle px-1.5 py-0.5">
                  <span className="text-[11px] font-semibold text-text-primary">
                    {`${s.name} (${loreCounterValue(s)})`}
                  </span>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onPickSigurdBoast(s.id, 1)}
                  >
                    {t('CounterBanner.addLore')}
                  </button>
                  {loreCounterValue(s) > 0 && (
                    <button
                      type="button"
                      className={CHIP}
                      onClick={() => props.onPickSigurdBoast(s.id, -1)}
                    >
                      {t('CounterBanner.removeLore')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'sigurd_trigger': {
      const creatures = ownCards.filter(
        (c) => c.id !== prompt.sourceCardId && isCounterCreature(c, cardMetaByName.get(c.name)),
      );
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">
            {t('CounterBanner.titleSigurdTrigger', { saga: prompt.sagaName })}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {creatures.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              creatures.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickSigurdTriggerCreature(c.id)}
                />
              ))
            )}
            <button type="button" className={CHIP} onClick={props.onDismiss}>
              {t('CounterBanner.skip')}
            </button>
          </div>
        </div>
      );
    }

    case 'satsuki_death': {
      const boardTargets = ownCards.filter((c) => {
        const meta = cardMetaByName.get(c.name);
        return isCounterSaga(c.name, meta) || isEnchantmentCreature(c.name, meta);
      });
      const graveTargets = graveyardCards.filter((c) => isCounterSaga(c.name, cardMetaByName.get(c.name)));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleSatsukiDeath')}</div>
          {boardTargets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-semibold text-text-muted">{t('CounterBanner.fromBattlefield')}</span>
              {boardTargets.map((c) => (
                <PickerCardChip
                  key={`bf-${c.id}`}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickSatsukiReturn('battlefield', c.id)}
                />
              ))}
            </div>
          )}
          {graveTargets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-semibold text-text-muted">{t('CounterBanner.fromGraveyard')}</span>
              {graveTargets.map((c) => (
                <PickerCardChip
                  key={`gy-${c.id}`}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickSatsukiReturn('graveyard', c.id)}
                />
              ))}
            </div>
          )}
          {boardTargets.length === 0 && graveTargets.length === 0 && (
            <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
          )}
        </div>
      );
    }

    case 'xavier_choose':
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleXavierChoose')}</div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onChooseTapSubAbility('xavier_populate_remove', prompt.sourceCardId)}
            >
              {t('CounterBanner.chooseXavierPopulate')}
            </button>
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onChooseTapSubAbility('xavier_proliferate_sac', prompt.sourceCardId)}
            >
              {t('CounterBanner.chooseXavierProliferate')}
            </button>
            <button type="button" className={CHIP} onClick={props.onDismiss}>
              {t('CounterBanner.skip')}
            </button>
          </div>
        </div>
      );

    case 'xavier_populate_remove': {
      const candidates = ownCards.filter((c) => c.id !== prompt.sourceCardId && !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleXavierPopulateRemove')}</div>
          <CounterChipList
            cards={candidates}
            cardMetaByName={cardMetaByName}
            emptyLabel={t('CounterBanner.noCandidates')}
            onPick={(cardId, cid) => props.onPickXavierPopulateSource(prompt.sourceCardId, cardId, cid)}
          />
        </div>
      );
    }

    case 'xavier_populate_copy': {
      const creatures = ownCards.filter((c) => isCounterCreature(c, cardMetaByName.get(c.name)));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleXavierPopulateCopy')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {creatures.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              creatures.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickXavierPopulateCopy(c.id)}
                />
              ))
            )}
          </div>
        </div>
      );
    }

    case 'xavier_proliferate_sac': {
      const creatures = ownCards.filter(
        (c) => c.id !== prompt.sourceCardId && isCounterCreature(c, cardMetaByName.get(c.name)),
      );
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleXavierProliferateSac')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {creatures.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              creatures.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  onClick={() => props.onPickXavierProliferateSacrifice(prompt.sourceCardId, c.id)}
                />
              ))
            )}
          </div>
        </div>
      );
    }

    case 'clockspinning': {
      const candidates = ownCards.filter((c) => !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-text-primary">{t('CounterBanner.titleClockspinning')}</span>
            <button
              type="button"
              className={cx(CHIP, buyback && CHIP_ACTIVE)}
              onClick={() => setBuyback((b) => !b)}
            >
              {t('CounterBanner.buybackToggle')}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {candidates.flatMap((c) =>
              activeCountersOf(c).map((cnt) => (
                <div
                  key={`${c.id}-${cnt.id}`}
                  className="inline-flex items-center gap-1 rounded-ui-sm border border-border-subtle px-1.5 py-0.5"
                >
                  <span className="text-[11px] font-semibold text-text-primary">
                    {`${c.name} (${counterSlotShortName(cnt.id, cnt.counterType)} ×${cnt.value})`}
                  </span>
                  <button
                    type="button"
                    className={PRIMARY_BTN}
                    onClick={() => props.onConfirmClockspinning(prompt.stackCardId, c.id, cnt.id, 1, buyback)}
                  >
                    {t('CounterBanner.addOne')}
                  </button>
                  <button
                    type="button"
                    className={CHIP}
                    onClick={() => props.onConfirmClockspinning(prompt.stackCardId, c.id, cnt.id, -1, buyback)}
                  >
                    {t('CounterBanner.removeOne')}
                  </button>
                </div>
              )),
            )}
            <button
              type="button"
              className={CHIP}
              onClick={() => props.onConfirmClockspinning(prompt.stackCardId, null, LORE_COUNTER_ID, 1, buyback)}
            >
              {t('CounterBanner.targetOpponent')}
            </button>
          </div>
        </div>
      );
    }

    case 'proliferate': {
      const candidates = ownCards.filter((c) => !c.faceDown && hasAnyCounter(c));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">
            {t('CounterBanner.titleProliferate', { source: prompt.sourceName })}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.length === 0 ? (
              <span className="text-[11px] text-text-muted">{t('CounterBanner.noCandidates')}</span>
            ) : (
              candidates.map((c) => (
                <PickerCardChip
                  key={c.id}
                  card={c}
                  cardMetaByName={cardMetaByName}
                  active={selectedIds.includes(c.id)}
                  label={`${c.name} (${formatCardCounters(c)})`}
                  onClick={() => toggleId(c.id)}
                />
              ))
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.length > 0 && (
              <button
                type="button"
                className={CHIP}
                onClick={() => setSelectedIds(candidates.map((c) => c.id))}
              >
                {t('CounterBanner.selectAll')}
              </button>
            )}
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() =>
                props.onConfirmProliferate(selectedIds, {
                  fromStackCardId: prompt.fromStackCardId,
                  phaseOutAfter: prompt.phaseOutAfter,
                  sourceName: prompt.sourceName,
                })}
            >
              {t('CounterBanner.confirmProliferate', { count: selectedIds.length })}
            </button>
          </div>
        </div>
      );
    }

    case 'ripples_phase_out': {
      const candidates = ownCards.filter((c) => prompt.candidateIds.includes(c.id));
      return (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-text-primary">{t('CounterBanner.titleRipplesPhaseOut')}</div>
          <div className="flex flex-wrap items-center gap-1">
            {candidates.map((c) => (
              <PickerCardChip
                key={c.id}
                card={c}
                cardMetaByName={cardMetaByName}
                active={selectedIds.includes(c.id)}
                onClick={() => toggleId(c.id)}
              />
            ))}
            <button
              type="button"
              className={PRIMARY_BTN}
              onClick={() => props.onConfirmRipplesPhaseOut(prompt.stackCardId, selectedIds)}
            >
              {t('CounterBanner.confirmPhaseOut', { count: selectedIds.length })}
            </button>
          </div>
        </div>
      );
    }
  }
}

export default function CounterManipulationBanner(props: CounterManipulationBannerProps) {
  const { t } = useTranslation();
  const { onDragHandlePointerDown, dragging } = useFloatingPromptDragHandle();
  if (!props.prompt) {
    return null;
  }
  const promptKey = `${props.prompt.kind}-${'sourceCardId' in props.prompt ? props.prompt.sourceCardId : props.prompt.stackCardId}`;

  return (
    <FloatingPromptItem
      order={20}
      role="status"
      ariaLabel={t('CounterBanner.label')}
      fallbackClassName="pointer-events-none fixed left-1/2 top-16 z-[285] flex max-w-[92vw] -translate-x-1/2 flex-col items-center"
    >
      <div
        data-testid="counter-manipulation-banner"
        onPointerDown={onDragHandlePointerDown}
        className={cx(
          'pointer-events-auto flex max-w-[600px] items-start gap-2.5 rounded-ui-md border border-accent/80',
          'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
          onDragHandlePointerDown && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        )}
      >
        <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        <div className="min-w-0 flex-1">
          <BannerBody key={promptKey} {...props} prompt={props.prompt} />
        </div>
        <button
          type="button"
          aria-label={t('CounterBanner.dismiss')}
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
    </FloatingPromptItem>
  );
}
