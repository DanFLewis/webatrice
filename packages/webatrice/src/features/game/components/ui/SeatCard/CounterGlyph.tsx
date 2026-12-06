import { memo } from 'react';

import { counterDefinition, fallbackFor } from './counterRegistry';
import { MANA_GLYPHS } from './manaGlyphs';

/**
 * Bare registry glyph for a counter type (no disc), sized to its container: the lucide or Mana icon,
 * or the two-letter fallback when the type has none. Used by menus and pickers, which draw their own chrome.
 */
export const CounterGlyph = memo(function CounterGlyph({ type, size = 14 }: { type: string; size?: number }) {
  const glyph = counterDefinition(type)?.glyph ?? null;
  if (glyph?.kind === 'lucide') {
    return <glyph.icon aria-hidden="true" width={size} height={size} strokeWidth={2.5} data-counter-glyph={type} />;
  }
  if (glyph?.kind === 'mana') {
    return (
      <svg
        aria-hidden="true"
        data-counter-glyph={type}
        viewBox={MANA_GLYPHS[glyph.id].viewBox}
        fill="currentColor"
        width={size}
        height={size}
      >
        <path d={MANA_GLYPHS[glyph.id].d} />
      </svg>
    );
  }
  return (
    <span
      aria-hidden="true"
      data-counter-glyph={type}
      className="inline-flex shrink-0 items-center justify-center font-bold leading-none"
      style={{ width: size, height: size, fontSize: size * 0.7 }}
    >
      {fallbackFor(type).letters}
    </span>
  );
});
