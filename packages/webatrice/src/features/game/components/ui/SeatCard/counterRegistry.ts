import { Clock, Shield, Zap, type LucideIcon } from 'lucide-react';

import type { ManaGlyphId } from './manaGlyphs';

/** How a counter type is drawn: a token on the left edge, in the P/T box, in the corner, or by the Saga chapter display. */
export type CounterRender = 'token' | 'pt' | 'corner' | 'saga';

export type CounterGlyph =
  | { kind: 'lucide'; icon: LucideIcon }
  | { kind: 'mana'; id: ManaGlyphId };

export interface CounterDefinition {
  /** `null` for types drawn by something other than a token (pt, corner). */
  glyph: CounterGlyph | null;
  /** CSS colour: a custom property with a hex fallback, like `counterColorForId`. */
  colour: string;
  /** i18n key for the localized type name (plural token label interpolates it). */
  labelKey: string;
  render: CounterRender;
}

/** Localized type names, keyed by canonical type; i18n:check reads this map for its t() keys. */
export const COUNTER_LABEL_KEYS = {
  '+1/+1': 'SeatCard.counterType.plusOnePlusOne',
  '-1/-1': 'SeatCard.counterType.minusOneMinusOne',
  loyalty: 'SeatCard.counterType.loyalty',
  defense: 'SeatCard.counterType.defense',
  lore: 'SeatCard.counterType.lore',
  charge: 'SeatCard.counterType.charge',
  shield: 'SeatCard.counterType.shield',
  time: 'SeatCard.counterType.time',
  stun: 'SeatCard.counterType.stun',
  finality: 'SeatCard.counterType.finality',
} as const;

const colourVar = (name: string, hex: string): string => `var(--counter-colour-${name}, ${hex})`;

const REGISTRY: Readonly<Record<string, CounterDefinition>> = {
  '+1/+1': {
    glyph: null,
    colour: colourVar('plus', '#3d8f4a'),
    labelKey: COUNTER_LABEL_KEYS['+1/+1'],
    render: 'pt',
  },
  '-1/-1': {
    glyph: null,
    colour: colourVar('minus', '#b83a3a'),
    labelKey: COUNTER_LABEL_KEYS['-1/-1'],
    render: 'pt',
  },
  loyalty: {
    glyph: null,
    colour: colourVar('loyalty', '#5f5f5f'),
    labelKey: COUNTER_LABEL_KEYS['loyalty'],
    render: 'corner',
  },
  defense: {
    glyph: null,
    colour: colourVar('defense', '#5f5f5f'),
    labelKey: COUNTER_LABEL_KEYS['defense'],
    render: 'corner',
  },
  lore: {
    glyph: { kind: 'mana', id: 'lore' },
    colour: colourVar('lore', '#8a5a2b'),
    labelKey: COUNTER_LABEL_KEYS['lore'],
    render: 'saga',
  },
  charge: {
    glyph: { kind: 'lucide', icon: Zap },
    colour: colourVar('charge', '#6a45c0'),
    labelKey: COUNTER_LABEL_KEYS['charge'],
    render: 'token',
  },
  shield: {
    glyph: { kind: 'lucide', icon: Shield },
    colour: colourVar('shield', '#2f6db5'),
    labelKey: COUNTER_LABEL_KEYS['shield'],
    render: 'token',
  },
  time: {
    glyph: { kind: 'lucide', icon: Clock },
    colour: colourVar('time', '#34918f'),
    labelKey: COUNTER_LABEL_KEYS['time'],
    render: 'token',
  },
  stun: {
    glyph: { kind: 'mana', id: 'stun' },
    colour: colourVar('stun', '#b8901a'),
    labelKey: COUNTER_LABEL_KEYS['stun'],
    render: 'token',
  },
  finality: {
    glyph: { kind: 'mana', id: 'finality' },
    colour: colourVar('finality', '#3a3a3a'),
    labelKey: COUNTER_LABEL_KEYS['finality'],
    render: 'token',
  },
};

/** Grey of the "+N" overflow token. */
export const OVERFLOW_COLOUR = colourVar('overflow', '#5f5f5f');

/** The registry entry for a counter type (case-insensitive), or undefined when the type has none. */
export function counterDefinition(type: string): CounterDefinition | undefined {
  return REGISTRY[type.trim().toLowerCase()];
}

/** How the type is drawn; types without an entry draw as fallback tokens. */
export function counterRender(type: string): CounterRender {
  return counterDefinition(type)?.render ?? 'token';
}

export interface CounterFallback {
  /** First two letters, first upper-case ("Oi"). */
  letters: string;
  /** Deterministic colour hashed from the name. */
  colour: string;
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (Math.imul(hash, 31) + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Token face for a type with no registry glyph: two letters on a colour hashed from the lower-cased name. */
export function fallbackFor(type: string): CounterFallback {
  const trimmed = type.trim();
  const chars = Array.from(trimmed).slice(0, 2).join('');
  const letters = chars.charAt(0).toUpperCase() + chars.slice(1).toLowerCase();
  const hue = hashString(trimmed.toLowerCase()) % 360;
  return { letters, colour: `hsl(${hue}, 55%, 40%)` };
}
