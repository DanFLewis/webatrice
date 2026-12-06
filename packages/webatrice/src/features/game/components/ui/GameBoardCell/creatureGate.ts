import { useEffect, useState } from 'react';

import { readCardPlacement } from '../../battlefield/Battlefield/readCardPlacement';
import type { BattlefieldCardViewModel } from '../PlayerBoard/playerBoard.types';

/** True when any face's type line (the part before the em dash) names the Creature type. */
export function typeLineIsCreature(typeLine: string | undefined): boolean {
  return (typeLine ?? '').split('//').some((face) => /\bcreature\b/i.test(face.split(/[—–]/)[0]));
}

// Name -> is a creature per the card database. Module-level so each card name is looked up once.
const creatureByName = new Map<string, boolean>();
const inflight = new Map<string, Promise<void>>();

function resolveName(name: string): Promise<void> {
  let p = inflight.get(name);
  if (!p) {
    p = readCardPlacement(name)
      .then((meta) => {
        creatureByName.set(name, typeLineIsCreature(meta.typeLine));
      })
      .catch(() => {
        creatureByName.set(name, false);
      })
      .finally(() => {
        inflight.delete(name);
      });
    inflight.set(name, p);
  }
  return p;
}

/** Test seam: forget cached lookups. */
export function resetCreatureCache(): void {
  creatureByName.clear();
  inflight.clear();
}

/**
 * Rule 302.6: only creatures are affected by summoning sickness, though the server tracks it on every permanent.
 * A card counts as a creature when it has a current P/T (an animated land) or its type line says Creature.
 */
export function gateSummoningSick(
  cards: BattlefieldCardViewModel[],
  isCreatureName: (name: string) => boolean,
): BattlefieldCardViewModel[] {
  let changed = false;
  const out = cards.map((c) => {
    if (!c.summoningSick || c.pt || isCreatureName(c.name)) {
      return c;
    }
    changed = true;
    return { ...c, summoningSick: undefined };
  });
  return changed ? out : cards;
}

/** Names of the summoning-sick cards (without P/T) whose creature status is still unknown get looked up. */
export function useCreatureGate(cards: BattlefieldCardViewModel[]): BattlefieldCardViewModel[] {
  const [, bump] = useState(0);
  const pending = Array.from(new Set(
    cards.filter((c) => c.summoningSick && !c.pt && c.name && !creatureByName.has(c.name)).map((c) => c.name),
  ));
  const key = pending.join('\n');
  useEffect(() => {
    if (!key) {
      return;
    }
    let cancelled = false;
    void Promise.all(key.split('\n').map(resolveName)).then(() => {
      if (!cancelled) {
        bump((n) => n + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return gateSummoningSick(cards, (name) => creatureByName.get(name) === true);
}
