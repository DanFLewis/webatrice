import { BASIC_LANDS, type BasicLandName } from './basicPrintings';
import type { OpenedCard, Rng, SealedCard, SetPool } from './collation';

/**
 * Pack art: one illustration per pack, drawn from the set's rares and mythics (as real wrappers feature
 * the set's headline cards), never repeated while there are enough to go round.
 */
export function packArt(pool: SetPool, packs: number, rng: Rng): (string | undefined)[] {
  const art = [...pool.mythic, ...pool.rare].map((c) => c.artUri).filter((uri): uri is string => !!uri);
  const unique = [...new Set(art)];
  const picked: (string | undefined)[] = [];
  const bag = unique.slice();
  for (let i = 0; i < packs; i++) {
    if (bag.length === 0) {
      bag.push(...unique);
    }
    picked.push(bag.length ? bag.splice(Math.floor(rng() * bag.length), 1)[0] : undefined);
  }
  return picked;
}

export const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G', 'M', 'C'] as const;
export type ColorKey = (typeof COLOR_ORDER)[number];

/** W/U/B/R/G for a mono-coloured card, M for multicolour, C for colourless. */
export function colorKey(card: Pick<SealedCard, 'colors'>): ColorKey {
  const colors = card.colors ?? [];
  if (colors.length > 1) {
    return 'M';
  }
  return (colors[0] as ColorKey | undefined) ?? 'C';
}

/** Lands go in their own column; a modal double-faced card counts by its front face. */
export function isLandCard(card: Pick<SealedCard, 'typeLine'>): boolean {
  const front = (card.typeLine ?? '').split('//')[0];
  return /\bLand\b/.test(front) && !/\bCreature\b/.test(front);
}

export const CURVE_COLUMNS = ['1', '2', '3', '4', '5', '6+', 'lands'] as const;
export type CurveColumn = (typeof CURVE_COLUMNS)[number];

export function curveColumn(card: Pick<SealedCard, 'typeLine' | 'cmc'>): CurveColumn {
  if (isLandCard(card)) {
    return 'lands';
  }
  const value = Math.max(1, Math.floor(card.cmc ?? 0));
  return value >= 6 ? '6+' : (String(value) as CurveColumn);
}

function byColorThenName(cards: readonly SealedCard[]) {
  return (a: number, b: number) => {
    const ca = COLOR_ORDER.indexOf(colorKey(cards[a]));
    const cb = COLOR_ORDER.indexOf(colorKey(cards[b]));
    return ca - cb || (cards[a].cmc ?? 0) - (cards[b].cmc ?? 0) || cards[a].name.localeCompare(cards[b].name);
  };
}

/** The deck as curve columns 1…6+ plus lands, each sorted by colour then name. Values are indices into @p cards. */
export function deckColumns(cards: readonly SealedCard[], inDeck: Iterable<number>): Record<CurveColumn, number[]> {
  const columns = Object.fromEntries(CURVE_COLUMNS.map((c) => [c, [] as number[]])) as Record<CurveColumn, number[]>;
  for (const i of inDeck) {
    columns[curveColumn(cards[i])].push(i);
  }
  const order = byColorThenName(cards);
  for (const key of CURVE_COLUMNS) {
    columns[key].sort(order);
  }
  return columns;
}

/** Pool cards not in the deck, sorted by colour, mana value and name, optionally only one colour. */
export function poolOrder(cards: readonly SealedCard[], inDeck: ReadonlySet<number>, only?: ColorKey | 'L'): number[] {
  return cards
    .map((_, i) => i)
    .filter((i) => !inDeck.has(i))
    .filter((i) => only === undefined
      || (only === 'L' ? isLandCard(cards[i]) : !isLandCard(cards[i]) && colorKey(cards[i]) === only))
    .sort(byColorThenName(cards));
}

export type BasicCounts = Record<BasicLandName, number>;

export const NO_BASICS: BasicCounts = Object.fromEntries(BASIC_LANDS.map((n) => [n, 0])) as BasicCounts;

/** The default printing of each basic in the set: the first non-full-art one, else any. */
export function defaultBasicPrintings(pool: SetPool): Partial<Record<BasicLandName, SealedCard>> {
  const out: Partial<Record<BasicLandName, SealedCard>> = {};
  const sorted = [...pool.basics].sort((a, b) => Number(a.fullArt ?? false) - Number(b.fullArt ?? false));
  for (const card of sorted) {
    const name = card.name as BasicLandName;
    if ((BASIC_LANDS as readonly string[]).includes(name) && !out[name]) {
      out[name] = card;
    }
  }
  return out;
}

export function mainDeckCount(inDeck: ReadonlySet<number>, basics: BasicCounts): number {
  return inDeck.size + BASIC_LANDS.reduce((n, name) => n + basics[name], 0);
}

export type { OpenedCard };
