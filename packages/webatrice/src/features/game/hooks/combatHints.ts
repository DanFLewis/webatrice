/**
 * Client-side legality hints for combat. Hints only dim, outline and explain: they never block a
 * click, and the server stays the authority (CBX-S2 would make them exact). They use fields the card
 * already carries, so Defender / CantAttack / flying are not known here.
 */
export type HintReason = 'tapped' | 'summoningSick' | 'notCreature';

export interface HintCard {
  tapped: boolean;
  summoningSick?: boolean;
  /** P/T text; a permanent without one is treated as not a creature. */
  pt?: string;
  faceDown?: boolean;
}

export interface CombatHint {
  legal: boolean;
  reason?: HintReason;
}

const LEGAL: CombatHint = { legal: true };

function creatureReason(card: HintCard): HintReason | undefined {
  // A face-down creature carries its P/T too (manifest, morph); only an empty one is a non-creature.
  return (card.pt ?? '').trim() === '' ? 'notCreature' : undefined;
}

export function attackerHint(card: HintCard): CombatHint {
  const reason = creatureReason(card) ?? (card.tapped ? 'tapped' : card.summoningSick ? 'summoningSick' : undefined);
  return reason ? { legal: false, reason } : LEGAL;
}

export function blockerHint(card: HintCard): CombatHint {
  const reason = creatureReason(card) ?? (card.tapped ? 'tapped' : undefined);
  return reason ? { legal: false, reason } : LEGAL;
}
