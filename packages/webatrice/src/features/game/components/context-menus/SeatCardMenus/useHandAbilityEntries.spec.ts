import type { CardAbility } from '@cockatrice/sockatrice';

import { catalogT } from '../../../__test-utils__/catalogT';
import menuText from '../menus.i18n.json';
import { formatHandAbilityLabel, handAbilities } from './useHandAbilityEntries';

const t = catalogT(menuText);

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

describe('handAbilities', () => {
  it('keeps automated hand-zone abilities like Suspend and Ninjutsu while excluding non-hand abilities', () => {
    const list = [
      ability({ index: 0, text: 'Add {G}.', cost: 'T', isManaAbility: true }),
      ability({ index: 1, text: 'Cycling {2}', cost: '2', isCycling: true }),
      ability({
        index: 2,
        text: 'Remove a time counter from Greater Gargadon. Activate only if Greater Gargadon is suspended.',
        cost: 'Sac<1/Artifact>',
      }),
      ability({ index: 3, text: 'Suspend 2 (Exile this card from your hand with 2 time counters on it.)', cost: '1 W' }),
      ability({ index: 4, text: 'Ninjutsu', cost: '1 U' }),
      ability({
        index: 5,
        text: 'Suspend 3 (Exile this card from your hand with 3 time counters on it.)',
        cost: 'X R',
        automated: false,
      }),
    ];
    expect(handAbilities(list).map((a) => a.index)).toEqual([3, 4]);
  });
});

describe('formatHandAbilityLabel', () => {
  it('formats Suspend and Ninjutsu concisely with formatted costs', () => {
    expect(formatHandAbilityLabel(ability({
      index: 1,
      text: 'Suspend 2 (Exile this card from your hand with 2 time counters on it.)',
      cost: '1 W',
    }), t)).toBe('Suspend 2 ({1}{W})');

    expect(formatHandAbilityLabel(ability({
      index: 0,
      text: 'Ninjutsu',
      cost: '1 U',
    }), t)).toBe('Ninjutsu ({1}{U})');

    expect(formatHandAbilityLabel(ability({
      index: 0,
      text: 'Channel — Discard this card: Draw a card.',
      cost: '2 U',
    }), t)).toBe('Channel — Discard this card: Draw a card.');
  });
});
