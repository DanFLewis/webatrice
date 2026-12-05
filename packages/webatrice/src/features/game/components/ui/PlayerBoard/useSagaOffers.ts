import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { games } from '@cockatrice/datatrice';
import { useAppSelector } from '@app/store';
import { usePreference } from '@app/hooks';

import { LORE_COUNTER_ID, loreCounterValue, resolveSagaInfo, type SagaChapterEntry, type SagaTransformTarget } from '../SeatCard/sagaRules';
import type { BattlefieldCardViewModel, PlayerCardCommands, PlayerCounterCommands } from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';

export interface SagaReadAheadPrompt {
  cardId: string;
  cardName: string;
  chapters: readonly SagaChapterEntry[];
}

export interface SagaTransformOffer {
  cardId: string;
  cardName: string;
  target: SagaTransformTarget;
}

interface Args {
  isSelf: boolean;
  hydrated: boolean;
  automateCardEffects: boolean;
  gameId: number | undefined;
  playerId: number;
  battlefieldCards: readonly BattlefieldCardViewModel[];
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  counterCommands: PlayerCounterCommands;
  cardCommands: PlayerCardCommands;
}

/**
 * The two Saga steps the server leaves to the player (SAGA-S2): picking the starting chapter of a Read ahead
 * Saga, and transforming a double-faced Saga once the server says it is finished. Chapters themselves, lore
 * counters and the sacrifice notice come from the server. Nothing is offered when automation is off.
 */
export function useSagaOffers({
  isSelf, hydrated, automateCardEffects, gameId, playerId, battlefieldCards, cardMetaByName, counterCommands, cardCommands,
}: Args) {
  const annotateTokens = usePreference('annotateTokens');
  const sacrifices = useAppSelector((state) =>
    gameId != null ? games.Selectors.getSagaSacrifices(state, gameId) : [],
  );
  const seenRef = useRef<Set<string> | null>(null);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<SagaReadAheadPrompt[]>([]);

  const own = useMemo(
    () => battlefieldCards.filter((c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId),
    [battlefieldCards, playerId],
  );

  useEffect(() => {
    if (!isSelf || !hydrated || !automateCardEffects) {
      return;
    }
    const live = new Set(own.map((c) => c.id));
    if (seenRef.current == null) {
      seenRef.current = new Set(live);
      return;
    }
    const seen = seenRef.current;
    const fresh: SagaReadAheadPrompt[] = [];
    for (const c of own) {
      if (seen.has(c.id)) {
        continue;
      }
      const meta = cardMetaByName.get(c.name);
      if (!meta && !c.faceDown) {
        continue;
      }
      seen.add(c.id);
      const info = resolveSagaInfo(c, meta);
      if (info?.hasReadAhead && loreCounterValue(c) === 0) {
        fresh.push({ cardId: c.id, cardName: c.name, chapters: info.chapters });
      }
    }
    for (const id of Array.from(seen)) {
      if (!live.has(id)) {
        seen.delete(id);
      }
    }
    setPending((prev) => {
      const kept = prev.filter((p) => live.has(p.cardId));
      const known = new Set(kept.map((p) => p.cardId));
      const next = [...kept, ...fresh.filter((p) => !known.has(p.cardId))];
      return next.length === prev.length && next.every((p, i) => p === prev[i]) ? prev : next;
    });
  }, [isSelf, hydrated, automateCardEffects, own, cardMetaByName]);

  const chooseChapter = useCallback((cardId: string, chapter: number) => {
    const numericId = Number(cardId);
    if (Number.isFinite(numericId)) {
      counterCommands.setCardCounters([{ cardId: numericId, counterId: LORE_COUNTER_ID, value: chapter }]);
    }
    setPending((prev) => prev.filter((p) => p.cardId !== cardId));
  }, [counterCommands]);

  const dismissReadAhead = useCallback((cardId: string) => {
    setPending((prev) => prev.filter((p) => p.cardId !== cardId));
  }, []);

  const transforms = useMemo<SagaTransformOffer[]>(() => {
    if (!isSelf || !automateCardEffects) {
      return [];
    }
    const out: SagaTransformOffer[] = [];
    for (const offer of sacrifices) {
      const id = String(offer.cardId);
      const card = own.find((c) => c.id === id);
      const target = card ? resolveSagaInfo(card, cardMetaByName.get(card.name))?.transformTarget : undefined;
      if (card && target && !dismissed.has(id)) {
        out.push({ cardId: id, cardName: card.name, target });
      }
    }
    return out;
  }, [isSelf, automateCardEffects, sacrifices, own, cardMetaByName, dismissed]);

  const transform = useCallback((offer: SagaTransformOffer) => {
    const numericId = Number(offer.cardId);
    if (Number.isFinite(numericId)) {
      void cardCommands.createToken({
        name: offer.target.name,
        color: offer.target.color,
        pt: offer.target.pt,
        annotation: annotateTokens ? (offer.target.text ?? '') : '',
        destroyOnZoneChange: false,
        faceDown: false,
        targetCardId: numericId,
        targetMode: 'transform_into',
      });
    }
    setDismissed((prev) => new Set(prev).add(offer.cardId));
  }, [cardCommands, annotateTokens]);

  return {
    readAhead: pending[0] ?? null,
    transforms,
    chooseChapter,
    dismissReadAhead,
    transform,
  };
}
