import type { DeckCard } from '../types';

import { sealedShape } from './sealedCurve';

function card(name: string, quantity: number, typeLine: string, cmc: number, category: DeckCard['category'] = 'main'): DeckCard {
  return { name, quantity, category, typeLine, cmc, lookupSource: 'scryfall' };
}

describe('sealedShape', () => {
  it('counts lands, spells and creatures in the main deck only', () => {
    const shape = sealedShape([
      card('Plains', 17, 'Basic Land — Plains', 0),
      card('Bear', 16, 'Creature — Bear', 2),
      card('Shock', 7, 'Instant', 1),
      card('Extra', 9, 'Creature — Elf', 1, 'sideboard'),
    ]);
    expect(shape.totals).toEqual([
      { key: 'lands', min: 16, max: 18, count: 17, verdict: 'ok' },
      { key: 'spells', min: 22, max: 24, count: 23, verdict: 'ok' },
      { key: 'creatures', min: 15, max: 17, count: 16, verdict: 'ok' },
    ]);
  });

  it('buckets spells by mana value 1 to 6+, with 0 counted as 1, and says under or over', () => {
    const shape = sealedShape([
      card('Free', 1, 'Artifact', 0),
      card('Two', 7, 'Sorcery', 2),
      card('Seven', 1, 'Creature — Giant', 7),
      card('Six', 2, 'Creature — Giant', 6),
    ]);
    expect(shape.curve.map((l) => [l.key, l.count, l.verdict])).toEqual([
      ['1', 1, 'ok'], ['2', 7, 'over'], ['3', 0, 'under'], ['4', 0, 'under'], ['5', 0, 'under'], ['6+', 3, 'over'],
    ]);
  });
});
