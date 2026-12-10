import type { SealedCard, SetPool } from './collation';
import {
  colorKey, curveColumn, deckColumns, defaultBasicPrintings, mainDeckCount, NO_BASICS, packArt, poolOrder,
} from './sealedBuild';

function card(name: string, extra: Partial<SealedCard> = {}): SealedCard {
  return { name, rarity: 'common', set: 'eoe', collectorNumber: name, scryfallId: name, ...extra };
}

describe('packArt', () => {
  it('gives each pack art from a different rare or mythic while there are enough', () => {
    const pool = {
      common: [card('c', { artUri: 'c-art' })], uncommon: [], basics: [], promos: [],
      rare: [card('r1', { artUri: 'r1' }), card('r2', { artUri: 'r2' }), card('r3')],
      mythic: [card('m1', { artUri: 'm1' })],
    } as SetPool;
    const art = packArt(pool, 3, () => 0);
    expect(new Set(art).size).toBe(3);
    expect(art.every((a) => ['r1', 'r2', 'm1'].includes(a!))).toBe(true);
    expect(packArt(pool, 5, () => 0).filter(Boolean)).toHaveLength(5);
    expect(packArt({ ...pool, rare: [], mythic: [] }, 2, () => 0)).toEqual([undefined, undefined]);
  });
});

describe('deck sorting', () => {
  const cards = [
    card('Bear', { typeLine: 'Creature — Bear', cmc: 2, colors: ['G'] }),
    card('Angel', { typeLine: 'Creature — Angel', cmc: 2, colors: ['W'] }),
    card('Boros Thing', { typeLine: 'Instant', cmc: 2, colors: ['R', 'W'] }),
    card('Free Relic', { typeLine: 'Artifact', cmc: 0 }),
    card('Titan', { typeLine: 'Creature — Giant', cmc: 8, colors: ['R'] }),
    card('Fatehold Annex', { typeLine: 'Land' }),
    card('Spell // Land', { typeLine: 'Sorcery // Land', cmc: 3, colors: ['U'] }),
    card('Dryad Arbor', { typeLine: 'Land Creature — Forest Dryad', cmc: 0, colors: ['G'] }),
  ];

  it('buckets by mana value 1…6+ with lands apart, a modal card by its front', () => {
    expect(cards.map((c) => curveColumn(c))).toEqual(['2', '2', '2', '1', '6+', 'lands', '3', '1']);
    expect(colorKey(cards[2])).toBe('M');
    expect(colorKey(cards[3])).toBe('C');
  });

  it('lays out deck columns sorted by colour, and the pool without deck cards, filterable', () => {
    const columns = deckColumns(cards, [0, 1, 2, 5]);
    expect(columns['2'].map((i) => cards[i].name)).toEqual(['Angel', 'Bear', 'Boros Thing']);
    expect(columns.lands).toEqual([5]);
    const inDeck = new Set([0, 1]);
    expect(poolOrder(cards, inDeck)).not.toContain(0);
    expect(poolOrder(cards, inDeck, 'L')).toEqual([5]);
    expect(poolOrder(cards, inDeck, 'R')).toEqual([4]);
    expect(mainDeckCount(inDeck, { ...NO_BASICS, Plains: 3 })).toBe(5);
  });

  it('defaults each basic to a regular printing', () => {
    const pool = { basics: [card('Plains', { scryfallId: 'fa', fullArt: true }), card('Plains', { scryfallId: 'reg' })] } as SetPool;
    expect(defaultBasicPrintings(pool).Plains?.scryfallId).toBe('reg');
    expect(defaultBasicPrintings(pool).Island).toBeUndefined();
  });
});
