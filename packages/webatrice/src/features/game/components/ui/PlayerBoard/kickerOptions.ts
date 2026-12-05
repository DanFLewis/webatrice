/** Optional additional costs a spell offers when it is paid for (server: Command_PayCost `kicks` / `buyback`). */
export interface KickerOptions {
  /** Kicker: pay once or not at all. */
  kicker: boolean;
  /** Multikicker: pay any number of times. */
  multikicker: boolean;
  buyback: boolean;
}

/** Reads kicker, multikicker and buyback off a card's rules text. Reminder text in parentheses is ignored. */
export function kickerOptionsFromText(text: string | undefined): KickerOptions | null {
  if (!text) {
    return null;
  }
  const stripped = text.replace(/\([^)]*\)/g, '');
  const kicker = /(^|\n)\s*Kicker\b/i.test(stripped);
  const multikicker = /(^|\n)\s*Multikicker\b/i.test(stripped);
  const buyback = /(^|\n)\s*Buyback\b/i.test(stripped);
  if (!kicker && !multikicker && !buyback) {
    return null;
  }
  return { kicker, multikicker, buyback };
}

export interface KickerChoice {
  kicks: number;
  buyback: boolean;
}

export const NO_KICKER_CHOICE: KickerChoice = { kicks: 0, buyback: false };

/** The fields to send with a pay-cost command; empty when nothing was chosen so the default stays "not kicked". */
export function kickerParams(choice: KickerChoice | undefined): { kicks?: number; buyback?: boolean } {
  if (!choice) {
    return {};
  }
  return {
    ...(choice.kicks > 0 ? { kicks: choice.kicks } : {}),
    ...(choice.buyback ? { buyback: true } : {}),
  };
}
