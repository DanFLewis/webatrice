import { describe, expect, it } from 'vitest';

import type { BattlefieldCardViewModel } from '../PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import {
  appendAnnotation,
  applyPlusOneCountersPT,
  hasPowerFourOrGreater,
  isHistoricCard,
  manaValueOf,
  parseChosenCardName,
  resolveChapterEffects,
  totalOtherPermanentManaValue,
} from './sagaEffects';
import { toRomanNumeral, type SagaChapterEntry } from './sagaRules';

function ch(chapter: number, text = ''): SagaChapterEntry {
  return { chapter, roman: toRomanNumeral(chapter), text };
}

function makeCard(id: string, name: string, pt?: string): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    ownerPlayerId: 1,
    slot: { row: 1, col: 0 },
    subSlot: 0,
    tapped: false,
    ...(pt ? { pt } : {}),
  };
}

describe('sagaEffects helpers', () => {
  it('computes manaValueOf from cmc or Scryfall manaCost symbols', () => {
    expect(manaValueOf({ cmc: 5 })).toBe(5);
    expect(manaValueOf({ manaCost: '{3}{W}{U}' })).toBe(5);
    expect(manaValueOf({ manaCost: '{X}{G}{G}' })).toBe(2);
    expect(manaValueOf({ manaCost: '{2/W}{R}' })).toBe(3);
    expect(manaValueOf(undefined)).toBe(0);
  });

  it('detects historic cards (Artifact, Legendary, Saga)', () => {
    expect(isHistoricCard('Sol Ring', { typeLine: 'Artifact' })).toBe(true);
    expect(isHistoricCard('Tom Bombadil', { typeLine: 'Legendary Creature — God Bard' })).toBe(true);
    expect(isHistoricCard('The Bath Song', { typeLine: 'Enchantment — Saga' })).toBe(true);
    expect(isHistoricCard('Forest', { typeLine: 'Basic Land — Forest' })).toBe(false);
  });

  it('computes Mega Flare total other permanent mana value and power >= 4 checks', () => {
    const meta = new Map<string, SeatCardMeta>([
      ['Summon: Bahamut', { typeLine: 'Enchantment Creature — Saga Dragon', cmc: 9, pt: '9/9' }],
      ['Sol Ring', { typeLine: 'Artifact', cmc: 1 }],
      ['The Eldest Reborn', { typeLine: 'Enchantment — Saga', cmc: 5 }],
      ['Human Soldier', { typeLine: 'Creature — Human Soldier', pt: '1/1' }],
    ]);
    const board = [
      makeCard('1', 'Summon: Bahamut', '9/9'),
      makeCard('2', 'Sol Ring'),
      makeCard('3', 'The Eldest Reborn'),
      makeCard('4', 'Human Soldier', '4/4'),
    ];
    expect(totalOtherPermanentManaValue('1', board, meta)).toBe(6);
    expect(hasPowerFourOrGreater([board[3]], meta)).toBe(true);
    expect(hasPowerFourOrGreater([makeCard('5', 'Human Soldier', '1/1')], meta)).toBe(false);
    expect(applyPlusOneCountersPT(makeCard('5', 'Human Soldier', '1/1'), meta.get('Human Soldier'), 3)).toBe('4/4');
  });

  it('parses and appends annotations cleanly', () => {
    expect(parseChosenCardName('Chosen: Tom Bombadil')).toBe('Tom Bombadil');
    expect(parseChosenCardName('Other note; Chosen: Sol Ring; extra')).toBe('Sol Ring');
    expect(appendAnnotation('', 'Indestructible')).toBe('Indestructible');
    expect(appendAnnotation('Indestructible', 'Indestructible')).toBe('Indestructible');
    expect(appendAnnotation('Indestructible', 'Lifelink')).toBe('Indestructible; Lifelink');
  });
});

describe('resolveChapterEffects — all 23 Tom Bombadil Sagas', () => {
  const expectedBySaga: readonly [string, number, string[]][] = [
    ['Summon: Bahamut', 1, ['target_and_announce']],
    ['Summon: Bahamut', 3, ['draw']],
    ['Summon: Bahamut', 4, ['mega_flare']],
    ['Summon: Esper Valigarmanda', 1, ['exile_from_graveyard']],
    ['Summon: Esper Valigarmanda', 2, ['add_mana', 'announce']],
    ['Summon: G.F. Ifrit', 1, ['discard_to_draw']],
    ['Summon: G.F. Ifrit', 3, ['add_mana']],
    ['Summon: Primal Odin', 1, ['target_and_announce']],
    ['Summon: Primal Odin', 2, ['annotate_self']],
    ['Summon: Primal Odin', 3, ['draw', 'lose_life']],
    ['Summon: Yojimbo', 1, ['target_and_announce']],
    ['Summon: Yojimbo', 2, ['annotate_self', 'announce']],
    ['Summon: Yojimbo', 4, ['create_token']],
    ['Ballad of the Black Flag', 1, ['mill']],
    ['Ballad of the Black Flag', 4, ['annotate_self', 'announce']],
    ['Battle at the Helvault', 1, ['exile_own_permanent']],
    ['Battle at the Helvault', 3, ['create_token']],
    ['Binding the Old Gods', 1, ['target_and_announce']],
    ['Binding the Old Gods', 2, ['search_library']],
    ['Binding the Old Gods', 3, ['annotate_own_creatures']],
    ['City of Death', 1, ['create_token']],
    ['City of Death', 2, ['copy_permanent']],
    ['City of Death', 6, ['copy_permanent']],
    ['In the Darkness Bind Them', 1, ['create_token', 'ring_tempts_you']],
    ['In the Darkness Bind Them', 4, ['target_and_announce', 'ring_tempts_you']],
    ['Medomai\'s Prophecy', 1, ['scry']],
    ['Medomai\'s Prophecy', 2, ['choose_card_name']],
    ['Medomai\'s Prophecy', 3, ['medomai_cast_draw']],
    ['Medomai\'s Prophecy', 4, ['look_top_all']],
    ['One Ring to Rule Them All', 1, ['ring_tempts_you']],
    ['One Ring to Rule Them All', 2, ['destroy_own_nonlegendary_creatures']],
    ['One Ring to Rule Them All', 3, ['announce']],
    ['Tale of Tinúviel', 1, ['annotate_own_creatures']],
    ['Tale of Tinúviel', 2, ['reanimate_from_graveyard']],
    ['Tale of Tinúviel', 3, ['annotate_own_creatures']],
    ['The Akroan War', 1, ['target_and_announce']],
    ['The Akroan War', 2, ['announce']],
    ['The Akroan War', 3, ['akroan_war_finale']],
    ['The Bath Song', 1, ['draw_then_discard']],
    ['The Bath Song', 3, ['add_mana', 'shuffle_graveyard_cards']],
    ['The Eldest Reborn', 1, ['announce']],
    ['The Eldest Reborn', 2, ['announce']],
    ['The Eldest Reborn', 3, ['reanimate_from_graveyard']],
    ['The First Iroan Games', 1, ['create_token']],
    ['The First Iroan Games', 2, ['add_pt_counters']],
    ['The First Iroan Games', 3, ['draw_if_power4']],
    ['The First Iroan Games', 4, ['create_token']],
    ['The Flux', 1, ['target_and_announce']],
    ['The Flux', 2, ['exile_top_library']],
    ['The Flux', 6, ['add_mana']],
    ['The Kami War', 1, ['target_and_announce']],
    ['The Kami War', 2, ['target_and_announce']],
    ['The Kami War', 3, ['transform']],
    ['The Mending of Dominaria', 1, ['mill']],
    ['The Mending of Dominaria', 3, ['mending_finale']],
    ['There and Back Again', 1, ['target_and_announce', 'ring_tempts_you']],
    ['There and Back Again', 2, ['search_library']],
    ['There and Back Again', 3, ['create_token']],
    ['Trial of a Time Lord', 1, ['target_and_announce']],
    ['Trial of a Time Lord', 4, ['announce']],
    ['Esper Terra', 1, ['copy_permanent']],
    ['Esper Terra', 4, ['add_mana', 'transform']],
  ];

  it.each(expectedBySaga)('%s chapter %i resolves to %j', (sagaName, chapterNum, kinds) => {
    const actions = resolveChapterEffects(sagaName, ch(chapterNum));
    expect(actions.map((a) => a.kind)).toEqual(kinds);
  });

  it('falls back to generic Oracle parsing for other Sagas', () => {
    expect(resolveChapterEffects('Custom Saga', ch(1, 'Draw two cards. Scry 2.')).map((a) => a.kind)).toEqual([
      'draw',
      'scry',
    ]);
    expect(
      resolveChapterEffects('Custom Saga', ch(2, 'Create a 2/2 green Bear creature token.')).map((a) => a.kind),
    ).toEqual(['create_token']);
    expect(resolveChapterEffects('Custom Saga', ch(3, 'Add {G}{G}. You gain 3 life.')).map((a) => a.kind)).toEqual([
      'add_mana',
      'gain_life',
    ]);
  });
});
