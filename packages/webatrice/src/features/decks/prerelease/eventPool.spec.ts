import type { OpenedCard, SealedCard, SetPool } from './collation';
import { eventSetCode, kitFromPoolEntries, kitToPoolEntries } from './eventPool';

const card = (name: string, scryfallId: string, extra: Partial<SealedCard> = {}): SealedCard => ({
  name, rarity: 'common', set: 'fra', collectorNumber: '1', scryfallId, ...extra,
});
const opened = (c: SealedCard, foil = false): OpenedCard => ({ ...c, foil });
const pool = (cards: SealedCard[], promos: SealedCard[] = []): SetPool => ({
  common: cards, uncommon: [], rare: [], mythic: [], basics: [], promos,
});

describe('event pool', () => {
  it('sends every opened card with its printing and foil', () => {
    const strike = card('Lightning Strike', 'a', { collectorNumber: '150' });
    const promo = card('Big Dragon', 'p', { set: 'pfra', rarity: 'rare' });
    expect(kitToPoolEntries({ packs: [[opened(strike), opened(strike, true)]], promo: opened(promo, true) })).toEqual([
      { name: 'Lightning Strike', set: 'fra', collectorNumber: '150', providerId: 'a', foil: false, count: 1 },
      { name: 'Lightning Strike', set: 'fra', collectorNumber: '150', providerId: 'a', foil: true, count: 1 },
      { name: 'Big Dragon', set: 'pfra', collectorNumber: '1', providerId: 'p', foil: true, count: 1 },
    ]);
  });

  it('rebuilds the kit from the set pool and keeps unknown cards', () => {
    const strike = card('Lightning Strike', 'a', { cmc: 2, colors: ['R'], imageUri: 'img' });
    const kit = kitFromPoolEntries([
      { name: 'Lightning Strike', set: 'fra', providerId: 'a', count: 2 },
      { name: 'Mystery', set: 'fra', collectorNumber: '9', providerId: 'zzz', foil: true },
    ], pool([strike]));
    expect(kit.promo).toBeNull();
    expect(kit.packs).toHaveLength(1);
    expect(kit.packs[0].map((c) => [c.name, c.cmc, c.imageUri, c.foil])).toEqual([
      ['Lightning Strike', 2, 'img', false],
      ['Lightning Strike', 2, 'img', false],
      ['Mystery', undefined, undefined, true],
    ]);
    expect(kit.packs[0][2]).toMatchObject({ set: 'fra', collectorNumber: '9', scryfallId: 'zzz' });
  });

  it('round-trips a kit', () => {
    const a = card('A', 'a');
    const b = card('B', 'b', { rarity: 'rare' });
    const kit = { packs: [[opened(a), opened(b, true)]], promo: null };
    expect(kitFromPoolEntries(kitToPoolEntries(kit), pool([a, b])).packs[0]).toEqual([opened(a), opened(b, true)]);
  });

  it('finds the event set, not the promo set', () => {
    expect(eventSetCode([
      { name: 'x', set: 'pfra', count: 5 },
      { name: 'y', set: 'FRA', count: 2 },
    ])).toBe('fra');
    expect(eventSetCode([{ name: 'x', set: 'neo' }, { name: 'y', set: 'neo' }, { name: 'z', set: 'snc' }])).toBe('neo');
    expect(eventSetCode([])).toBe('');
  });
});
