import { useState } from 'react';

/** How many options the responder must pick: the server's min/max, where an unset max means exactly one. */
export function selectionLimits(min: number, max: number): { min: number; max: number } {
  const hi = max > 0 ? max : Math.max(1, min);
  return { min: Math.min(min, hi), max: hi };
}

/**
 * Selection state for PICK_* prompts. With a limit of one the pick replaces the previous one; otherwise it
 * toggles and stops growing at the maximum.
 */
export function usePromptSelection(min: number, max: number) {
  const limits = selectionLimits(min, max);
  const [selected, setSelected] = useState<readonly number[]>([]);
  const toggle = (index: number) =>
    setSelected((prev) => {
      if (prev.includes(index)) {
        return prev.filter((i) => i !== index);
      }
      if (limits.max === 1) {
        return [index];
      }
      return prev.length >= limits.max ? prev : [...prev, index];
    });
  const valid = selected.length >= limits.min && selected.length <= limits.max;
  return { selected, toggle, valid, limits };
}
