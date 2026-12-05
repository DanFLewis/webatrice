import type { CardAbility } from '@cockatrice/sockatrice';

import { cyclingAbilities } from './useCycleEntry';

const ability = (over: Partial<CardAbility>): CardAbility => ({
  index: 0,
  text: '',
  cost: '',
  isManaAbility: false,
  isCycling: false,
  automated: true,
  reason: '',
  ...over,
});

describe('cyclingAbilities', () => {
  it('keeps the server-reported automated cycling abilities, plain and type', () => {
    const list = [
      ability({ index: 0, text: 'Cycling {2}', isCycling: true }),
      ability({ index: 1, text: 'Plainscycling {1}', isCycling: true }),
      ability({ index: 2, text: 'Draw a card.' }),
    ];
    expect(cyclingAbilities(list).map((a) => a.index)).toEqual([0, 1]);
  });

  it('drops non-automated cycling and returns nothing when the server reports no abilities', () => {
    expect(cyclingAbilities([ability({ isCycling: true, automated: false })])).toEqual([]);
    expect(cyclingAbilities([])).toEqual([]);
  });
});
