import { useCallback, useEffect, useRef, useState } from 'react';
import { Phase } from '@cockatrice/datatrice';
import { ZoneName } from '@cockatrice/sockatrice';
import { usePreference } from '@app/hooks';

import {
  LORE_COUNTER_ID,
  loreCounterValue,
  resolveSagaInfo,
  sagaFinalChapterWatchers,
  type SagaChapterEntry,
  type SagaTransformTarget,
} from '../SeatCard/sagaRules';
import {
  PLUS_ONE_COUNTER_ID,
  SMAUG_DEATH_TREASURE_TOKEN,
  THE_RING_EMBLEM_TOKEN,
  appendAnnotation,
  applyPlusOneCountersPT,
  effectivePT,
  effectivePower,
  hasPowerFourOrGreater,
  isCreatureCard,
  isLandCard,
  isLegendaryCard,
  isSagaTypeLine,
  parseChosenCardName,
  resolveChapterEffects,
  totalOtherPermanentManaValue,
  type SagaBattlefieldFilter,
  type SagaEffectAction,
  type SagaGraveyardFilter,
  type SagaTokenSpec,
} from '../SeatCard/sagaEffects';
import { specForSagaLandSearch, type LandSearchSpec } from '../SeatCard/landSearchRules';
import { isClientRuleCard } from '../SeatCard/clientCardRules';
import type {
  BattlefieldCardViewModel,
  ManaSymbol,
  OpponentBoardCardRef,
  PlayerCardCommands,
  PlayerCardViewModel,
  PlayerCounterCommands,
  PlayerCounterViewModel,
  PlayerZoneCommands,
} from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface SagaReadAheadPrompt {
  cardId: string;
  cardName: string;
  finalChapter: number;
  chapters: readonly SagaChapterEntry[];
}

export type SagaInteraction =
  | {
    kind: 'pick_hand_card';
    mode: 'discard_to_draw' | 'discard_only';
    remaining: number;
    optional: boolean;
  }
  | {
    kind: 'pick_graveyard_card';
    mode: 'return_to_hand' | 'return_to_battlefield' | 'exile';
    filter: SagaGraveyardFilter;
    excludeIds?: readonly string[];
    optional: boolean;
  }
  | {
    kind: 'pick_graveyard_multi';
    mode: 'shuffle_into_library';
  }
  | {
    kind: 'pick_battlefield_card';
    mode: 'add_pt_counters' | 'annotate' | 'copy_permanent' | 'exile_own' | 'ring_bearer';
    filter: SagaBattlefieldFilter;
    maxTargets: number;
    optional: boolean;
    amount?: number;
    note?: string;
    hasteAndSacrifice?: boolean;
    sagaLoreUpTo?: number;
    millByRingBearerPower?: boolean;
  }
  | {
    kind: 'pick_number';
    mode: 'yojimbo_treasures';
    min: number;
    max: number;
    suggested: number;
  }
  | {
    kind: 'pick_copy_lore';
    sourceCardId: string;
    sourceCardName: string;
    maxLore: number;
    hasteAndSacrifice: boolean;
  }
  | {
    kind: 'input_card_name';
  }
  | {
    kind: 'confirm_medomai_draw';
    chosenName: string | null;
    count: number;
  }
  | {
    kind: 'confirm_akroan_deaths';
    lethalCardIds: readonly string[];
  };

export interface SagaChapterNotice {
  cardId: string;
  cardName: string;
  currentLore: number;
  finalChapter: number;
  triggeredChapters: readonly SagaChapterEntry[];
  effects: readonly SagaEffectAction[];
  resolved: boolean;
  statusNote?: string;
  interaction?: SagaInteraction;
  isFinalChapter: boolean;
  transformTarget?: SagaTransformTarget;
  watchers: readonly string[];
  /** Present for Smaug's death trigger notice so the player can create 14 Treasure tokens in one click. */
  isSmaugDeath?: boolean;
}

export interface UseSagaLifecycleArgs {
  isSelf: boolean;
  hydrated: boolean;
  isActive: boolean;
  activePhase: number | undefined;
  playerId: number;
  battlefieldCards: readonly BattlefieldCardViewModel[];
  handCards?: readonly PlayerCardViewModel[];
  graveyardCards?: readonly PlayerCardViewModel[];
  deckCount?: number;
  manaCounters?: PlayerCounterViewModel['mana'];
  lifeCounter?: PlayerCounterViewModel['life'];
  opponentBattlefieldCards?: readonly OpponentBoardCardRef[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  counterCommands: PlayerCounterCommands;
  zoneCommands: PlayerZoneCommands;
  cardCommands: PlayerCardCommands;
  openZoneView?: (view: { playerId: number; zoneName: string; numberCards?: number }) => void;
  onStartLandSearch?: (spec: LandSearchSpec) => void;
  startArrow?: (sourceCardId: number, sourceCardName: string) => void;
  onSay?: (message: string) => void;
}

const EMPTY_CARDS: readonly PlayerCardViewModel[] = [];

export function useSagaLifecycle({
  isSelf,
  hydrated,
  isActive,
  activePhase,
  playerId,
  battlefieldCards,
  handCards = EMPTY_CARDS,
  graveyardCards = EMPTY_CARDS,
  deckCount = 0,
  manaCounters,
  lifeCounter,
  opponentBattlefieldCards,
  cardMetaByName,
  counterCommands,
  zoneCommands,
  cardCommands,
  openZoneView,
  onStartLandSearch,
  startArrow,
  onSay,
}: UseSagaLifecycleArgs) {
  const annotateTokens = usePreference('annotateTokens');
  const [readAheadQueue, setReadAheadQueue] = useState<SagaReadAheadPrompt[]>([]);
  const [sagaNotices, setSagaNotices] = useState<SagaChapterNotice[]>([]);

  const initializedRef = useRef(false);
  const seenCardIdsRef = useRef<Set<string>>(new Set());
  const prevLoreByIdRef = useRef<Map<string, number>>(new Map());
  const prevNameByIdRef = useRef<Map<string, string>>(new Map());
  const readAheadAppliedRef = useRef<Set<string>>(new Set());
  const pendingCopyLoreRef = useRef<{ name: string; lore: number }[]>([]);
  const prevPhaseRef = useRef<number | undefined>(undefined);
  const prevActiveRef = useRef<boolean>(false);

  const ownCards = battlefieldCards.filter(
    (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
  );

  // Track ETB, lore counter increases, Smaug leaving battlefield, and Precombat Main Phase Saga advancement.
  useEffect(() => {
    if (!isSelf || !hydrated) {
      return;
    }

    const currentOwn = battlefieldCards.filter(
      (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
    );
    const liveIds = new Set(currentOwn.map((c) => c.id));

    if (!initializedRef.current) {
      initializedRef.current = true;
      for (const c of currentOwn) {
        seenCardIdsRef.current.add(c.id);
        prevLoreByIdRef.current.set(c.id, loreCounterValue(c));
        prevNameByIdRef.current.set(c.id, c.name);
      }
      prevPhaseRef.current = activePhase;
      prevActiveRef.current = isActive;
      return;
    }

    // Detect Smaug leaving the battlefield to offer its 14-Treasure death trigger.
    const smaugLeftIds: string[] = [];
    for (const id of Array.from(seenCardIdsRef.current)) {
      if (!liveIds.has(id)) {
        const prevName = prevNameByIdRef.current.get(id);
        if (prevName && isClientRuleCard(prevName, 'smaug_death_treasure', 'smaug')) {
          smaugLeftIds.push(id);
        }
        seenCardIdsRef.current.delete(id);
        prevLoreByIdRef.current.delete(id);
        prevNameByIdRef.current.delete(id);
        readAheadAppliedRef.current.delete(id);
      }
    }

    setReadAheadQueue((prev) => {
      const next = prev.filter((p) => liveIds.has(p.cardId));
      return next.length === prev.length ? prev : next;
    });
    setSagaNotices((prev) => {
      const next = prev.filter((n) => {
        if (n.isSmaugDeath) {
          return true;
        }
        const live = currentOwn.find((c) => c.id === n.cardId);
        return !!live && !!resolveSagaInfo(live, cardMetaByName.get(live.name), currentOwn);
      });
      return next.length === prev.length ? prev : next;
    });

    const counterUpdates: { cardId: number; counterId: number; value: number }[] = [];
    const newReadAhead: SagaReadAheadPrompt[] = [];
    const newNotices: SagaChapterNotice[] = [];
    const justEnteredIds = new Set<string>();

    for (const smaugId of smaugLeftIds) {
      newNotices.push({
        cardId: `smaug-death-${smaugId}`,
        cardName: 'Smaug',
        currentLore: 0,
        finalChapter: 0,
        triggeredChapters: [],
        effects: [{ kind: 'create_token', token: SMAUG_DEATH_TREASURE_TOKEN }],
        resolved: false,
        isFinalChapter: false,
        watchers: [],
        isSmaugDeath: true,
      });
    }

    // 1. Detect newly entered Sagas (ETB).
    for (const c of currentOwn) {
      if (seenCardIdsRef.current.has(c.id)) {
        continue;
      }
      const meta = cardMetaByName.get(c.name);
      // Track Smaug tokens immediately even if Scryfall meta isn't loaded.
      if (isClientRuleCard(c.name, 'smaug_death_treasure', 'smaug')) {
        seenCardIdsRef.current.add(c.id);
        prevNameByIdRef.current.set(c.id, c.name);
        prevLoreByIdRef.current.set(c.id, loreCounterValue(c));
        continue;
      }
      if (!meta && !c.faceDown) {
        continue;
      }
      seenCardIdsRef.current.add(c.id);
      prevNameByIdRef.current.set(c.id, c.name);
      const lore = loreCounterValue(c);
      prevLoreByIdRef.current.set(c.id, lore);

      const info = resolveSagaInfo(c, meta, currentOwn);
      if (!info || lore > 0) {
        continue;
      }
      justEnteredIds.add(c.id);

      // Check if this Saga was cloned by Esper Terra with a chosen starting lore count.
      const copyIdx = pendingCopyLoreRef.current.findIndex(
        (p) => p.name.toLowerCase() === c.name.toLowerCase(),
      );
      if (copyIdx >= 0) {
        const [{ lore: chosenLore }] = pendingCopyLoreRef.current.splice(copyIdx, 1);
        const numericId = Number(c.id);
        if (chosenLore > 0 && Number.isFinite(numericId)) {
          counterUpdates.push({ cardId: numericId, counterId: LORE_COUNTER_ID, value: chosenLore });
        }
        continue;
      }

      if (info.hasReadAhead) {
        newReadAhead.push({
          cardId: c.id,
          cardName: c.name,
          finalChapter: info.finalChapter,
          chapters: info.chapters,
        });
      } else {
        const numericId = Number(c.id);
        if (Number.isFinite(numericId)) {
          counterUpdates.push({ cardId: numericId, counterId: LORE_COUNTER_ID, value: 1 });
        }
      }
    }

    // 2. Detect lore counter increases on Sagas.
    for (const c of currentOwn) {
      if (!seenCardIdsRef.current.has(c.id)) {
        continue;
      }
      const lore = loreCounterValue(c);
      const prevLore = prevLoreByIdRef.current.get(c.id) ?? 0;
      prevLoreByIdRef.current.set(c.id, lore);
      prevNameByIdRef.current.set(c.id, c.name);

      if (lore <= prevLore || lore <= 0) {
        continue;
      }
      const info = resolveSagaInfo(c, cardMetaByName.get(c.name), currentOwn);
      if (!info) {
        continue;
      }
      const fromReadAhead = readAheadAppliedRef.current.delete(c.id);
      const triggered = fromReadAhead
        ? info.chapters.filter((ch) => ch.chapter === lore)
        : info.chapters.filter((ch) => ch.chapter > prevLore && ch.chapter <= lore);
      const effects = triggered.flatMap((ch) => resolveChapterEffects(c.name, ch));
      const isFinalChapter = lore >= info.finalChapter;
      newNotices.push({
        cardId: c.id,
        cardName: c.name,
        currentLore: lore,
        finalChapter: info.finalChapter,
        triggeredChapters: triggered,
        effects,
        resolved: false,
        isFinalChapter,
        transformTarget: info.transformTarget,
        watchers: isFinalChapter ? sagaFinalChapterWatchers(currentOwn) : [],
      });
    }

    // 3. Beginning of your Precombat Main Phase (Phase.FirstMain): add +1 lore counter to each Saga you control.
    const enteredFirstMain = isActive
      && activePhase === Phase.FirstMain
      && (
        !prevActiveRef.current
        || (prevPhaseRef.current != null && prevPhaseRef.current < Phase.FirstMain)
      );

    if (enteredFirstMain) {
      for (const c of currentOwn) {
        if (justEnteredIds.has(c.id)) {
          continue;
        }
        const info = resolveSagaInfo(c, cardMetaByName.get(c.name), currentOwn);
        if (!info) {
          continue;
        }
        const lore = loreCounterValue(c);
        if (lore >= info.finalChapter) {
          continue;
        }
        const numericId = Number(c.id);
        if (Number.isFinite(numericId)) {
          counterUpdates.push({ cardId: numericId, counterId: LORE_COUNTER_ID, value: lore + 1 });
        }
      }
    }

    prevPhaseRef.current = activePhase;
    prevActiveRef.current = isActive;

    if (counterUpdates.length > 0) {
      counterCommands.setCardCounters(counterUpdates);
    }
    if (newReadAhead.length > 0) {
      setReadAheadQueue((prev) => {
        const existing = new Set(prev.map((p) => p.cardId));
        const additions = newReadAhead.filter((p) => !existing.has(p.cardId));
        return additions.length > 0 ? prev.concat(additions) : prev;
      });
    }
    if (newNotices.length > 0) {
      setSagaNotices((prev) => {
        const byId = new Map(prev.map((n) => [n.cardId, n]));
        for (const n of newNotices) {
          byId.set(n.cardId, n);
        }
        return Array.from(byId.values());
      });
    }
  }, [isSelf, hydrated, isActive, activePhase, playerId, battlefieldCards, cardMetaByName, counterCommands]);

  const updateNotice = useCallback((cardId: string, patch: Partial<SagaChapterNotice>) => {
    setSagaNotices((prev) =>
      prev.map((n) => (n.cardId === cardId ? { ...n, ...patch } : n)),
    );
  }, []);

  const millCards = useCallback(
    (count: number) => {
      const actual = Math.min(count, deckCount);
      if (actual <= 0) {
        return 0;
      }
      const indices: number[] = [];
      for (let i = actual - 1; i >= 0; i--) {
        indices.push(i);
      }
      zoneCommands.moveCards(ZoneName.DECK, indices, { zone: ZoneName.GRAVE });
      return actual;
    },
    [deckCount, zoneCommands],
  );

  const addManaToPool = useCallback(
    (mana: Partial<Record<ManaSymbol, number>>) => {
      if (!manaCounters) {
        return;
      }
      for (const [sym, amount] of Object.entries(mana) as [ManaSymbol, number | undefined][]) {
        if (!amount || amount <= 0) {
          continue;
        }
        const slot = manaCounters[sym];
        if (slot) {
          counterCommands.increment(slot.id, amount);
        }
      }
    },
    [manaCounters, counterCommands],
  );

  const spawnToken = useCallback(
    (spec: SagaTokenSpec, count = spec.count ?? 1) => {
      for (let i = 0; i < count; i++) {
        void cardCommands.createToken({
          name: spec.name,
          color: spec.color,
          pt: spec.pt,
          annotation: annotateTokens ? spec.annotation : '',
          destroyOnZoneChange: true,
          faceDown: false,
        });
      }
    },
    [cardCommands, annotateTokens],
  );

  const ensureRingEmblem = useCallback(() => {
    const hasRing = ownCards.some((c) => !c.faceDown && isClientRuleCard(c.name, 'the_ring_emblem', 'the ring'));
    if (!hasRing) {
      spawnToken(THE_RING_EMBLEM_TOKEN, 1);
    }
  }, [ownCards, spawnToken]);

  const transformSaga = useCallback(
    (notice: SagaChapterNotice) => {
      const numericId = Number(notice.cardId);
      const target = notice.transformTarget;
      if (Number.isFinite(numericId) && target) {
        void cardCommands.createToken({
          name: target.name,
          color: target.color,
          pt: target.pt,
          annotation: annotateTokens ? (target.text ?? '') : '',
          destroyOnZoneChange: false,
          faceDown: false,
          targetCardId: numericId,
          targetMode: 'transform_into',
        });
      }
      setSagaNotices((prev) => prev.filter((n) => n.cardId !== notice.cardId));
    },
    [cardCommands, annotateTokens],
  );

  const resolveSagaChapter = useCallback(
    (notice: SagaChapterNotice) => {
      if (notice.isSmaugDeath) {
        spawnToken(SMAUG_DEATH_TREASURE_TOKEN, 14);
        setSagaNotices((prev) => prev.filter((n) => n.cardId !== notice.cardId));
        return;
      }

      const sourceCard = ownCards.find((c) => c.id === notice.cardId);
      const numericId = Number(notice.cardId);
      let nextInteraction: SagaInteraction | undefined;
      const notes: string[] = [];
      let transformed = false;

      for (const action of notice.effects) {
        switch (action.kind) {
          case 'draw':
            zoneCommands.draw(action.count);
            notes.push(`Drew ${action.count}`);
            break;

          case 'draw_if_power4':
            if (hasPowerFourOrGreater(ownCards, cardMetaByName)) {
              zoneCommands.draw(action.count);
              notes.push(`Power 4+ controlled — drew ${action.count}`);
            } else {
              notes.push('No creature with power 4+ controlled');
            }
            break;

          case 'add_mana': {
            const mana: Partial<Record<ManaSymbol, number>> = { ...action.mana };
            if (action.perLore) {
              mana[action.perLore] = (mana[action.perLore] ?? 0) + notice.currentLore;
            }
            addManaToPool(mana);
            const summary = Object.entries(mana)
              .map(([sym, n]) => `{${sym}}×${n}`)
              .join(' ');
            if (summary) {
              notes.push(`Added ${summary}`);
            }
            break;
          }

          case 'lose_life':
            if (lifeCounter) {
              counterCommands.increment(lifeCounter.id, -action.amount);
            }
            if (action.eachPlayer) {
              onSay?.(`${notice.cardName}: Each opponent loses ${action.amount} life.`);
            }
            notes.push(`Lost ${action.amount} life`);
            break;

          case 'gain_life':
            if (lifeCounter) {
              counterCommands.increment(lifeCounter.id, action.amount);
            }
            notes.push(`Gained ${action.amount} life`);
            break;

          case 'mill': {
            const preGraveIds = graveyardCards.map((c) => c.id);
            const milled = millCards(action.count);
            notes.push(`Milled ${milled}`);
            if (action.followUp === 'return_historic_to_hand') {
              nextInteraction = {
                kind: 'pick_graveyard_card',
                mode: 'return_to_hand',
                filter: 'historic',
                excludeIds: preGraveIds,
                optional: true,
              };
            } else if (action.followUp === 'return_creature_to_hand') {
              nextInteraction = {
                kind: 'pick_graveyard_card',
                mode: 'return_to_hand',
                filter: 'creature',
                optional: true,
              };
            }
            break;
          }

          case 'exile_top_library': {
            const actual = Math.min(action.count, deckCount);
            if (actual > 0) {
              const indices: number[] = [];
              for (let i = actual - 1; i >= 0; i--) {
                indices.push(i);
              }
              zoneCommands.moveCards(ZoneName.DECK, indices, { zone: ZoneName.EXILE });
              notes.push(`Exiled top ${actual} from library`);
            }
            break;
          }

          case 'scry':
            openZoneView?.({ playerId, zoneName: ZoneName.DECK, numberCards: action.count });
            notes.push(`Scry ${action.count} opened`);
            break;

          case 'look_top_all':
            openZoneView?.({ playerId, zoneName: ZoneName.DECK, numberCards: action.count });
            onSay?.(`${notice.cardName}: Look at the top card of each player's library.`);
            notes.push('Viewing top card');
            break;

          case 'search_library': {
            const landSpec = onStartLandSearch
              ? specForSagaLandSearch(notice.cardName, action.subtype, action.toZone, Boolean(action.tapped))
              : null;
            if (landSpec && onStartLandSearch) {
              onStartLandSearch(landSpec);
            } else {
              openZoneView?.({ playerId, zoneName: ZoneName.DECK });
              onSay?.(
                `${notice.cardName}: Searching library for a ${action.subtype}`
                + `${action.tapped ? ' (enters tapped)' : ''}, then shuffling.`,
              );
            }
            notes.push(`Search for ${action.subtype}${action.tapped ? ' (tapped)' : ''}`);
            break;
          }

          case 'create_token':
            if (action.token.countMode === 'opponents_power4') {
              const detected = (opponentBattlefieldCards ?? []).some((c) => {
                const meta = cardMetaByName.get(c.name);
                return meta?.pt ? (effectivePT({ name: c.name, pt: meta.pt }, meta)?.power ?? 0) >= 4 : false;
              }) ? 1 : 0;
              nextInteraction = {
                kind: 'pick_number',
                mode: 'yojimbo_treasures',
                min: 0,
                max: 4,
                suggested: detected,
              };
            } else {
              const count = action.token.count ?? 1;
              spawnToken(action.token, count);
              notes.push(`Created ${count > 1 ? `${count}× ` : ''}${action.token.name}`);
            }
            break;

          case 'discard_to_draw':
            nextInteraction = {
              kind: 'pick_hand_card',
              mode: 'discard_to_draw',
              remaining: 1,
              optional: true,
            };
            break;

          case 'draw_then_discard':
            zoneCommands.draw(action.draw);
            notes.push(`Drew ${action.draw}`);
            nextInteraction = {
              kind: 'pick_hand_card',
              mode: 'discard_only',
              remaining: action.discard,
              optional: false,
            };
            break;

          case 'reanimate_from_graveyard':
            nextInteraction = {
              kind: 'pick_graveyard_card',
              mode: 'return_to_battlefield',
              filter: action.filter,
              optional: true,
            };
            break;

          case 'exile_from_graveyard':
            if (action.eachGraveyard) {
              onSay?.(`${notice.cardName}: Exile an instant or sorcery card from each graveyard.`);
            }
            nextInteraction = {
              kind: 'pick_graveyard_card',
              mode: 'exile',
              filter: action.filter,
              optional: true,
            };
            break;

          case 'shuffle_graveyard_cards':
            nextInteraction = {
              kind: 'pick_graveyard_multi',
              mode: 'shuffle_into_library',
            };
            break;

          case 'mending_finale': {
            const landIds: number[] = [];
            const otherIds: number[] = [];
            for (const c of graveyardCards) {
              const id = Number(c.id);
              if (!Number.isFinite(id)) {
                continue;
              }
              if (isLandCard(c.name, cardMetaByName.get(c.name))) {
                landIds.push(id);
              } else {
                otherIds.push(id);
              }
            }
            if (landIds.length > 0) {
              zoneCommands.moveCards(ZoneName.GRAVE, landIds, { zone: ZoneName.TABLE, index: 'end' });
            }
            if (otherIds.length > 0) {
              zoneCommands.moveCards(ZoneName.GRAVE, otherIds, { zone: ZoneName.DECK, index: 'end' });
            }
            zoneCommands.shuffleLibrary();
            notes.push(`Returned ${landIds.length} land(s), shuffled ${otherIds.length} card(s) into library`);
            break;
          }

          case 'add_pt_counters':
            nextInteraction = {
              kind: 'pick_battlefield_card',
              mode: 'add_pt_counters',
              filter: 'creature',
              maxTargets: 1,
              optional: false,
              amount: action.amount,
            };
            break;

          case 'annotate_self':
            if (Number.isFinite(numericId)) {
              cardCommands.setAnnotation(numericId, appendAnnotation(sourceCard?.annotation, action.note));
              notes.push(action.note);
            }
            break;

          case 'annotate_own_creatures':
            if (action.all) {
              let count = 0;
              for (const c of ownCards) {
                if (isCreatureCard(c, cardMetaByName.get(c.name))) {
                  const id = Number(c.id);
                  if (Number.isFinite(id)) {
                    cardCommands.setAnnotation(id, appendAnnotation(c.annotation, action.note));
                    count += 1;
                  }
                }
              }
              notes.push(`Annotated ${count} creature(s): ${action.note}`);
            } else {
              nextInteraction = {
                kind: 'pick_battlefield_card',
                mode: 'annotate',
                filter: 'creature',
                maxTargets: action.maxTargets ?? 1,
                optional: true,
                note: action.note,
              };
            }
            break;

          case 'copy_permanent':
            nextInteraction = {
              kind: 'pick_battlefield_card',
              mode: 'copy_permanent',
              filter: action.filter,
              maxTargets: 1,
              optional: true,
              hasteAndSacrifice: action.hasteAndSacrifice,
              sagaLoreUpTo: action.sagaLoreUpTo,
            };
            break;

          case 'destroy_own_nonlegendary_creatures': {
            const victimIds: number[] = [];
            for (const c of ownCards) {
              const meta = cardMetaByName.get(c.name);
              if (isCreatureCard(c, meta) && !isLegendaryCard(c.name, meta)) {
                const id = Number(c.id);
                if (Number.isFinite(id)) {
                  victimIds.push(id);
                }
              }
            }
            if (victimIds.length > 0) {
              zoneCommands.moveCards(ZoneName.TABLE, victimIds, { zone: ZoneName.GRAVE });
            }
            onSay?.(`${notice.cardName} II — Destroy all nonlegendary creatures.`);
            notes.push(`Destroyed ${victimIds.length} own nonlegendary creature(s)`);
            break;
          }

          case 'exile_own_permanent':
            if (action.eachPlayer) {
              onSay?.(`${notice.cardName} — Each player exiles up to one non-Saga, nonland permanent until this leaves.`);
            }
            nextInteraction = {
              kind: 'pick_battlefield_card',
              mode: 'exile_own',
              filter: action.filter,
              maxTargets: 1,
              optional: true,
            };
            break;

          case 'ring_tempts_you':
            ensureRingEmblem();
            nextInteraction = {
              kind: 'pick_battlefield_card',
              mode: 'ring_bearer',
              filter: 'creature',
              maxTargets: 1,
              optional: true,
              millByRingBearerPower: action.millByRingBearerPower,
            };
            break;

          case 'choose_card_name':
            nextInteraction = { kind: 'input_card_name' };
            break;

          case 'medomai_cast_draw': {
            const chosenName = parseChosenCardName(sourceCard?.annotation);
            nextInteraction = {
              kind: 'confirm_medomai_draw',
              chosenName,
              count: action.count,
            };
            break;
          }

          case 'mega_flare': {
            const damage = totalOtherPermanentManaValue(notice.cardId, ownCards, cardMetaByName);
            onSay?.(`Mega Flare (Summon: Bahamut IV) deals ${damage} damage to each opponent!`);
            notes.push(`Deals ${damage} damage to each opponent`);
            break;
          }

          case 'akroan_war_finale': {
            onSay?.('The Akroan War III — Each tapped creature deals damage to itself equal to its power.');
            const lethalCardIds = ownCards
              .filter((c) => {
                if (!c.tapped) {
                  return false;
                }
                const meta = cardMetaByName.get(c.name);
                if (!isCreatureCard(c, meta)) {
                  return false;
                }
                const pt = effectivePT(c, meta);
                return pt != null && pt.power > 0 && pt.power >= pt.toughness;
              })
              .map((c) => c.id);
            if (lethalCardIds.length > 0) {
              nextInteraction = { kind: 'confirm_akroan_deaths', lethalCardIds };
            } else {
              notes.push('Announced (no lethal own tapped creatures)');
            }
            break;
          }

          case 'target_and_announce':
            onSay?.(action.prompt);
            if (Number.isFinite(numericId)) {
              startArrow?.(numericId, notice.cardName);
            }
            notes.push('Announced & ready to target');
            break;

          case 'announce':
            onSay?.(action.chatText);
            notes.push('Announced to table');
            break;

          case 'transform':
            transformSaga(notice);
            transformed = true;
            break;
        }
      }

      if (!transformed) {
        updateNotice(notice.cardId, {
          resolved: !nextInteraction,
          interaction: nextInteraction,
          statusNote: notes.length > 0 ? notes.join(' • ') : notice.statusNote,
        });
      }
    },
    [
      ownCards,
      cardMetaByName,
      graveyardCards,
      deckCount,
      lifeCounter,
      opponentBattlefieldCards,
      playerId,
      zoneCommands,
      cardCommands,
      counterCommands,
      openZoneView,
      onStartLandSearch,
      startArrow,
      onSay,
      addManaToPool,
      millCards,
      spawnToken,
      ensureRingEmblem,
      transformSaga,
      updateNotice,
    ],
  );

  const pickHandCard = useCallback(
    (noticeCardId: string, handCardId: string) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'pick_hand_card') {
        return;
      }
      const numericId = Number(handCardId);
      if (Number.isFinite(numericId)) {
        zoneCommands.moveCards(ZoneName.HAND, [numericId], { zone: ZoneName.GRAVE });
      }
      if (interaction.mode === 'discard_to_draw') {
        zoneCommands.draw(1);
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: 'Discarded 1, drew 1',
        });
        return;
      }
      const nextRemaining = interaction.remaining - 1;
      if (nextRemaining > 0) {
        updateNotice(noticeCardId, {
          interaction: { ...interaction, remaining: nextRemaining },
        });
      } else {
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: notice.statusNote ? `${notice.statusNote} • Discarded` : 'Discarded',
        });
      }
    },
    [sagaNotices, zoneCommands, updateNotice],
  );

  const pickGraveyardCard = useCallback(
    (noticeCardId: string, graveCardId: string) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'pick_graveyard_card') {
        return;
      }
      const numericId = Number(graveCardId);
      if (Number.isFinite(numericId)) {
        if (interaction.mode === 'return_to_hand') {
          zoneCommands.moveCards(ZoneName.GRAVE, [numericId], { zone: ZoneName.HAND });
        } else if (interaction.mode === 'return_to_battlefield') {
          zoneCommands.moveCards(ZoneName.GRAVE, [numericId], { zone: ZoneName.TABLE, index: 'end' });
        } else if (interaction.mode === 'exile') {
          zoneCommands.moveCards(ZoneName.GRAVE, [numericId], { zone: ZoneName.EXILE });
        }
      }
      const card = graveyardCards.find((c) => c.id === graveCardId);
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: card ? `${card.name} moved` : 'Done',
      });
    },
    [sagaNotices, graveyardCards, zoneCommands, updateNotice],
  );

  const shuffleGraveyardSelection = useCallback(
    (noticeCardId: string, graveCardIds: readonly string[]) => {
      const ids = graveCardIds.map((id) => Number(id)).filter((id) => Number.isFinite(id));
      if (ids.length > 0) {
        zoneCommands.moveCards(ZoneName.GRAVE, ids, { zone: ZoneName.DECK, index: 'end' });
        zoneCommands.shuffleLibrary();
      }
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: ids.length > 0 ? `Shuffled ${ids.length} card(s) into library` : 'No cards shuffled',
      });
    },
    [zoneCommands, updateNotice],
  );

  const cloneBattlefieldCard = useCallback(
    (card: BattlefieldCardViewModel, hasteAndSacrifice: boolean, startingLore?: number) => {
      const meta = cardMetaByName.get(card.name);
      const extraNote = hasteAndSacrifice ? 'Haste — Sacrifice at next end step' : '';
      if (startingLore !== undefined) {
        pendingCopyLoreRef.current.push({ name: card.name, lore: startingLore });
      }
      cardCommands.clone({
        name: card.name,
        providerId: card.scryfallId,
        color: card.color ?? '',
        pt: card.pt ?? meta?.pt ?? '',
        annotation: extraNote ? appendAnnotation(card.annotation, extraNote) : (card.annotation ?? ''),
        y: card.slot.row,
      });
    },
    [cardMetaByName, cardCommands],
  );

  const pickBattlefieldCards = useCallback(
    (noticeCardId: string, selectedCardIds: readonly string[]) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'pick_battlefield_card') {
        return;
      }
      const picked = selectedCardIds
        .map((id) => ownCards.find((c) => c.id === id))
        .filter((c): c is BattlefieldCardViewModel => !!c);

      if (interaction.mode === 'copy_permanent') {
        const target = picked[0];
        if (!target) {
          updateNotice(noticeCardId, { resolved: true, interaction: undefined });
          return;
        }
        const meta = cardMetaByName.get(target.name);
        if (interaction.sagaLoreUpTo && isSagaTypeLine(target.name, meta)) {
          updateNotice(noticeCardId, {
            interaction: {
              kind: 'pick_copy_lore',
              sourceCardId: target.id,
              sourceCardName: target.name,
              maxLore: interaction.sagaLoreUpTo,
              hasteAndSacrifice: !!interaction.hasteAndSacrifice,
            },
          });
          return;
        }
        cloneBattlefieldCard(target, !!interaction.hasteAndSacrifice);
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: `Copied ${target.name}`,
        });
        return;
      }

      if (interaction.mode === 'add_pt_counters') {
        const target = picked[0];
        const amount = interaction.amount ?? 1;
        if (target) {
          const numericId = Number(target.id);
          if (Number.isFinite(numericId)) {
            const nextPt = applyPlusOneCountersPT(target, cardMetaByName.get(target.name), amount);
            cardCommands.setPT([{ cardId: numericId, pt: nextPt }]);
            const cur = target.counters?.find((c) => c.id === PLUS_ONE_COUNTER_ID)?.value ?? 0;
            counterCommands.setCardCounters([
              { cardId: numericId, counterId: PLUS_ONE_COUNTER_ID, value: cur + amount },
            ]);
          }
        }
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: target ? `+${amount}/+${amount} on ${target.name}` : 'Done',
        });
        return;
      }

      if (interaction.mode === 'annotate') {
        const note = interaction.note ?? '';
        for (const target of picked) {
          const numericId = Number(target.id);
          if (Number.isFinite(numericId) && note) {
            cardCommands.setAnnotation(numericId, appendAnnotation(target.annotation, note));
          }
        }
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: picked.length > 0 ? `${note} on ${picked.map((c) => c.name).join(', ')}` : 'Skipped',
        });
        return;
      }

      if (interaction.mode === 'exile_own') {
        const ids = picked.map((c) => Number(c.id)).filter((id) => Number.isFinite(id));
        if (ids.length > 0) {
          zoneCommands.moveCards(ZoneName.TABLE, ids, { zone: ZoneName.EXILE });
        }
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: picked.length > 0 ? `Exiled ${picked.map((c) => c.name).join(', ')}` : 'Exiled none',
        });
        return;
      }

      if (interaction.mode === 'ring_bearer') {
        const bearer = picked[0];
        let note = 'Ring tempts you';
        if (bearer) {
          const numericId = Number(bearer.id);
          if (Number.isFinite(numericId)) {
            cardCommands.setAnnotation(numericId, appendAnnotation(bearer.annotation, 'Ring-bearer'));
          }
          note = `Ring-bearer: ${bearer.name}`;
          if (interaction.millByRingBearerPower) {
            const power = effectivePower(bearer, cardMetaByName.get(bearer.name));
            const milled = millCards(power);
            onSay?.(`One Ring to Rule Them All I — Ring-bearer power ${power}: each opponent mills ${power} card(s).`);
            note = `Ring-bearer: ${bearer.name} (power ${power}) • Milled ${milled}`;
          }
        } else if (interaction.millByRingBearerPower) {
          onSay?.('One Ring to Rule Them All I — No Ring-bearer (mill 0).');
          note = 'No Ring-bearer (mill 0)';
        }
        updateNotice(noticeCardId, {
          resolved: true,
          interaction: undefined,
          statusNote: note,
        });
      }
    },
    [
      sagaNotices,
      ownCards,
      cardMetaByName,
      cardCommands,
      counterCommands,
      zoneCommands,
      cloneBattlefieldCard,
      millCards,
      onSay,
      updateNotice,
    ],
  );

  const pickCopyLore = useCallback(
    (noticeCardId: string, loreCount: number) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'pick_copy_lore') {
        return;
      }
      const target = ownCards.find((c) => c.id === interaction.sourceCardId);
      if (target) {
        cloneBattlefieldCard(target, interaction.hasteAndSacrifice, loreCount);
      }
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: `Copied ${interaction.sourceCardName} (${loreCount} lore)`,
      });
    },
    [sagaNotices, ownCards, cloneBattlefieldCard, updateNotice],
  );

  const pickNumberValue = useCallback(
    (noticeCardId: string, value: number) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'pick_number') {
        return;
      }
      if (interaction.mode === 'yojimbo_treasures' && value > 0) {
        spawnToken(
          {
            name: 'Treasure',
            pt: '',
            color: '',
            annotation: 'Artifact — {T}, Sacrifice: Add one mana of any color.',
          },
          value,
        );
      }
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: `Created ${value} Treasure token(s)`,
      });
    },
    [sagaNotices, spawnToken, updateNotice],
  );

  const submitCardName = useCallback(
    (noticeCardId: string, chosenName: string) => {
      const trimmed = chosenName.trim();
      const numericId = Number(noticeCardId);
      const source = ownCards.find((c) => c.id === noticeCardId);
      if (trimmed && Number.isFinite(numericId)) {
        cardCommands.setAnnotation(numericId, appendAnnotation(source?.annotation, `Chosen: ${trimmed}`));
        onSay?.(`Medomai's Prophecy II — Chose card name: ${trimmed}`);
      }
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: trimmed ? `Chosen: ${trimmed}` : 'Skipped',
      });
    },
    [ownCards, cardCommands, onSay, updateNotice],
  );

  const confirmMedomaiDraw = useCallback(
    (noticeCardId: string) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'confirm_medomai_draw') {
        return;
      }
      zoneCommands.draw(interaction.count);
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: `Drew ${interaction.count}`,
      });
    },
    [sagaNotices, zoneCommands, updateNotice],
  );

  const confirmAkroanDeaths = useCallback(
    (noticeCardId: string) => {
      const notice = sagaNotices.find((n) => n.cardId === noticeCardId);
      const interaction = notice?.interaction;
      if (!notice || interaction?.kind !== 'confirm_akroan_deaths') {
        return;
      }
      const ids = interaction.lethalCardIds.map((id) => Number(id)).filter((id) => Number.isFinite(id));
      if (ids.length > 0) {
        zoneCommands.moveCards(ZoneName.TABLE, ids, { zone: ZoneName.GRAVE });
      }
      updateNotice(noticeCardId, {
        resolved: true,
        interaction: undefined,
        statusNote: `Destroyed ${ids.length} tapped creature(s)`,
      });
    },
    [sagaNotices, zoneCommands, updateNotice],
  );

  const skipInteraction = useCallback(
    (noticeCardId: string) => {
      updateNotice(noticeCardId, { resolved: true, interaction: undefined });
    },
    [updateNotice],
  );

  const chooseReadAheadChapter = useCallback(
    (cardId: string, chapter: number) => {
      const numericId = Number(cardId);
      if (Number.isFinite(numericId)) {
        readAheadAppliedRef.current.add(cardId);
        counterCommands.setCardCounters([{ cardId: numericId, counterId: LORE_COUNTER_ID, value: chapter }]);
      }
      setReadAheadQueue((prev) => prev.filter((p) => p.cardId !== cardId));
    },
    [counterCommands],
  );

  const dismissReadAhead = useCallback((cardId: string) => {
    setReadAheadQueue((prev) => prev.filter((p) => p.cardId !== cardId));
  }, []);

  const dismissSagaNotice = useCallback((cardId: string) => {
    setSagaNotices((prev) => prev.filter((n) => n.cardId !== cardId));
  }, []);

  const sacrificeSaga = useCallback(
    (cardId: string) => {
      const numericId = Number(cardId);
      if (Number.isFinite(numericId)) {
        zoneCommands.moveCards(ZoneName.TABLE, [numericId], { zone: ZoneName.GRAVE });
      }
      setSagaNotices((prev) => prev.filter((n) => n.cardId !== cardId));
    },
    [zoneCommands],
  );

  return {
    activeReadAhead: readAheadQueue[0] ?? null,
    sagaNotices,
    chooseReadAheadChapter,
    dismissReadAhead,
    dismissSagaNotice,
    sacrificeSaga,
    transformSaga,
    resolveSagaChapter,
    pickHandCard,
    pickGraveyardCard,
    shuffleGraveyardSelection,
    pickBattlefieldCards,
    pickCopyLore,
    pickNumberValue,
    submitCardName,
    confirmMedomaiDraw,
    confirmAkroanDeaths,
    skipInteraction,
    /** Expose live hand / graveyard / own battlefield for SagaBanner inline pickers. */
    sagaHandCards: handCards,
    sagaGraveyardCards: graveyardCards,
    sagaOwnBattlefieldCards: ownCards,
  };
}
