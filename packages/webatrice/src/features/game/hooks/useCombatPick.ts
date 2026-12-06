import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { ZoneName } from '@cockatrice/sockatrice';

import { useGameId } from '../components/ui/GameIdContext';
import { useGameSelectionState } from '../components/ui/GameSelectionContext';
import { parseCardKey } from '../utils/CardRegistry/CardRegistryContext';
import {
  getArmedDefender,
  setArmedDefender,
  subscribeArmedDefender,
  type ArmedDefender,
} from './combatPickStore';
import { useCombat } from './useCombat';
import { arrowCardAt, arrowTargetAt } from './useArrowDrag';
import { useGameAccess } from './useGameAccess';

const DRAG_SLOP_PX = 4;

export interface CombatPick {
  armed: ArmedDefender | null;
  /** Arm a defender, or disarm it when it is already armed. */
  toggleArm(playerId: number, cardId?: number): void;
  /** Declare every selected own battlefield card at the defender; false when none are selected. */
  declareSelected(playerId: number, cardId?: number): boolean;
  disarm(): void;
}

/**
 * Armed-defender click-to-declare. While a defender is armed, clicking one of the local player's
 * battlefield creatures toggles it attacking that defender. Pass `listen` from exactly one mounted
 * component to install the click and Escape handlers; other callers only read and change the state.
 */
export function useCombatPick({ listen = false }: { listen?: boolean } = {}): CombatPick {
  const gameId = useGameId();
  const { localPlayerId } = useGameAccess(gameId);
  const combat = useCombat();
  const selection = useGameSelectionState();
  const armed = useSyncExternalStore(
    subscribeArmedDefender,
    () => getArmedDefender(gameId),
  );
  const active = combat.enabled && combat.canDeclare;

  const latest = useRef({ combat, localPlayerId, selectedCardKeys: selection?.selectedCardKeys });
  latest.current = { combat, localPlayerId, selectedCardKeys: selection?.selectedCardKeys };

  const disarm = useCallback(() => setArmedDefender(gameId, null), [gameId]);

  useEffect(() => {
    if (!active) {
      disarm();
    }
  }, [active, disarm]);

  const declareSelected = useCallback((playerId: number, cardId?: number): boolean => {
    const { combat: api, localPlayerId: local, selectedCardKeys } = latest.current;
    if (local == null || !selectedCardKeys) {
      return false;
    }
    const ids: number[] = [];
    selectedCardKeys.forEach((key) => {
      const parsed = parseCardKey(key);
      if (parsed && parsed.playerId === local && parsed.zone === ZoneName.TABLE) {
        ids.push(parsed.cardId);
      }
    });
    if (ids.length === 0) {
      return false;
    }
    ids.forEach((id) => api.declare(id, playerId, cardId ?? -1));
    return true;
  }, []);

  const toggleArm = useCallback((playerId: number, cardId?: number) => {
    const { localPlayerId: local } = latest.current;
    const current = getArmedDefender(gameId);
    if (local == null || (current && current.playerId === playerId && current.cardId === cardId)) {
      setArmedDefender(gameId, null);
      return;
    }
    setArmedDefender(gameId, { playerId, cardId, owner: local });
  }, [gameId]);

  // The listening component is the one that owns the armed state: leaving takes it down too.
  useEffect(() => {
    if (!listen) {
      return undefined;
    }
    return () => setArmedDefender(gameId, null);
  }, [listen, gameId]);

  const isArmed = armed != null;
  useEffect(() => {
    if (!listen || !isArmed) {
      return undefined;
    }
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onClick = (e: MouseEvent) => {
      const current = getArmedDefender(gameId);
      const { combat: api, localPlayerId: local } = latest.current;
      if (!current || e.button !== 0 || local == null) {
        return;
      }
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > DRAG_SLOP_PX) {
        return;
      }
      const el = e.target instanceof Element ? e.target : null;
      const card = arrowCardAt(el);
      if (card) {
        if (card.zone !== ZoneName.TABLE || card.playerId !== local) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const defenderCardId = current.cardId ?? -1;
        const attack = api.attackOf(card.cardId);
        if (attack && attack.defenderPlayerId === current.playerId && attack.defenderCardId === defenderCardId) {
          api.remove(card.cardId);
        } else {
          api.declare(card.cardId, current.playerId, defenderCardId);
        }
        return;
      }
      const target = arrowTargetAt(el);
      if (target?.kind === 'player' && api.opponents.some((o) => o.id === target.playerId)) {
        e.preventDefault();
        e.stopPropagation();
        if (!declareSelected(target.playerId)) {
          setArmedDefender(gameId, { playerId: target.playerId, owner: local });
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.MuiDialog-root[role="dialog"]')) {
        e.preventDefault();
        setArmedDefender(gameId, null);
      }
    };
    window.addEventListener('pointerdown', onDown, { capture: true });
    window.addEventListener('click', onClick, { capture: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true });
      window.removeEventListener('click', onClick, { capture: true });
      window.removeEventListener('keydown', onKey);
    };
  }, [listen, isArmed, gameId, declareSelected]);

  return { armed, toggleArm, declareSelected, disarm };
}
