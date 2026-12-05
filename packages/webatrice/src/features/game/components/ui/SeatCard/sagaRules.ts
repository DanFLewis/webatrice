import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import { clientRuleFor } from './clientCardRules';

/** Cockatrice card counter slot A (id 0) is the standard default counter used for Saga lore counters. */
export const LORE_COUNTER_ID = 0;

const ROMAN_TO_NUM: Readonly<Record<string, number>> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
};

const NUM_TO_ROMAN: readonly string[] = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

export function toRomanNumeral(n: number): string {
  return NUM_TO_ROMAN[n] ?? String(n);
}

export interface SagaChapterEntry {
  chapter: number;
  roman: string;
  text: string;
}

export interface SagaTransformTarget {
  name: string;
  pt: string;
  color: string;
  text?: string;
}

export interface SagaInfo {
  finalChapter: number;
  chapters: readonly SagaChapterEntry[];
  hasReadAhead: boolean;
  transformTarget?: SagaTransformTarget;
}

export interface SagaBadgeState {
  currentLore: number;
  finalChapter: number;
}

export interface SagaBoardCardLike {
  id?: string;
  name: string;
  faceDown?: boolean;
  counters?: readonly { id: number; value: number }[];
}

function activeFaceOf(cardName: string, meta: SeatCardMeta | undefined) {
  if (!meta) {
    return null;
  }
  if (meta.faces && meta.faces.length > 0) {
    const lower = cardName.toLowerCase();
    const matched = meta.faces.find((f) => f.name.toLowerCase() === lower);
    if (matched) {
      return {
        typeLine: matched.typeLine ?? meta.typeLine,
        text: matched.text ?? meta.text ?? '',
        faceIndex: meta.faces.indexOf(matched),
      };
    }
    const front = meta.faces[0];
    return {
      typeLine: front.typeLine ?? meta.typeLine,
      text: front.text ?? meta.text ?? '',
      faceIndex: 0,
    };
  }
  return {
    typeLine: meta.typeLine,
    text: meta.text ?? '',
    faceIndex: -1,
  };
}

export function isSagaCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  const face = activeFaceOf(cardName, meta);
  return !!face && /\bSaga\b/i.test(face.typeLine);
}

export function loreCounterValue(card: Pick<SagaBoardCardLike, 'counters'>): number {
  return card.counters?.find((c) => c.id === LORE_COUNTER_ID)?.value ?? 0;
}

/**
 * Parse chapter lines (e.g. `I — ...`, `I, II — ...`, `IV — ...`) from a Saga's oracle text.
 */
export function parseSagaChapters(text: string): SagaChapterEntry[] {
  const byChapter = new Map<number, string>();
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const match = /^([IVX]+(?:\s*,\s*[IVX]+)*)\s*[—–-]\s*(.+)$/i.exec(line);
    if (!match) {
      continue;
    }
    const numerals = match[1].split(',').map((s) => s.trim().toUpperCase());
    const body = match[2].trim();
    for (const numeral of numerals) {
      const num = ROMAN_TO_NUM[numeral];
      if (num != null) {
        byChapter.set(num, body);
      }
    }
  }
  return Array.from(byChapter.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([chapter, body]) => ({
      chapter,
      roman: toRomanNumeral(chapter),
      text: body,
    }));
}

/**
 * Resolve full Saga metadata for a card on the battlefield, including `Barbara Wright`
 * granting Read ahead and transform targets for double-faced Sagas (e.g. `The Kami War`).
 */
export function resolveSagaInfo(
  card: Pick<SagaBoardCardLike, 'name' | 'faceDown'>,
  meta: SeatCardMeta | undefined,
  ownBattlefield: readonly Pick<SagaBoardCardLike, 'name' | 'faceDown'>[] = [],
): SagaInfo | null {
  if (card.faceDown) {
    return null;
  }
  const face = activeFaceOf(card.name, meta);
  if (!face || !/\bSaga\b/i.test(face.typeLine)) {
    return null;
  }

  const chapters = parseSagaChapters(face.text);
  const finalChapter = chapters.length > 0 ? chapters[chapters.length - 1].chapter : 3;

  const hasBarbaraWright = ownBattlefield.some(
    (c) => !c.faceDown
      && !!clientRuleFor(c.name, 'barbara_wright_read_ahead', c.name.toLowerCase() === 'barbara wright' || undefined),
  );
  const hasReadAhead = hasBarbaraWright || /\bread ahead\b/i.test(face.text);

  let transformTarget: SagaTransformTarget | undefined;
  if (meta?.layout === 'transform' && meta.faces && meta.faces.length >= 2) {
    const otherIndex = face.faceIndex === 1 ? 0 : 1;
    const other = meta.faces[otherIndex];
    if (other && other.name) {
      const pt = other.power != null && other.toughness != null ? `${other.power}/${other.toughness}` : '';
      const color = other.colors && other.colors.length > 0
        ? other.colors.length > 1
          ? 'm'
          : other.colors[0].toLowerCase()
        : '';
      transformTarget = { name: other.name, pt, color, text: other.text };
    }
  }

  return {
    finalChapter,
    chapters,
    hasReadAhead,
    ...(transformTarget ? { transformTarget } : {}),
  };
}

export function resolveSagaBadge(
  card: SagaBoardCardLike,
  meta: SeatCardMeta | undefined,
): SagaBadgeState | null {
  const info = resolveSagaInfo(card, meta);
  if (!info) {
    return null;
  }
  return {
    currentLore: loreCounterValue(card),
    finalChapter: info.finalChapter,
  };
}

const FINAL_CHAPTER_WATCHERS = [
  'Tom Bombadil',
  'Narci, Fable Singer',
  'Historian\'s Boon',
] as const;

/**
 * Return the names of Saga final-chapter payoff permanents currently face-up on the player's battlefield.
 */
export function sagaFinalChapterWatchers(
  ownBattlefield: readonly Pick<SagaBoardCardLike, 'name' | 'faceDown'>[],
): string[] {
  const present = new Set(
    ownBattlefield.filter((c) => !c.faceDown).map((c) => c.name.toLowerCase()),
  );
  return FINAL_CHAPTER_WATCHERS.filter((name) => present.has(name.toLowerCase()));
}
