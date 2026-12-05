import { describe, expect, it } from 'vitest';

import type { BattlefieldCardViewModel } from '../PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import {
  computeEnchantmentETBPayoffs,
  eligibleDanceOfTheManseCards,
  eligibleForestTargets,
  eligibleReplenishCards,
  enchantressAbilitiesForCard,
  findFirstLibrarySaga,
  isTomBombadilProtected,
  partitionEivorMilledCards,
  reanimationSpellKindForCard,
} from './enchantressRules';
import { LORE_COUNTER_ID } from './sagaRules';
import { configureClientRules, recordCardSupport, resetClientRules } from './clientCardRules';

function makeCard(id: string, name: string, lore = 0): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    ownerPlayerId: 1,
    slot: { row: 1, col: 0 },
    subSlot: 0,
    tapped: false,
    counters: lore > 0 ? [{ id: LORE_COUNTER_ID, value: lore }] : [],
  };
}

describe('enchantressRules', () => {
  const meta = new Map<string, SeatCardMeta>([
    ['The Eldest Reborn', { typeLine: 'Enchantment — Saga', cmc: 5 }],
    ['The Bath Song', { typeLine: 'Enchantment — Saga', cmc: 4 }],
    ['Sol Ring', { typeLine: 'Artifact', cmc: 1 }],
    ['Utopia Sprawl', { typeLine: 'Enchantment — Aura', cmc: 1 }],
    ['Smothering Tithe', { typeLine: 'Enchantment', cmc: 4 }],
    ['Forest', { typeLine: 'Basic Land — Forest', cmc: 0 }],
    ['Eidolon of Blossoms', { typeLine: 'Enchantment Creature — Spirit', cmc: 4 }],
  ]);

  it('registers battlefield abilities and reanimation spells', () => {
    expect(enchantressAbilitiesForCard('Tom Bombadil').map((a) => a.id)).toEqual(['tom_bombadil_cascade']);
    expect(enchantressAbilitiesForCard('Smothering Tithe').map((a) => a.id)).toEqual(['smothering_tithe_treasure']);
    expect(enchantressAbilitiesForCard('Eivor, Wolf-Kissed').map((a) => a.id)).toEqual(['eivor_combat_damage']);
    expect(enchantressAbilitiesForCard('Terra, Magical Adept').map((a) => a.id)).toEqual(['terra_trance']);

    expect(reanimationSpellKindForCard('Replenish')).toBe('replenish');
    expect(reanimationSpellKindForCard('Resurgent Belief')).toBe('resurgent_belief');
    expect(reanimationSpellKindForCard('Dance of the Manse')).toBe('dance_of_the_manse');
  });

  it('tracks Tom Bombadil 4+ lore protection and finds the first Saga in library', () => {
    const board = [makeCard('1', 'The Eldest Reborn', 2), makeCard('2', 'The Bath Song', 1)];
    expect(isTomBombadilProtected(board, meta)).toBe(false);
    expect(isTomBombadilProtected([makeCard('1', 'The Eldest Reborn', 3), makeCard('2', 'The Bath Song', 1)], meta)).toBe(true);
    expect(isTomBombadilProtected([
      makeCard('1', 'The Eldest Reborn', 2),
      { ...makeCard('2', 'Esper Terra', 2), annotation: 'Legendary Enchantment Creature — Saga Wizard. Flying.' },
    ], meta)).toBe(true);

    const hit = findFirstLibrarySaga(
      [
        { id: '0', name: 'Forest', scryfallId: '' },
        { id: '1', name: 'Sol Ring', scryfallId: '' },
        { id: '2', name: 'The Bath Song', scryfallId: '' },
        { id: '3', name: 'The Eldest Reborn', scryfallId: '' },
      ],
      meta,
    );
    expect(hit).toEqual({ index: 2, card: { id: '2', name: 'The Bath Song', scryfallId: '' } });
  });

  it('computes bundled Enchantment ETB payoffs accurately', () => {
    const entered = makeCard('10', 'The Bath Song');
    const board = [
      makeCard('1', 'Eidolon of Blossoms'),
      makeCard('2', 'Entity Tracker'),
      makeCard('3', 'Setessan Champion'),
      makeCard('4', 'Historian\'s Boon'),
      entered,
    ];
    expect(computeEnchantmentETBPayoffs(entered, board)).toEqual({
      drawCount: 3,
      setessanChampionIds: ['3'],
      historiansBoonCount: 1,
      sourceNames: ['Eidolon of Blossoms', 'Entity Tracker', 'Setessan Champion', 'Historian\'s Boon'],
    });
  });

  it('skips ETB payoff sources the server automates, and all of them when automation is off (#109)', () => {
    const entered = makeCard('10', 'The Bath Song');
    const board = [makeCard('3', 'Setessan Champion'), makeCard('1', 'Eidolon of Blossoms'), entered];
    try {
      configureClientRules({ gameId: 7, automateCardEffects: true, query: null });
      recordCardSupport(7, 'Setessan Champion', true);
      recordCardSupport(7, 'Eidolon of Blossoms', false);
      expect(computeEnchantmentETBPayoffs(entered, board)).toEqual({
        drawCount: 1,
        setessanChampionIds: [],
        historiansBoonCount: 0,
        sourceNames: ['Eidolon of Blossoms'],
      });
      configureClientRules({ gameId: 7, automateCardEffects: false, query: null });
      expect(computeEnchantmentETBPayoffs(entered, board).drawCount).toBe(0);
    } finally {
      resetClientRules();
    }
  });

  it('filters Replenish, Dance of the Manse (MV <= X, non-Aura), and Eivor milled cards', () => {
    const grave = [
      { id: '1', name: 'Sol Ring', scryfallId: '' },
      { id: '2', name: 'Utopia Sprawl', scryfallId: '' },
      { id: '3', name: 'Smothering Tithe', scryfallId: '' },
      { id: '4', name: 'The Eldest Reborn', scryfallId: '' },
      { id: '5', name: 'Forest', scryfallId: '' },
    ];
    expect(eligibleReplenishCards(grave, meta).map((c) => c.name)).toEqual([
      'Utopia Sprawl',
      'Smothering Tithe',
      'The Eldest Reborn',
    ]);
    expect(eligibleDanceOfTheManseCards(grave, meta, 4).map((c) => c.name)).toEqual([
      'Sol Ring',
      'Smothering Tithe',
    ]);
    expect(eligibleDanceOfTheManseCards(grave, meta, 6).map((c) => c.name)).toEqual([
      'Sol Ring',
      'Smothering Tithe',
      'The Eldest Reborn',
    ]);

    const eivor = partitionEivorMilledCards(grave, new Set(['1', '2', '3']), meta);
    expect(eivor.sagas.map((c) => c.name)).toEqual(['The Eldest Reborn']);
    expect(eivor.lands.map((c) => c.name)).toEqual(['Forest']);
  });

  it('finds eligible Forest targets for Utopia Sprawl including shocks/triomes and Yavimaya', () => {
    const landMeta = new Map<string, SeatCardMeta>([
      ['Forest', { typeLine: 'Basic Land — Forest' }],
      ['Temple Garden', { typeLine: 'Land — Forest Plains' }],
      ['Island', { typeLine: 'Basic Land — Island' }],
      ['Yavimaya, Cradle of Growth', { typeLine: 'Legendary Land' }],
    ]);
    const board = [
      makeCard('1', 'Forest'),
      makeCard('2', 'Temple Garden'),
      makeCard('3', 'Island'),
    ];
    expect(eligibleForestTargets(board, landMeta).map((c) => c.name)).toEqual(['Forest', 'Temple Garden']);
    expect(
      eligibleForestTargets([...board, makeCard('4', 'Yavimaya, Cradle of Growth')], landMeta).map((c) => c.name),
    ).toEqual(['Forest', 'Temple Garden', 'Island', 'Yavimaya, Cradle of Growth']);
  });
});
