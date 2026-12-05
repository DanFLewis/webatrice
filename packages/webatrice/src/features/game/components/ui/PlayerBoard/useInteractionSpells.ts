import { useCallback, useEffect, useRef, useState } from 'react';
import { Phase } from '@cockatrice/datatrice';
import { ZoneName } from '@cockatrice/sockatrice';
import { usePreference } from '@app/hooks';

import {
  HEROIC_EOT_TAG,
  addTagToAnnotation,
  interactionSpellKindForCard,
  removeTagFromAnnotation,
  type InteractionSpellKind,
} from '../SeatCard/interactionSpells';
import type {
  BattlefieldCardViewModel,
  PlayerCardCommands,
  PlayerCardViewModel,
  PlayerZoneCommands,
} from './playerBoard.types';

export interface InteractionSpellPrompt {
  stackCardId: string;
  cardName: string;
  kind: InteractionSpellKind;
}

export interface UseInteractionSpellsArgs {
  isSelf: boolean;
  hydrated: boolean;
  isActive: boolean;
  activePhase: number | undefined;
  playerId: number;
  battlefieldCards: readonly BattlefieldCardViewModel[];
  stackCards?: readonly PlayerCardViewModel[];
  zoneCommands: PlayerZoneCommands;
  cardCommands: PlayerCardCommands;
  startStackArrow?: (sourceCardId: number, sourceCardName: string) => void;
  onSay?: (message: string) => void;
}

const EMPTY_LIST: readonly PlayerCardViewModel[] = [];

export function useInteractionSpells({
  isSelf,
  hydrated,
  isActive,
  activePhase,
  playerId,
  battlefieldCards,
  stackCards = EMPTY_LIST,
  zoneCommands,
  cardCommands,
  startStackArrow,
  onSay,
}: UseInteractionSpellsArgs) {
  const annotateTokens = usePreference('annotateTokens');
  const [promptQueue, setPromptQueue] = useState<InteractionSpellPrompt[]>([]);

  const initializedRef = useRef(false);
  const seenStackIdsRef = useRef<Set<string>>(new Set());
  const prevPhaseRef = useRef<number | undefined>(undefined);
  const prevActiveRef = useRef(false);

  const ownCards = battlefieldCards.filter(
    (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
  );

  // Detect Heroic Intervention / An Offer You Can't Refuse / Swan Song arriving on stack,
  // and clear Heroic Intervention EOT tags on turn change.
  useEffect(() => {
    if (!isSelf || !hydrated) {
      return;
    }

    const liveStackIds = new Set(stackCards.map((c) => c.id));
    if (!initializedRef.current) {
      initializedRef.current = true;
      for (const sc of stackCards) {
        seenStackIdsRef.current.add(sc.id);
      }
      prevPhaseRef.current = activePhase;
      prevActiveRef.current = isActive;
      return;
    }

    const turnChanged = isActive !== prevActiveRef.current
      || (activePhase === Phase.Untap && prevPhaseRef.current !== Phase.Untap);
    prevPhaseRef.current = activePhase;
    prevActiveRef.current = isActive;

    if (turnChanged) {
      const currentOwn = battlefieldCards.filter(
        (c) => c.ownerPlayerId == null || c.ownerPlayerId === playerId,
      );
      for (const c of currentOwn) {
        const cleaned = removeTagFromAnnotation(c.annotation, HEROIC_EOT_TAG);
        const numericId = Number(c.id);
        if (cleaned !== null && Number.isFinite(numericId)) {
          cardCommands.setAnnotation(numericId, cleaned);
        }
      }
    }

    for (const id of Array.from(seenStackIdsRef.current)) {
      if (!liveStackIds.has(id)) {
        seenStackIdsRef.current.delete(id);
      }
    }

    const additions: InteractionSpellPrompt[] = [];
    for (const sc of stackCards) {
      if (seenStackIdsRef.current.has(sc.id)) {
        continue;
      }
      seenStackIdsRef.current.add(sc.id);
      const kind = interactionSpellKindForCard(sc.name);
      if (kind) {
        additions.push({ stackCardId: sc.id, cardName: sc.name, kind });
      }
    }

    if (additions.length > 0) {
      setPromptQueue((prev) => [...prev, ...additions]);
    }
  }, [isSelf, hydrated, isActive, activePhase, playerId, battlefieldCards, stackCards, cardCommands]);

  const closeActivePrompt = useCallback(() => {
    setPromptQueue((prev) => prev.slice(1));
  }, []);

  const activateInteractionSpell = useCallback((stackCard: PlayerCardViewModel) => {
    const kind = interactionSpellKindForCard(stackCard.name);
    if (kind) {
      setPromptQueue((prev) => {
        if (prev.some((p) => p.stackCardId === stackCard.id)) {
          return prev;
        }
        return [...prev, { stackCardId: stackCard.id, cardName: stackCard.name, kind }];
      });
    }
  }, []);

  const moveStackToGrave = useCallback(
    (cardIds: readonly string[]) => {
      const nums = cardIds
        .filter((id) => stackCards.some((sc) => sc.id === id))
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id));
      if (nums.length > 0) {
        zoneCommands.moveCards(ZoneName.STACK, nums, { zone: ZoneName.GRAVE });
      }
    },
    [stackCards, zoneCommands],
  );

  const resolveHeroicIntervention = useCallback(
    (stackCardId: string) => {
      for (const c of ownCards) {
        const numericId = Number(c.id);
        if (Number.isFinite(numericId)) {
          cardCommands.setAnnotation(numericId, addTagToAnnotation(c.annotation, HEROIC_EOT_TAG));
        }
      }
      moveStackToGrave([stackCardId]);
      onSay?.('Heroic Intervention: Permanents I control gain hexproof and indestructible until end of turn.');
      closeActivePrompt();
    },
    [ownCards, cardCommands, moveStackToGrave, onSay, closeActivePrompt],
  );

  const targetOpponentCounterspell = useCallback(
    (prompt: InteractionSpellPrompt) => {
      const numericId = Number(prompt.stackCardId);
      if (Number.isFinite(numericId)) {
        startStackArrow?.(numericId, prompt.cardName);
      }
      if (prompt.kind === 'an_offer_you_cant_refuse') {
        onSay?.('An Offer You Can\'t Refuse: Counter target noncreature spell — its controller creates 2 Treasure tokens.');
      } else if (prompt.kind === 'swan_song') {
        onSay?.(
          'Swan Song: Counter target enchantment, instant, or sorcery spell — '
          + 'its controller creates a 2/2 blue Bird token with flying.',
        );
      }
    },
    [startStackArrow, onSay],
  );

  const resolveOpponentCounterspell = useCallback(
    (prompt: InteractionSpellPrompt) => {
      if (prompt.kind === 'an_offer_you_cant_refuse') {
        onSay?.('An Offer You Can\'t Refuse resolved (controller creates 2 Treasure tokens).');
      } else if (prompt.kind === 'swan_song') {
        onSay?.('Swan Song resolved (controller creates a 2/2 blue Bird token with flying).');
      }
      moveStackToGrave([prompt.stackCardId]);
      closeActivePrompt();
    },
    [moveStackToGrave, onSay, closeActivePrompt],
  );

  const counterOwnSpell = useCallback(
    (prompt: InteractionSpellPrompt, targetStackCardId: string) => {
      moveStackToGrave([prompt.stackCardId, targetStackCardId]);
      if (prompt.kind === 'an_offer_you_cant_refuse') {
        for (let i = 0; i < 2; i++) {
          void cardCommands.createToken({
            name: 'Treasure',
            color: '',
            pt: '',
            annotation: annotateTokens ? 'Artifact — {T}, Sacrifice: Add one mana of any color.' : '',
            destroyOnZoneChange: true,
            faceDown: false,
          });
        }
        onSay?.('An Offer You Can\'t Refuse: Countered my own spell and created 2 Treasure tokens.');
      } else if (prompt.kind === 'swan_song') {
        void cardCommands.createToken({
          name: 'Bird',
          color: 'u',
          pt: '2/2',
          annotation: annotateTokens ? 'Flying' : '',
          destroyOnZoneChange: true,
          faceDown: false,
        });
        onSay?.('Swan Song: Countered my own spell and created a 2/2 blue Bird token with flying.');
      }
      closeActivePrompt();
    },
    [moveStackToGrave, cardCommands, annotateTokens, onSay, closeActivePrompt],
  );

  return {
    activePrompt: promptQueue[0] ?? null,
    ownStackCards: stackCards,
    activateInteractionSpell,
    resolveHeroicIntervention,
    targetOpponentCounterspell,
    resolveOpponentCounterspell,
    counterOwnSpell,
    dismissPrompt: closeActivePrompt,
  };
}
