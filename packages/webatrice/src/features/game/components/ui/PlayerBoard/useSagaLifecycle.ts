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
import type {
  BattlefieldCardViewModel,
  PlayerCardCommands,
  PlayerCounterCommands,
  PlayerZoneCommands,
} from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface SagaReadAheadPrompt {
  cardId: string;
  cardName: string;
  finalChapter: number;
  chapters: readonly SagaChapterEntry[];
}

export interface SagaChapterNotice {
  cardId: string;
  cardName: string;
  currentLore: number;
  finalChapter: number;
  triggeredChapters: readonly SagaChapterEntry[];
  isFinalChapter: boolean;
  transformTarget?: SagaTransformTarget;
  watchers: readonly string[];
}

export interface UseSagaLifecycleArgs {
  isSelf: boolean;
  hydrated: boolean;
  isActive: boolean;
  activePhase: number | undefined;
  playerId: number;
  battlefieldCards: readonly BattlefieldCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  counterCommands: PlayerCounterCommands;
  zoneCommands: PlayerZoneCommands;
  cardCommands: PlayerCardCommands;
}

export function useSagaLifecycle({
  isSelf,
  hydrated,
  isActive,
  activePhase,
  playerId,
  battlefieldCards,
  cardMetaByName,
  counterCommands,
  zoneCommands,
  cardCommands,
}: UseSagaLifecycleArgs) {
  const annotateTokens = usePreference('annotateTokens');
  const [readAheadQueue, setReadAheadQueue] = useState<SagaReadAheadPrompt[]>([]);
  const [sagaNotices, setSagaNotices] = useState<SagaChapterNotice[]>([]);

  const initializedRef = useRef(false);
  const seenCardIdsRef = useRef<Set<string>>(new Set());
  const prevLoreByIdRef = useRef<Map<string, number>>(new Map());
  const readAheadAppliedRef = useRef<Set<string>>(new Set());
  const prevPhaseRef = useRef<number | undefined>(undefined);
  const prevActiveRef = useRef<boolean>(false);

  // Track ETB, lore counter increases, and Precombat Main Phase Saga advancement.
  useEffect(() => {
    if (!isSelf || !hydrated) {
      return;
    }

    const ownCards = battlefieldCards.filter(
      (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
    );
    const liveIds = new Set(ownCards.map((c) => c.id));

    // On first hydrated render, seed existing cards & phase so reconnecting/loading mid-game
    // does not fire spurious ETB or chapter triggers.
    if (!initializedRef.current) {
      initializedRef.current = true;
      for (const c of ownCards) {
        seenCardIdsRef.current.add(c.id);
        prevLoreByIdRef.current.set(c.id, loreCounterValue(c));
      }
      prevPhaseRef.current = activePhase;
      prevActiveRef.current = isActive;
      return;
    }

    // Clean up notices / prompts for cards that left the battlefield or stopped being Sagas.
    setReadAheadQueue((prev) => {
      const next = prev.filter((p) => liveIds.has(p.cardId));
      return next.length === prev.length ? prev : next;
    });
    setSagaNotices((prev) => {
      const next = prev.filter((n) => {
        const live = ownCards.find((c) => c.id === n.cardId);
        return !!live && !!resolveSagaInfo(live, cardMetaByName.get(live.name), ownCards);
      });
      return next.length === prev.length ? prev : next;
    });

    // Prune tracking maps for cards that left the battlefield so re-played copies (new id or same id) work cleanly.
    for (const id of Array.from(seenCardIdsRef.current)) {
      if (!liveIds.has(id)) {
        seenCardIdsRef.current.delete(id);
        prevLoreByIdRef.current.delete(id);
        readAheadAppliedRef.current.delete(id);
      }
    }

    const counterUpdates: { cardId: number; counterId: number; value: number }[] = [];
    const newReadAhead: SagaReadAheadPrompt[] = [];
    const newNotices: SagaChapterNotice[] = [];
    const justEnteredIds = new Set<string>();

    // 1. Detect newly entered Sagas (ETB).
    for (const c of ownCards) {
      if (seenCardIdsRef.current.has(c.id)) {
        continue;
      }
      const meta = cardMetaByName.get(c.name);
      // Wait for metadata if the card just arrived and metadata isn't cached yet.
      if (!meta && !c.faceDown) {
        continue;
      }
      seenCardIdsRef.current.add(c.id);
      const lore = loreCounterValue(c);
      prevLoreByIdRef.current.set(c.id, lore);

      const info = resolveSagaInfo(c, meta, ownCards);
      if (!info || lore > 0) {
        continue;
      }
      justEnteredIds.add(c.id);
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

    // 2. Detect lore counter increases on Sagas (from ETB echo, Precombat Main, Proliferate, Read Ahead, or manual +1).
    for (const c of ownCards) {
      if (!seenCardIdsRef.current.has(c.id)) {
        continue;
      }
      const lore = loreCounterValue(c);
      const prevLore = prevLoreByIdRef.current.get(c.id) ?? 0;
      prevLoreByIdRef.current.set(c.id, lore);

      if (lore <= prevLore || lore <= 0) {
        continue;
      }
      const info = resolveSagaInfo(c, cardMetaByName.get(c.name), ownCards);
      if (!info) {
        continue;
      }
      const fromReadAhead = readAheadAppliedRef.current.delete(c.id);
      const triggered = fromReadAhead
        ? info.chapters.filter((ch) => ch.chapter === lore)
        : info.chapters.filter((ch) => ch.chapter > prevLore && ch.chapter <= lore);
      const isFinalChapter = lore >= info.finalChapter;
      newNotices.push({
        cardId: c.id,
        cardName: c.name,
        currentLore: lore,
        finalChapter: info.finalChapter,
        triggeredChapters: triggered,
        isFinalChapter,
        transformTarget: info.transformTarget,
        watchers: isFinalChapter ? sagaFinalChapterWatchers(ownCards) : [],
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
      for (const c of ownCards) {
        if (justEnteredIds.has(c.id)) {
          continue;
        }
        const info = resolveSagaInfo(c, cardMetaByName.get(c.name), ownCards);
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

  const transformSaga = useCallback(
    (notice: SagaChapterNotice) => {
      const numericId = Number(notice.cardId);
      const target = notice.transformTarget;
      if (Number.isFinite(numericId) && target) {
        cardCommands.createToken({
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

  return {
    activeReadAhead: readAheadQueue[0] ?? null,
    sagaNotices,
    chooseReadAheadChapter,
    dismissReadAhead,
    dismissSagaNotice,
    sacrificeSaga,
    transformSaga,
  };
}
