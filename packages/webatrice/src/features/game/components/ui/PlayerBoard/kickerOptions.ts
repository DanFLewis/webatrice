/** Optional additional costs a spell offers when it is paid for (server: Command_PayCost `kicks` / `buyback`). */
export interface KickerOptions {
  /** Kicker: pay once or not at all. */
  kicker: boolean;
  /** Multikicker: pay any number of times. */
  multikicker: boolean;
  buyback: boolean;
  /**
   * The card can be cast for an alternative cost (server: Command_PayCost `alt_cost`); the server
   * refuses when its condition does not hold.
   */
  altCost?: boolean;
}

/** "You may pay X rather than pay this spell's mana cost" and "cast this without paying its mana cost" forms. */
const ALT_COST_RE = /rather than pay (this spell's|its) mana cost|without paying (this spell's|its) mana cost/i;

/** Reads kicker, multikicker, buyback and an alternative cost off a card's rules text. Reminder text in parentheses is ignored. */
export function kickerOptionsFromText(text: string | undefined): KickerOptions | null {
  if (!text) {
    return null;
  }
  const stripped = text.replace(/\([^)]*\)/g, '');
  const kicker = /(^|\n)\s*Kicker\b/i.test(stripped);
  const multikicker = /(^|\n)\s*Multikicker\b/i.test(stripped);
  const buyback = /(^|\n)\s*Buyback\b/i.test(stripped);
  const altCost = ALT_COST_RE.test(stripped);
  if (!kicker && !multikicker && !buyback && !altCost) {
    return null;
  }
  return { kicker, multikicker, buyback, ...(altCost ? { altCost } : {}) };
}

export interface KickerChoice {
  kicks: number;
  buyback: boolean;
  /** Pay the alternative cost instead of the mana cost. Absent or false: the normal cost. */
  altCost?: boolean;
}

export const NO_KICKER_CHOICE: KickerChoice = { kicks: 0, buyback: false };

/** The fields to send with a pay-cost command; empty when nothing was chosen so the default stays "not kicked". */
export function kickerParams(choice: KickerChoice | undefined): { kicks?: number; buyback?: boolean; altCost?: boolean } {
  if (!choice) {
    return {};
  }
  return {
    ...(choice.kicks > 0 ? { kicks: choice.kicks } : {}),
    ...(choice.buyback ? { buyback: true } : {}),
    ...(choice.altCost ? { altCost: true } : {}),
  };
}
