import { groupBasicPrintings } from './basicPrintings';
import type { ScryfallPoolCard } from './setPool';

function basic(name: string, id: string, extra: Partial<ScryfallPoolCard> = {}): ScryfallPoolCard {
  return { id, name, set: 'eoe', collector_number: id, rarity: 'common', type_line: `Basic Land — ${name}`, ...extra };
}

describe('groupBasicPrintings', () => {
  it('groups by basic and puts the regular printings before full-art ones', () => {
    const grouped = groupBasicPrintings([
      basic('Plains', '262', { full_art: true }), basic('Plains', '252'), basic('Forest', '266'), basic('Wastes', '270'),
    ]);
    expect(grouped.Plains.map((c) => [c.collectorNumber, c.fullArt ?? false])).toEqual([['252', false], ['262', true]]);
    expect(grouped.Forest.map((c) => c.scryfallId)).toEqual(['266']);
    expect(grouped.Island).toEqual([]);
  });
});
