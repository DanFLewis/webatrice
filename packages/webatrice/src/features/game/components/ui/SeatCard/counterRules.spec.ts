import { describe, expect, it } from 'vitest';

import type { BattlefieldCardViewModel } from '../PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import {
  CHARGE_COUNTER_ID,
  PLUS_ONE_COUNTER_ID,
  computeCardPTAfterDelta,
  computeProliferateUpdates,
  counterAbilitiesForCard,
  counterSpellKindForCard,
  formatCardCounters,
  goldberryPullableCounterIds,
} from './counterRules';
import { LORE_COUNTER_ID } from './sagaRules';

function makeCard(
  id: string,
  name: string,
  counters: { id: number; value: number }[] = [],
  pt?: string,
): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    ownerPlayerId: 1,
    slot: { row: 1, col: 0 },
    subSlot: 0,
    tapped: false,
    counters,
    ...(pt ? { pt } : {}),
  };
}

describe('counterRules', () => {
  it('registers all 9 battlefield counter-manipulation permanents and both instant spells', () => {
    expect(counterAbilitiesForCard('Power Conduit').map((a) => a.id)).toEqual(['power_conduit']);
    expect(counterAbilitiesForCard('Goldberry, River-Daughter').map((a) => a.id)).toEqual([
      'goldberry_pull',
      'goldberry_push',
    ]);
    expect(counterAbilitiesForCard('Hex Parasite').map((a) => a.id)).toEqual(['hex_parasite']);
    expect(counterAbilitiesForCard('Thrull Parasite').map((a) => a.id)).toEqual([
      'thrull_parasite_remove',
      'thrull_parasite_extort',
    ]);
    expect(counterAbilitiesForCard('O\'aka, Traveling Merchant').map((a) => a.id)).toEqual(['oaka_draw']);
    expect(counterAbilitiesForCard('Satsuki, the Living Lore').map((a) => a.id)).toEqual(['satsuki_lore']);
    expect(counterAbilitiesForCard('Scholar of New Horizons').map((a) => a.id)).toEqual(['scholar_search']);
    expect(counterAbilitiesForCard('Sigurd, Jarl of Ravensthorpe').map((a) => a.id)).toEqual(['sigurd_boast']);
    expect(counterAbilitiesForCard('Xavier Sal, Infested Captain').map((a) => a.id)).toEqual([
      'xavier_populate',
      'xavier_proliferate',
    ]);
    expect(counterAbilitiesForCard('Grizzly Bears')).toEqual([]);

    expect(counterSpellKindForCard('Clockspinning')).toBe('clockspinning');
    expect(counterSpellKindForCard('Ripples of Potential')).toBe('ripples_of_potential');
    expect(counterSpellKindForCard('Cultivate')).toBeNull();
  });

  it('computes Goldberry pullable counter kinds not already on Goldberry', () => {
    const goldberry = makeCard('1', 'Goldberry, River-Daughter', [{ id: LORE_COUNTER_ID, value: 1 }]);
    const source = makeCard('2', 'Summon: Bahamut', [
      { id: LORE_COUNTER_ID, value: 2 },
      { id: PLUS_ONE_COUNTER_ID, value: 1 },
      { id: CHARGE_COUNTER_ID, value: 3 },
    ]);
    expect(goldberryPullableCounterIds(goldberry, source)).toEqual([PLUS_ONE_COUNTER_ID, CHARGE_COUNTER_ID]);
    expect(formatCardCounters(source)).toBe('Lore ×2, +1/+1 ×1, Charge ×3');
  });

  it('computes Proliferate updates including +1/+1 P/T adjustments', () => {
    const meta = new Map<string, SeatCardMeta>([
      ['The Eldest Reborn', { typeLine: 'Enchantment — Saga' }],
      ['Scholar of New Horizons', { typeLine: 'Creature — Human Scout', pt: '1/1' }],
    ]);
    const saga = makeCard('10', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 2 }]);
    const scholar = makeCard('11', 'Scholar of New Horizons', [{ id: PLUS_ONE_COUNTER_ID, value: 1 }], '2/2');

    const res = computeProliferateUpdates([saga, scholar], meta);
    expect(res.affectedCardIds).toEqual(['10', '11']);
    expect(res.counterEntries).toEqual([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 3 },
      { cardId: 11, counterId: PLUS_ONE_COUNTER_ID, value: 2 },
    ]);
    expect(res.ptEntries).toEqual([{ cardId: 11, pt: '3/3' }]);
    expect(computeCardPTAfterDelta(scholar, meta.get('Scholar of New Horizons'), 1, 0)).toBe('3/2');
  });
});
