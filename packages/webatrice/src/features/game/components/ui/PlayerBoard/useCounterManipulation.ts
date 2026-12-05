import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoneName } from '@cockatrice/sockatrice';

import {
  CHARGE_COUNTER_ID,
  PLUS_ONE_COUNTER_ID,
  activeCountersOf,
  appendCounterAnnotation,
  computeCardPTAfterDelta,
  computeProliferateUpdates,
  counterAbilitiesForCard,
  counterSpellKindForCard,
  counterValueOf,
  goldberryPullableCounterIds,
  hasPlusOneCounter,
  isCounterCreature,
  isCounterSaga,
  opponentControlsMoreLands,
  type CounterAbilityId,
} from '../SeatCard/counterRules';
import type { LandSearchSpec } from '../SeatCard/landSearchRules';
import { LORE_COUNTER_ID, loreCounterValue } from '../SeatCard/sagaRules';
import { isClientRuleCard } from '../SeatCard/clientCardRules';
import type {
  BattlefieldCardViewModel,
  OpponentBoardCardRef,
  PlayerCardCommands,
  PlayerCardViewModel,
  PlayerCounterCommands,
  PlayerCounterViewModel,
  PlayerZoneCommands,
} from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';

export type CounterPrompt =
  | { kind: 'power_conduit_source'; sourceCardId: string }
  | { kind: 'power_conduit_dest'; sourceCardId: string }
  | { kind: 'goldberry_choose'; sourceCardId: string }
  | { kind: 'goldberry_pull'; sourceCardId: string }
  | { kind: 'goldberry_push'; sourceCardId: string }
  | { kind: 'hex_parasite'; sourceCardId: string }
  | { kind: 'thrull_remove'; sourceCardId: string }
  | { kind: 'thrull_extort'; sourceCardId: string }
  | { kind: 'oaka_draw'; sourceCardId: string }
  | { kind: 'satsuki_lore'; sourceCardId: string }
  | { kind: 'scholar_search'; sourceCardId: string }
  | { kind: 'sigurd_boast'; sourceCardId: string }
  | { kind: 'sigurd_trigger'; sourceCardId: string; sagaName: string }
  | { kind: 'satsuki_death'; sourceCardId: string }
  | { kind: 'xavier_choose'; sourceCardId: string }
  | { kind: 'xavier_populate_remove'; sourceCardId: string }
  | { kind: 'xavier_populate_copy'; sourceCardId: string }
  | { kind: 'xavier_proliferate_sac'; sourceCardId: string }
  | { kind: 'clockspinning'; stackCardId: string }
  | {
    kind: 'proliferate';
    sourceCardId: string;
    sourceName: string;
    fromStackCardId?: string;
    phaseOutAfter?: boolean;
  }
  | { kind: 'ripples_phase_out'; stackCardId: string; candidateIds: readonly string[] };

export interface UseCounterManipulationArgs {
  isSelf: boolean;
  hydrated: boolean;
  playerId: number;
  battlefieldCards: readonly BattlefieldCardViewModel[];
  opponentBattlefieldCards?: readonly OpponentBoardCardRef[];
  stackCards?: readonly PlayerCardViewModel[];
  graveyardCards?: readonly PlayerCardViewModel[];
  manaCounters?: PlayerCounterViewModel['mana'];
  lifeCounter?: PlayerCounterViewModel['life'];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  counterCommands: PlayerCounterCommands;
  zoneCommands: PlayerZoneCommands;
  cardCommands: PlayerCardCommands;
  onStartLandSearch?: (spec: LandSearchSpec) => void;
  openZoneView?: (view: { playerId: number; zoneName: string; numberCards?: number }) => void;
  startArrow?: (sourceCardId: number, sourceCardName: string) => void;
  onSay?: (message: string) => void;
}

const EMPTY_LIST: readonly PlayerCardViewModel[] = [];
const EMPTY_OPPONENT_CARDS: readonly OpponentBoardCardRef[] = [];

export function useCounterManipulation({
  isSelf,
  hydrated,
  playerId,
  battlefieldCards,
  opponentBattlefieldCards = EMPTY_OPPONENT_CARDS,
  stackCards = EMPTY_LIST,
  graveyardCards = EMPTY_LIST,
  manaCounters,
  lifeCounter,
  cardMetaByName,
  counterCommands,
  zoneCommands,
  cardCommands,
  onStartLandSearch,
  openZoneView,
  startArrow,
  onSay,
}: UseCounterManipulationArgs) {
  const [promptQueue, setPromptQueue] = useState<CounterPrompt[]>([]);

  const initializedRef = useRef(false);
  const seenBoardIdsRef = useRef<Set<string>>(new Set());
  const prevBoardNameRef = useRef<Map<string, string>>(new Map());
  const prevSagaLoreRef = useRef<Map<string, number>>(new Map());
  const seenStackIdsRef = useRef<Set<string>>(new Set());

  const ownCards = battlefieldCards.filter(
    (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
  );

  const enqueuePrompt = useCallback((prompt: CounterPrompt) => {
    setPromptQueue((prev) => {
      const promptId = 'sourceCardId' in prompt ? prompt.sourceCardId : prompt.stackCardId;
      const alreadyQueued = prev.some((p) => {
        const existingId = 'sourceCardId' in p ? p.sourceCardId : p.stackCardId;
        return p.kind === prompt.kind && existingId === promptId;
      });
      return alreadyQueued ? prev : [...prev, prompt];
    });
  }, []);

  const closeActivePrompt = useCallback(() => {
    setPromptQueue((prev) => prev.slice(1));
  }, []);

  const replaceActivePrompt = useCallback((next: CounterPrompt) => {
    setPromptQueue((prev) => (prev.length > 0 ? [next, ...prev.slice(1)] : [next]));
  }, []);

  // Watch Scholar of New Horizons ETB, Satsuki death, Sigurd lore-gain trigger,
  // and Clockspinning / Ripples of Potential arriving on your stack.
  useEffect(() => {
    if (!isSelf || !hydrated) {
      return;
    }

    const currentOwn = battlefieldCards.filter(
      (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
    );
    const liveBoardIds = new Set(currentOwn.map((c) => c.id));
    const liveStackIds = new Set(stackCards.map((c) => c.id));
    const graveNames = new Set(graveyardCards.map((c) => c.name.toLowerCase()));

    if (!initializedRef.current) {
      initializedRef.current = true;
      for (const c of currentOwn) {
        seenBoardIdsRef.current.add(c.id);
        prevBoardNameRef.current.set(c.id, c.name);
        prevSagaLoreRef.current.set(c.id, loreCounterValue(c));
      }
      for (const sc of stackCards) {
        seenStackIdsRef.current.add(sc.id);
      }
      return;
    }

    const newPrompts: CounterPrompt[] = [];
    const counterUpdates: { cardId: number; counterId: number; value: number }[] = [];
    const ptUpdates: { cardId: number; pt: string }[] = [];

    // 1. Detect cards leaving the battlefield (Satsuki death trigger).
    for (const id of Array.from(seenBoardIdsRef.current)) {
      if (!liveBoardIds.has(id)) {
        const prevName = prevBoardNameRef.current.get(id);
        if (
          prevName
          && isClientRuleCard(prevName, 'satsuki_lore', 'satsuki, the living lore')
          && graveNames.has('satsuki, the living lore')
        ) {
          newPrompts.push({ kind: 'satsuki_death', sourceCardId: id });
        }
        seenBoardIdsRef.current.delete(id);
        prevBoardNameRef.current.delete(id);
        prevSagaLoreRef.current.delete(id);
      }
    }

    // 2. Detect newly entered Scholar of New Horizons (enters with a +1/+1 counter).
    for (const c of currentOwn) {
      if (seenBoardIdsRef.current.has(c.id)) {
        continue;
      }
      seenBoardIdsRef.current.add(c.id);
      prevBoardNameRef.current.set(c.id, c.name);
      prevSagaLoreRef.current.set(c.id, loreCounterValue(c));

      if (
        !c.faceDown
        && isClientRuleCard(c.name, 'scholar_search', 'scholar of new horizons')
        && !hasPlusOneCounter(c)
      ) {
        const numericId = Number(c.id);
        if (Number.isFinite(numericId)) {
          counterUpdates.push({ cardId: numericId, counterId: PLUS_ONE_COUNTER_ID, value: 1 });
          ptUpdates.push({
            cardId: numericId,
            pt: computeCardPTAfterDelta(c, cardMetaByName.get(c.name) ?? { typeLine: 'Creature', pt: '1/1' }, 1, 1),
          });
        }
      }
    }

    // 3. Detect Saga lore counter increases while Sigurd, Jarl of Ravensthorpe is on board.
    const sigurd = currentOwn.find(
      (c) => !c.faceDown && isClientRuleCard(c.name, 'sigurd_boast', 'sigurd, jarl of ravensthorpe'),
    );
    for (const c of currentOwn) {
      const lore = loreCounterValue(c);
      const prevLore = prevSagaLoreRef.current.get(c.id) ?? 0;
      prevSagaLoreRef.current.set(c.id, lore);
      prevBoardNameRef.current.set(c.id, c.name);

      if (sigurd && lore > prevLore && isCounterSaga(c.name, cardMetaByName.get(c.name))) {
        newPrompts.push({
          kind: 'sigurd_trigger',
          sourceCardId: sigurd.id,
          sagaName: c.name,
        });
      }
    }

    // 4. Detect Clockspinning / Ripples of Potential arriving on your stack.
    for (const id of Array.from(seenStackIdsRef.current)) {
      if (!liveStackIds.has(id)) {
        seenStackIdsRef.current.delete(id);
      }
    }
    for (const sc of stackCards) {
      if (seenStackIdsRef.current.has(sc.id)) {
        continue;
      }
      seenStackIdsRef.current.add(sc.id);
      const spellKind = counterSpellKindForCard(sc.name);
      if (spellKind === 'clockspinning') {
        newPrompts.push({ kind: 'clockspinning', stackCardId: sc.id });
      } else if (spellKind === 'ripples_of_potential') {
        newPrompts.push({
          kind: 'proliferate',
          sourceCardId: sc.id,
          sourceName: sc.name,
          fromStackCardId: sc.id,
          phaseOutAfter: true,
        });
      }
    }

    if (counterUpdates.length > 0) {
      counterCommands.setCardCounters(counterUpdates);
    }
    if (ptUpdates.length > 0) {
      cardCommands.setPT(ptUpdates);
    }
    if (newPrompts.length > 0) {
      setPromptQueue((prev) => [...prev, ...newPrompts]);
    }
  }, [
    isSelf,
    hydrated,
    playerId,
    battlefieldCards,
    stackCards,
    graveyardCards,
    cardMetaByName,
    counterCommands,
    cardCommands,
  ]);

  const tapCardIfNeeded = useCallback(
    (cardId: string) => {
      const numericId = Number(cardId);
      const card = ownCards.find((c) => c.id === cardId);
      if (Number.isFinite(numericId) && card && !card.tapped) {
        cardCommands.setTapped([numericId], true);
      }
    },
    [ownCards, cardCommands],
  );

  const adjustCardCounter = useCallback(
    (card: BattlefieldCardViewModel, counterId: number, delta: number) => {
      const numericId = Number(card.id);
      if (!Number.isFinite(numericId) || delta === 0) {
        return;
      }
      const existing = card.counters?.find((c) => c.id === counterId);
      const currentVal = existing?.value ?? 0;
      const nextVal = Math.max(0, currentVal + delta);
      const actualDelta = nextVal - currentVal;
      counterCommands.setCardCounters([{ cardId: numericId, counterId, value: nextVal }]);
      // Only adjust P/T client-side for unnamed legacy slot-1 counters; server-named +1/+1
      // counters (e.g. canonical id 100) are recomputed by the server's Layer 7c static engine.
      if (counterId === PLUS_ONE_COUNTER_ID && !existing?.counterType && actualDelta !== 0) {
        const meta = cardMetaByName.get(card.name);
        if (isCounterCreature(card, meta)) {
          cardCommands.setPT([
            { cardId: numericId, pt: computeCardPTAfterDelta(card, meta, actualDelta, actualDelta) },
          ]);
        }
      }
    },
    [cardMetaByName, counterCommands, cardCommands],
  );

  const spendManaIfAvailable = useCallback(
    (sym: 'W' | 'U' | 'B' | 'R' | 'G' | 'C', amount = 1) => {
      const slot = manaCounters?.[sym];
      if (slot && slot.count >= amount) {
        counterCommands.increment(slot.id, -amount);
        return true;
      }
      return false;
    },
    [manaCounters, counterCommands],
  );

  const executeSatsukiLore = useCallback(
    (sourceCardId: string, closePrompt: boolean) => {
      tapCardIfNeeded(sourceCardId);
      const entries: { cardId: number; counterId: number; value: number }[] = [];
      for (const c of ownCards) {
        if (c.faceDown || !isCounterSaga(c.name, cardMetaByName.get(c.name))) {
          continue;
        }
        const numericId = Number(c.id);
        if (Number.isFinite(numericId)) {
          entries.push({
            cardId: numericId,
            counterId: LORE_COUNTER_ID,
            value: loreCounterValue(c) + 1,
          });
        }
      }
      if (entries.length > 0) {
        counterCommands.setCardCounters(entries);
      }
      onSay?.(`Satsuki, the Living Lore: Put a lore counter on ${entries.length} Saga(s).`);
      if (closePrompt) {
        closeActivePrompt();
      }
    },
    [ownCards, cardMetaByName, counterCommands, tapCardIfNeeded, onSay, closeActivePrompt],
  );

  const confirmSatsukiLore = useCallback(
    (sourceCardId: string) => executeSatsukiLore(sourceCardId, true),
    [executeSatsukiLore],
  );

  const chooseTapSubAbility = useCallback(
    (
      kind: 'goldberry_pull' | 'goldberry_push' | 'xavier_populate_remove' | 'xavier_proliferate_sac',
      sourceCardId: string,
    ) => {
      replaceActivePrompt({ kind, sourceCardId });
    },
    [replaceActivePrompt],
  );

  const onTapCards = useCallback(
    (tappedCards: readonly BattlefieldCardViewModel[]) => {
      if (!isSelf || tappedCards.length === 0) {
        return;
      }
      for (const card of tappedCards) {
        if (card.faceDown) {
          continue;
        }
        const tapAbilities = counterAbilitiesForCard(card.name).filter((a) => a.requiresUntapped);
        if (tapAbilities.length === 0) {
          continue;
        }
        if (tapAbilities.length === 1) {
          switch (tapAbilities[0].id) {
            case 'power_conduit':
              enqueuePrompt({ kind: 'power_conduit_source', sourceCardId: card.id });
              break;
            case 'thrull_parasite_remove':
              enqueuePrompt({ kind: 'thrull_remove', sourceCardId: card.id });
              break;
            case 'oaka_draw':
              enqueuePrompt({ kind: 'oaka_draw', sourceCardId: card.id });
              break;
            case 'satsuki_lore':
              enqueuePrompt({ kind: 'satsuki_lore', sourceCardId: card.id });
              break;
            case 'scholar_search':
              enqueuePrompt({ kind: 'scholar_search', sourceCardId: card.id });
              break;
            default:
              break;
          }
          continue;
        }
        if (isClientRuleCard(card.name, 'goldberry_choose', 'goldberry, river-daughter')) {
          enqueuePrompt({ kind: 'goldberry_choose', sourceCardId: card.id });
        } else if (isClientRuleCard(card.name, 'xavier_choose', 'xavier sal, infested captain')) {
          enqueuePrompt({ kind: 'xavier_choose', sourceCardId: card.id });
        }
      }
    },
    [isSelf, enqueuePrompt],
  );

  const activateCounterAbility = useCallback(
    (card: BattlefieldCardViewModel, abilityId: CounterAbilityId) => {
      if (abilityId === 'satsuki_lore') {
        executeSatsukiLore(card.id, false);
        return;
      }

      switch (abilityId) {
        case 'power_conduit':
          enqueuePrompt({ kind: 'power_conduit_source', sourceCardId: card.id });
          break;
        case 'goldberry_pull':
          enqueuePrompt({ kind: 'goldberry_pull', sourceCardId: card.id });
          break;
        case 'goldberry_push':
          enqueuePrompt({ kind: 'goldberry_push', sourceCardId: card.id });
          break;
        case 'hex_parasite':
          enqueuePrompt({ kind: 'hex_parasite', sourceCardId: card.id });
          break;
        case 'thrull_parasite_remove':
          enqueuePrompt({ kind: 'thrull_remove', sourceCardId: card.id });
          break;
        case 'thrull_parasite_extort':
          enqueuePrompt({ kind: 'thrull_extort', sourceCardId: card.id });
          break;
        case 'oaka_draw':
          enqueuePrompt({ kind: 'oaka_draw', sourceCardId: card.id });
          break;
        case 'scholar_search':
          enqueuePrompt({ kind: 'scholar_search', sourceCardId: card.id });
          break;
        case 'sigurd_boast':
          enqueuePrompt({ kind: 'sigurd_boast', sourceCardId: card.id });
          break;
        case 'xavier_populate':
          enqueuePrompt({ kind: 'xavier_populate_remove', sourceCardId: card.id });
          break;
        case 'xavier_proliferate':
          enqueuePrompt({ kind: 'xavier_proliferate_sac', sourceCardId: card.id });
          break;
      }
    },
    [executeSatsukiLore, enqueuePrompt],
  );

  const activateCounterSpell = useCallback((stackCard: PlayerCardViewModel) => {
    const kind = counterSpellKindForCard(stackCard.name);
    if (kind === 'clockspinning') {
      setPromptQueue((prev) => {
        if (prev.some((p) => p.kind === 'clockspinning' && p.stackCardId === stackCard.id)) {
          return prev;
        }
        return [...prev, { kind: 'clockspinning', stackCardId: stackCard.id }];
      });
    } else if (kind === 'ripples_of_potential') {
      setPromptQueue((prev) => {
        if (prev.some((p) => p.kind === 'proliferate' && p.fromStackCardId === stackCard.id)) {
          return prev;
        }
        return [
          ...prev,
          {
            kind: 'proliferate',
            sourceCardId: stackCard.id,
            sourceName: stackCard.name,
            fromStackCardId: stackCard.id,
            phaseOutAfter: true,
          },
        ];
      });
    }
  }, []);

  // --- Interactive step handlers ---

  const pickPowerConduitSource = useCallback(
    (sourceCardId: string, targetCardId: string, counterId: number) => {
      const target = ownCards.find((c) => c.id === targetCardId);
      if (!target) {
        return;
      }
      tapCardIfNeeded(sourceCardId);
      adjustCardCounter(target, counterId, -1);
      replaceActivePrompt({ kind: 'power_conduit_dest', sourceCardId });
    },
    [ownCards, tapCardIfNeeded, adjustCardCounter, replaceActivePrompt],
  );

  const pickPowerConduitDest = useCallback(
    (targetCardId: string, mode: 'plus_one' | 'charge') => {
      const target = ownCards.find((c) => c.id === targetCardId);
      if (target) {
        adjustCardCounter(target, mode === 'plus_one' ? PLUS_ONE_COUNTER_ID : CHARGE_COUNTER_ID, 1);
      }
      closeActivePrompt();
    },
    [ownCards, adjustCardCounter, closeActivePrompt],
  );

  const pickGoldberryPull = useCallback(
    (goldberryId: string, fromCardId: string) => {
      const goldberry = ownCards.find((c) => c.id === goldberryId);
      const from = ownCards.find((c) => c.id === fromCardId);
      if (!goldberry || !from) {
        closeActivePrompt();
        return;
      }
      const ids = goldberryPullableCounterIds(goldberry, from);
      if (ids.length === 0) {
        closeActivePrompt();
        return;
      }
      tapCardIfNeeded(goldberryId);
      const entries: { cardId: number; counterId: number; value: number }[] = [];
      const ptEntries: { cardId: number; pt: string }[] = [];
      const gbNum = Number(goldberry.id);
      const fromNum = Number(from.id);
      for (const cid of ids) {
        if (Number.isFinite(fromNum)) {
          entries.push({ cardId: fromNum, counterId: cid, value: Math.max(0, counterValueOf(from, cid) - 1) });
        }
        if (Number.isFinite(gbNum)) {
          entries.push({ cardId: gbNum, counterId: cid, value: counterValueOf(goldberry, cid) + 1 });
        }
        if (cid === PLUS_ONE_COUNTER_ID) {
          const fromMeta = cardMetaByName.get(from.name);
          if (Number.isFinite(fromNum) && isCounterCreature(from, fromMeta)) {
            ptEntries.push({ cardId: fromNum, pt: computeCardPTAfterDelta(from, fromMeta, -1, -1) });
          }
          const gbMeta = cardMetaByName.get(goldberry.name);
          if (Number.isFinite(gbNum) && isCounterCreature(goldberry, gbMeta)) {
            ptEntries.push({ cardId: gbNum, pt: computeCardPTAfterDelta(goldberry, gbMeta, 1, 1) });
          }
        }
      }
      if (entries.length > 0) {
        counterCommands.setCardCounters(entries);
      }
      if (ptEntries.length > 0) {
        cardCommands.setPT(ptEntries);
      }
      closeActivePrompt();
    },
    [ownCards, cardMetaByName, tapCardIfNeeded, counterCommands, cardCommands, closeActivePrompt],
  );

  const pickGoldberryPush = useCallback(
    (goldberryId: string, toCardId: string, counterIds: readonly number[]) => {
      const goldberry = ownCards.find((c) => c.id === goldberryId);
      const to = ownCards.find((c) => c.id === toCardId);
      if (!goldberry || !to) {
        closeActivePrompt();
        return;
      }
      const chosenIds = counterIds.length > 0 ? counterIds : activeCountersOf(goldberry).map((c) => c.id);
      if (chosenIds.length === 0) {
        closeActivePrompt();
        return;
      }
      tapCardIfNeeded(goldberryId);
      spendManaIfAvailable('U', 1);
      const entries: { cardId: number; counterId: number; value: number }[] = [];
      const ptEntries: { cardId: number; pt: string }[] = [];
      const gbNum = Number(goldberry.id);
      const toNum = Number(to.id);
      for (const cid of chosenIds) {
        const cur = counterValueOf(goldberry, cid);
        if (cur <= 0) {
          continue;
        }
        if (Number.isFinite(gbNum)) {
          entries.push({ cardId: gbNum, counterId: cid, value: cur - 1 });
        }
        if (Number.isFinite(toNum)) {
          entries.push({ cardId: toNum, counterId: cid, value: counterValueOf(to, cid) + 1 });
        }
        if (cid === PLUS_ONE_COUNTER_ID) {
          const gbMeta = cardMetaByName.get(goldberry.name);
          if (Number.isFinite(gbNum) && isCounterCreature(goldberry, gbMeta)) {
            ptEntries.push({ cardId: gbNum, pt: computeCardPTAfterDelta(goldberry, gbMeta, -1, -1) });
          }
          const toMeta = cardMetaByName.get(to.name);
          if (Number.isFinite(toNum) && isCounterCreature(to, toMeta)) {
            ptEntries.push({ cardId: toNum, pt: computeCardPTAfterDelta(to, toMeta, 1, 1) });
          }
        }
      }
      if (entries.length > 0) {
        counterCommands.setCardCounters(entries);
      }
      if (ptEntries.length > 0) {
        cardCommands.setPT(ptEntries);
      }
      zoneCommands.draw(1);
      closeActivePrompt();
    },
    [
      ownCards,
      cardMetaByName,
      tapCardIfNeeded,
      spendManaIfAvailable,
      counterCommands,
      cardCommands,
      zoneCommands,
      closeActivePrompt,
    ],
  );

  const confirmHexParasite = useCallback(
    (sourceCardId: string, targetCardId: string | null, counterId: number, amount: number, payLife: boolean) => {
      const hex = ownCards.find((c) => c.id === sourceCardId);
      const hexNum = Number(sourceCardId);
      if (payLife && lifeCounter) {
        counterCommands.increment(lifeCounter.id, -2);
      } else if (!payLife) {
        spendManaIfAvailable('B', 1);
      }
      const removed = Math.max(0, amount);
      if (targetCardId) {
        const target = ownCards.find((c) => c.id === targetCardId);
        if (target && removed > 0) {
          const actual = Math.min(removed, counterValueOf(target, counterId));
          adjustCardCounter(target, counterId, -actual);
          if (hex && Number.isFinite(hexNum) && actual > 0) {
            cardCommands.setPT([
              { cardId: hexNum, pt: computeCardPTAfterDelta(hex, cardMetaByName.get(hex.name), actual, 0) },
            ]);
          }
        }
      } else {
        if (Number.isFinite(hexNum)) {
          startArrow?.(hexNum, 'Hex Parasite');
        }
        onSay?.(`Hex Parasite: Remove up to ${removed} counter(s) from target permanent (+${removed}/+0 until EOT).`);
        if (hex && Number.isFinite(hexNum) && removed > 0) {
          cardCommands.setPT([
            { cardId: hexNum, pt: computeCardPTAfterDelta(hex, cardMetaByName.get(hex.name), removed, 0) },
          ]);
        }
      }
      closeActivePrompt();
    },
    [
      ownCards,
      lifeCounter,
      cardMetaByName,
      counterCommands,
      spendManaIfAvailable,
      adjustCardCounter,
      cardCommands,
      startArrow,
      onSay,
      closeActivePrompt,
    ],
  );

  const confirmThrullRemove = useCallback(
    (sourceCardId: string, targetCardId: string | null, counterId: number) => {
      tapCardIfNeeded(sourceCardId);
      if (lifeCounter) {
        counterCommands.increment(lifeCounter.id, -2);
      }
      if (targetCardId) {
        const target = ownCards.find((c) => c.id === targetCardId);
        if (target) {
          adjustCardCounter(target, counterId, -1);
        }
      } else {
        const numericId = Number(sourceCardId);
        if (Number.isFinite(numericId)) {
          startArrow?.(numericId, 'Thrull Parasite');
        }
        onSay?.('Thrull Parasite: Paid 2 life — remove a counter from target nonland permanent.');
      }
      closeActivePrompt();
    },
    [ownCards, lifeCounter, tapCardIfNeeded, counterCommands, adjustCardCounter, startArrow, onSay, closeActivePrompt],
  );

  const confirmThrullExtort = useCallback(
    (opponentCount: number) => {
      if (!spendManaIfAvailable('B', 1)) {
        spendManaIfAvailable('W', 1);
      }
      if (lifeCounter && opponentCount > 0) {
        counterCommands.increment(lifeCounter.id, opponentCount);
      }
      onSay?.(`Thrull Parasite (Extort): Each opponent loses 1 life; I gain ${opponentCount} life.`);
      closeActivePrompt();
    },
    [lifeCounter, spendManaIfAvailable, counterCommands, onSay, closeActivePrompt],
  );

  const pickOakaDraw = useCallback(
    (sourceCardId: string, targetCardId: string, counterId: number) => {
      const target = ownCards.find((c) => c.id === targetCardId);
      if (target) {
        tapCardIfNeeded(sourceCardId);
        adjustCardCounter(target, counterId, -1);
        zoneCommands.draw(1);
      }
      closeActivePrompt();
    },
    [ownCards, tapCardIfNeeded, adjustCardCounter, zoneCommands, closeActivePrompt],
  );

  const pickScholarSearch = useCallback(
    (sourceCardId: string, targetCardId: string, counterId: number) => {
      const target = ownCards.find((c) => c.id === targetCardId);
      if (target) {
        tapCardIfNeeded(sourceCardId);
        adjustCardCounter(target, counterId, -1);
        if (onStartLandSearch) {
          const canEnterTapped = opponentControlsMoreLands(ownCards, opponentBattlefieldCards, cardMetaByName);
          const sourceName = ownCards.find((c) => c.id === sourceCardId)?.name ?? 'Scholar of New Horizons';
          onStartLandSearch({
            sourceName,
            subtypes: ['Plains'],
            basicOnly: false,
            toBattlefield: canEnterTapped ? 1 : 0,
            toHand: 1,
            entersTapped: true,
            ...(canEnterTapped ? { chooseDestination: true } : {}),
            lifeCost: 0,
            isFetchland: false,
          });
        } else {
          openZoneView?.({ playerId, zoneName: ZoneName.DECK });
          onSay?.(
            'Scholar of New Horizons: Searching for a Plains '
            + '(onto battlefield tapped if an opponent has more lands, else to hand), then shuffling.',
          );
        }
      }
      closeActivePrompt();
    },
    [
      ownCards,
      opponentBattlefieldCards,
      cardMetaByName,
      playerId,
      tapCardIfNeeded,
      adjustCardCounter,
      onStartLandSearch,
      openZoneView,
      onSay,
      closeActivePrompt,
    ],
  );

  const pickSigurdBoast = useCallback(
    (sagaCardId: string, delta: 1 | -1) => {
      const saga = ownCards.find((c) => c.id === sagaCardId);
      if (saga) {
        adjustCardCounter(saga, LORE_COUNTER_ID, delta);
      }
      closeActivePrompt();
    },
    [ownCards, adjustCardCounter, closeActivePrompt],
  );

  const pickSigurdTriggerCreature = useCallback(
    (creatureCardId: string) => {
      const creature = ownCards.find((c) => c.id === creatureCardId);
      if (creature) {
        adjustCardCounter(creature, PLUS_ONE_COUNTER_ID, 1);
      }
      closeActivePrompt();
    },
    [ownCards, adjustCardCounter, closeActivePrompt],
  );

  const pickSatsukiReturn = useCallback(
    (zone: 'battlefield' | 'graveyard', cardId: string) => {
      const numericId = Number(cardId);
      if (Number.isFinite(numericId)) {
        zoneCommands.moveCards(
          zone === 'battlefield' ? ZoneName.TABLE : ZoneName.GRAVE,
          [numericId],
          { zone: ZoneName.HAND },
        );
      }
      closeActivePrompt();
    },
    [zoneCommands, closeActivePrompt],
  );

  const pickXavierPopulateSource = useCallback(
    (sourceCardId: string, targetCardId: string, counterId: number) => {
      const target = ownCards.find((c) => c.id === targetCardId);
      if (!target) {
        closeActivePrompt();
        return;
      }
      tapCardIfNeeded(sourceCardId);
      adjustCardCounter(target, counterId, -1);
      replaceActivePrompt({ kind: 'xavier_populate_copy', sourceCardId });
    },
    [ownCards, tapCardIfNeeded, adjustCardCounter, replaceActivePrompt, closeActivePrompt],
  );

  const pickXavierPopulateCopy = useCallback(
    (tokenCardId: string) => {
      const token = ownCards.find((c) => c.id === tokenCardId);
      if (token) {
        const meta = cardMetaByName.get(token.name);
        cardCommands.clone({
          name: token.name,
          providerId: token.scryfallId,
          color: token.color ?? '',
          pt: token.pt ?? meta?.pt ?? '',
          annotation: token.annotation ?? '',
          y: token.slot.row,
        });
      }
      closeActivePrompt();
    },
    [ownCards, cardMetaByName, cardCommands, closeActivePrompt],
  );

  const pickXavierProliferateSacrifice = useCallback(
    (sourceCardId: string, sacrificeCardId: string) => {
      const numericId = Number(sacrificeCardId);
      if (Number.isFinite(numericId)) {
        tapCardIfNeeded(sourceCardId);
        zoneCommands.moveCards(ZoneName.TABLE, [numericId], { zone: ZoneName.GRAVE });
        replaceActivePrompt({
          kind: 'proliferate',
          sourceCardId,
          sourceName: 'Xavier Sal, Infested Captain',
        });
        return;
      }
      closeActivePrompt();
    },
    [tapCardIfNeeded, zoneCommands, replaceActivePrompt, closeActivePrompt],
  );

  const confirmClockspinning = useCallback(
    (stackCardId: string, targetCardId: string | null, counterId: number, delta: 1 | -1, buyback: boolean) => {
      if (targetCardId) {
        const target = ownCards.find((c) => c.id === targetCardId);
        if (target) {
          adjustCardCounter(target, counterId, delta);
        }
      } else {
        onSay?.(`Clockspinning: ${delta > 0 ? 'Add 1' : 'Remove 1'} counter on target permanent/suspended card.`);
      }
      const stackNum = Number(stackCardId);
      if (Number.isFinite(stackNum) && stackCards.some((sc) => sc.id === stackCardId)) {
        zoneCommands.moveCards(ZoneName.STACK, [stackNum], {
          zone: buyback ? ZoneName.HAND : ZoneName.GRAVE,
        });
      }
      closeActivePrompt();
    },
    [ownCards, stackCards, adjustCardCounter, zoneCommands, onSay, closeActivePrompt],
  );

  const confirmProliferate = useCallback(
    (
      selectedCardIds: readonly string[],
      options: { fromStackCardId?: string; phaseOutAfter?: boolean; sourceName: string },
    ) => {
      const chosen = ownCards.filter((c) => selectedCardIds.includes(c.id));
      const { counterEntries, ptEntries, affectedCardIds } = computeProliferateUpdates(chosen, cardMetaByName);
      if (counterEntries.length > 0) {
        counterCommands.setCardCounters(counterEntries);
      }
      if (ptEntries.length > 0) {
        cardCommands.setPT(ptEntries);
      }
      onSay?.(`${options.sourceName}: Proliferated ${affectedCardIds.length} permanent(s).`);

      if (options.phaseOutAfter && options.fromStackCardId && affectedCardIds.length > 0) {
        replaceActivePrompt({
          kind: 'ripples_phase_out',
          stackCardId: options.fromStackCardId,
          candidateIds: affectedCardIds,
        });
        return;
      }

      if (options.fromStackCardId) {
        const stackNum = Number(options.fromStackCardId);
        if (Number.isFinite(stackNum) && stackCards.some((sc) => sc.id === options.fromStackCardId)) {
          zoneCommands.moveCards(ZoneName.STACK, [stackNum], { zone: ZoneName.GRAVE });
        }
      }
      closeActivePrompt();
    },
    [ownCards, stackCards, cardMetaByName, counterCommands, cardCommands, zoneCommands, onSay, replaceActivePrompt, closeActivePrompt],
  );

  const confirmRipplesPhaseOut = useCallback(
    (stackCardId: string, selectedCardIds: readonly string[]) => {
      for (const id of selectedCardIds) {
        const card = ownCards.find((c) => c.id === id);
        const numericId = Number(id);
        if (card && Number.isFinite(numericId)) {
          cardCommands.setAnnotation(numericId, appendCounterAnnotation(card.annotation, 'Phased out'));
        }
      }
      if (selectedCardIds.length > 0) {
        onSay?.(`Ripples of Potential: Phased out ${selectedCardIds.length} permanent(s) until my next turn.`);
      }
      const stackNum = Number(stackCardId);
      if (Number.isFinite(stackNum) && stackCards.some((sc) => sc.id === stackCardId)) {
        zoneCommands.moveCards(ZoneName.STACK, [stackNum], { zone: ZoneName.GRAVE });
      }
      closeActivePrompt();
    },
    [ownCards, stackCards, cardCommands, zoneCommands, onSay, closeActivePrompt],
  );

  return {
    activePrompt: promptQueue[0] ?? null,
    pendingCount: promptQueue.length,
    ownCards,
    graveyardCards,
    onTapCards,
    activateCounterAbility,
    activateCounterSpell,
    confirmSatsukiLore,
    chooseTapSubAbility,
    pickPowerConduitSource,
    pickPowerConduitDest,
    pickGoldberryPull,
    pickGoldberryPush,
    confirmHexParasite,
    confirmThrullRemove,
    confirmThrullExtort,
    pickOakaDraw,
    pickScholarSearch,
    pickSigurdBoast,
    pickSigurdTriggerCreature,
    pickSatsukiReturn,
    pickXavierPopulateSource,
    pickXavierPopulateCopy,
    pickXavierProliferateSacrifice,
    confirmClockspinning,
    confirmProliferate,
    confirmRipplesPhaseOut,
    dismissCounterPrompt: closeActivePrompt,
  };
}
