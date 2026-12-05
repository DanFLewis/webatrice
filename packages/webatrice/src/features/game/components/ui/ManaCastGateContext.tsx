import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'react-redux';

import { games } from '@cockatrice/datatrice';
import { ZoneName, isBuiltinZone } from '@cockatrice/sockatrice';
import type { MoveCardParams } from '@cockatrice/sockatrice/generated';
import { lookupCard } from '@app/services';
import { useAppSelector, type RootState } from '@app/store';

import { useIncrementCounterFor } from './GameBoardCell/usePlayerCounterCommands';

import CastManaDialog from './PlayerBoard/CastManaDialog';
import {
  EMPTY_MANA_POOL,
  MANA_POOL_KEYS,
  extractCastableCosts,
  planManaPayment,
  type CastableFaceCost,
  type ManaPool,
  type ManaPoolKey,
} from './PlayerBoard/manaPayment';
import { seatCardMetaFromLookup, type SeatCardMeta } from './PlayerBoard/useSeatCardMetadata';

const MANA_KEY_BY_WIRE: Readonly<Record<string, ManaPoolKey>> = {
  w: 'W',
  u: 'U',
  b: 'B',
  r: 'R',
  g: 'G',
  x: 'C',
};

const COMMANDER_TAX_PREFIX = 'Tax: ';

interface PlayerCounterSnapshot {
  pool: ManaPool;
  manaCounterIds: Partial<Record<ManaPoolKey, number>>;
  lifeCounter?: { id: number; value: number };
  commanderTaxByCardLower: Map<string, number>;
}

function readCounterSnapshot(
  countersMap: Record<number, { id: number; name: string; count: number }> | undefined,
): PlayerCounterSnapshot {
  const pool: ManaPool = { ...EMPTY_MANA_POOL };
  const manaCounterIds: Partial<Record<ManaPoolKey, number>> = {};
  const commanderTaxByCardLower = new Map<string, number>();
  let lifeCounter: { id: number; value: number } | undefined;

  for (const c of Object.values(countersMap ?? {})) {
    const trimmed = c.name.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'life') {
      lifeCounter = { id: c.id, value: c.count };
      continue;
    }
    const manaKey = MANA_KEY_BY_WIRE[lower];
    if (manaKey) {
      pool[manaKey] = Math.max(0, c.count);
      manaCounterIds[manaKey] = c.id;
      continue;
    }
    if (trimmed.startsWith(COMMANDER_TAX_PREFIX)) {
      const target = trimmed.slice(COMMANDER_TAX_PREFIX.length).trim().toLowerCase();
      if (target) {
        commanderTaxByCardLower.set(target, Math.max(0, c.count));
      }
    }
  }

  return { pool, manaCounterIds, lifeCounter, commanderTaxByCardLower };
}

export interface GateCardPlayArgs {
  startPlayerId: number;
  startZone: string;
  cardId: number;
  cardName: string;
  faceDown?: boolean;
}

export interface ManaCastGate {
  /** Intercept a MoveCardParams if it represents a local player cast in an automated game. */
  gateMove(params: MoveCardParams, commit: () => void): void;
  /** Direct entry point for non-useMoveCard cast paths (e.g. playAndCreateArrow). */
  gateCardPlay(args: GateCardPlayArgs, commit: () => void): void;
  /** Feed hydrated card metadata from local PlayerSeat so common casts resolve synchronously. */
  registerCardMeta(metaByName: ReadonlyMap<string, SeatCardMeta>): void;
}

interface PendingCast {
  playerId: number;
  startZone: string;
  cardId: number;
  cardName: string;
  faces: readonly CastableFaceCost[];
  commanderTax: number;
  commit: () => void;
}

export interface ManaCastGateController {
  gameId: number | undefined;
  gate: ManaCastGate;
  pending: PendingCast | null;
  confirmPayment: (spend: ManaPool, life: number) => void;
  castFree: () => void;
  cancel: () => void;
}

const ManaCastGateContext = createContext<ManaCastGate | null>(null);

export function useManaCastGate(): ManaCastGate | null {
  return useContext(ManaCastGateContext);
}

function isCastSourceZone(zoneName: string): boolean {
  return zoneName === ZoneName.HAND || !isBuiltinZone(zoneName);
}

function isCastTargetZone(zoneName: string): boolean {
  return zoneName === ZoneName.STACK || zoneName === ZoneName.TABLE;
}

export function useManaCastGateController({
  gameId,
  readOnly = false,
}: {
  gameId: number | undefined;
  readOnly?: boolean;
}): ManaCastGateController {
  const incrementCounter = useIncrementCounterFor(gameId);
  const store = useStore<RootState>();
  const [pending, setPending] = useState<PendingCast | null>(null);
  const metaCacheRef = useRef<Map<string, SeatCardMeta>>(new Map());
  const inFlightRef = useRef<Set<number>>(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reset pending prompt if switching games or entering read-only mode.
  useEffect(() => {
    setPending(null);
  }, [gameId, readOnly]);

  const deductResources = useCallback(
    (playerId: number, spend: ManaPool, life: number) => {
      if (gameId == null || !incrementCounter) {
        return;
      }
      const countersMap = games.Selectors.getPlayer(store.getState(), gameId, playerId)?.counters;
      const snapshot = readCounterSnapshot(countersMap);

      for (const key of MANA_POOL_KEYS) {
        const amount = spend[key];
        const counterId = snapshot.manaCounterIds[key];
        if (amount > 0 && counterId != null) {
          incrementCounter(playerId, counterId, -amount);
        }
      }

      if (life > 0 && snapshot.lifeCounter) {
        incrementCounter(playerId, snapshot.lifeCounter.id, -life);
      }
    },
    [gameId, store, incrementCounter],
  );

  const evaluateWithMeta = useCallback(
    (args: GateCardPlayArgs, meta: SeatCardMeta | undefined, commit: () => void) => {
      if (gameId == null) {
        commit();
        return;
      }
      const faces = extractCastableCosts(args.cardName, meta);
      if (faces.length === 0) {
        commit();
        return;
      }
      // Single-face land or zero-cost card passes right through.
      if (faces.length === 1 && faces[0].isLand) {
        commit();
        return;
      }

      const countersMap = games.Selectors.getPlayer(store.getState(), gameId, args.startPlayerId)?.counters;
      const snapshot = readCounterSnapshot(countersMap);
      // If the player has no mana counters at all (e.g. non-MTG server), don't gate.
      if (Object.keys(snapshot.manaCounterIds).length === 0) {
        commit();
        return;
      }

      const commanderTax = !isBuiltinZone(args.startZone)
        ? (snapshot.commanderTaxByCardLower.get(args.cardName.trim().toLowerCase()) ?? 0)
        : 0;

      if (faces.length === 1) {
        const plan = planManaPayment(faces[0].manaCost, snapshot.pool, {
          commanderTax,
          life: snapshot.lifeCounter?.value,
        });
        if (plan.status === 'free') {
          commit();
          return;
        }
        if (plan.status === 'auto') {
          deductResources(args.startPlayerId, plan.spend, plan.life);
          commit();
          return;
        }
      }

      // Ambiguous choice, insufficient mana, or multi-face split/adventure/MDFC: open CastManaDialog.
      setPending({
        playerId: args.startPlayerId,
        startZone: args.startZone,
        cardId: args.cardId,
        cardName: args.cardName,
        faces,
        commanderTax,
        commit,
      });
    },
    [gameId, store, deductResources],
  );

  const gateCardPlay = useCallback(
    (args: GateCardPlayArgs, commit: () => void) => {
      if (gameId == null || readOnly || args.faceDown) {
        commit();
        return;
      }
      const state = store.getState();
      const game = games.Selectors.getGame(state, gameId);
      const localPlayerId = games.Selectors.getLocalPlayerId(state, gameId);
      if (!game?.info.automateCardEffects || localPlayerId == null || args.startPlayerId !== localPlayerId) {
        commit();
        return;
      }
      if (!isCastSourceZone(args.startZone) || !args.cardName.trim()) {
        commit();
        return;
      }

      const cached = metaCacheRef.current.get(args.cardName);
      if (cached && (cached.typeLine || cached.manaCost != null)) {
        evaluateWithMeta(args, cached, commit);
        return;
      }

      if (inFlightRef.current.has(args.cardId)) {
        return;
      }
      inFlightRef.current.add(args.cardId);
      void lookupCard(args.cardName)
        .then((result) => {
          inFlightRef.current.delete(args.cardId);
          if (!mountedRef.current) {
            return;
          }
          // Verify card is still in the source zone before evaluating.
          const zoneNow = games.Selectors.getZone(store.getState(), gameId, args.startPlayerId, args.startZone);
          if (!zoneNow?.byId[args.cardId]) {
            return;
          }
          if (!result.found) {
            commit();
            return;
          }
          const meta = seatCardMetaFromLookup(result);
          metaCacheRef.current.set(args.cardName, meta);
          evaluateWithMeta(args, meta, commit);
        })
        .catch(() => {
          inFlightRef.current.delete(args.cardId);
          if (mountedRef.current) {
            commit();
          }
        });
    },
    [gameId, readOnly, store, evaluateWithMeta],
  );

  const gateMove = useCallback(
    (params: MoveCardParams, commit: () => void) => {
      if (
        gameId == null
        || readOnly
        || !isCastSourceZone(params.startZone)
        || !isCastTargetZone(params.targetZone)
        || params.startPlayerId !== params.targetPlayerId
      ) {
        commit();
        return;
      }
      const cards = params.cardsToMove?.card ?? [];
      if (cards.length !== 1 || cards[0].faceDown) {
        commit();
        return;
      }
      const cardId = cards[0].cardId;
      const sourceZone = games.Selectors.getZone(store.getState(), gameId, params.startPlayerId, params.startZone);
      const sourceCard = sourceZone?.byId[cardId];
      if (!sourceCard?.name) {
        commit();
        return;
      }
      gateCardPlay(
        {
          startPlayerId: params.startPlayerId,
          startZone: params.startZone,
          cardId,
          cardName: sourceCard.name,
          faceDown: false,
        },
        commit,
      );
    },
    [gameId, readOnly, store, gateCardPlay],
  );

  const registerCardMeta = useCallback((metaByName: ReadonlyMap<string, SeatCardMeta>) => {
    for (const [name, meta] of metaByName.entries()) {
      metaCacheRef.current.set(name, meta);
    }
  }, []);

  const confirmPayment = useCallback(
    (spend: ManaPool, life: number) => {
      if (!pending) {
        return;
      }
      const current = pending;
      setPending(null);
      deductResources(current.playerId, spend, life);
      current.commit();
    },
    [pending, deductResources],
  );

  const castFree = useCallback(() => {
    if (!pending) {
      return;
    }
    const current = pending;
    setPending(null);
    current.commit();
  }, [pending]);

  const cancel = useCallback(() => {
    setPending(null);
  }, []);

  const gate = useMemo<ManaCastGate>(
    () => ({ gateMove, gateCardPlay, registerCardMeta }),
    [gateMove, gateCardPlay, registerCardMeta],
  );

  return { gameId, gate, pending, confirmPayment, castFree, cancel };
}

export function ManaCastGateProvider({
  controller,
  children,
}: {
  controller: ManaCastGateController;
  children: ReactNode;
}) {
  const { gameId, gate, pending, confirmPayment, castFree, cancel } = controller;

  // Read live counters and verify the pending card is still in its source zone.
  const countersMap = useAppSelector((state) =>
    gameId != null && pending != null
      ? games.Selectors.getPlayer(state, gameId, pending.playerId)?.counters
      : undefined,
  );
  const cardStillPresent = useAppSelector((state) =>
    gameId != null && pending != null
      ? games.Selectors.getZone(state, gameId, pending.playerId, pending.startZone)?.byId[pending.cardId] != null
      : false,
  );

  useEffect(() => {
    if (pending != null && !cardStillPresent) {
      cancel();
    }
  }, [pending, cardStillPresent, cancel]);

  const liveSnapshot = useMemo(() => readCounterSnapshot(countersMap), [countersMap]);

  return (
    <ManaCastGateContext.Provider value={gate}>
      {children}
      {pending && cardStillPresent && (
        <CastManaDialog
          cardName={pending.cardName}
          faces={pending.faces}
          commanderTax={pending.commanderTax}
          pool={liveSnapshot.pool}
          availableLife={liveSnapshot.lifeCounter?.value}
          onPayAndCast={confirmPayment}
          onCastFree={castFree}
          onCancel={cancel}
        />
      )}
    </ManaCastGateContext.Provider>
  );
}
