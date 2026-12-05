import { act, renderHook } from '@testing-library/react';
import { Phase } from '@cockatrice/datatrice';
import { ZoneName } from '@cockatrice/sockatrice';
import { describe, expect, it, vi } from 'vitest';

import { LORE_COUNTER_ID } from '../SeatCard/sagaRules';
import type {
  BattlefieldCardViewModel,
  PlayerCardCommands,
  PlayerCounterCommands,
  PlayerZoneCommands,
} from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';
import { useSagaLifecycle, type UseSagaLifecycleArgs } from './useSagaLifecycle';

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

describe('useSagaLifecycle', () => {
  const eldestReborn: SeatCardMeta = {
    typeLine: 'Enchantment — Saga',
    text: [
      'I — Each opponent sacrifices a creature.',
      'II — Each opponent discards a card.',
      'III — Put target creature from a graveyard onto the battlefield.',
    ].join('\n'),
  };
  const kamiWar: SeatCardMeta = {
    typeLine: 'Enchantment — Saga // Enchantment Creature — Dragon Spirit',
    layout: 'transform',
    faces: [
      {
        name: 'The Kami War',
        typeLine: 'Enchantment — Saga',
        text: 'I — Exile target nonland permanent.\nII — Return target permanent.\nIII — Exile this Saga, then return it transformed.',
      },
      {
        name: 'O-Kagachi Made Manifest',
        typeLine: 'Enchantment Creature — Dragon Spirit',
        colors: ['W', 'U', 'B', 'R', 'G'],
        power: '6',
        toughness: '6',
      },
    ],
  };
  const barbara: SeatCardMeta = { typeLine: 'Legendary Creature — Human' };
  const tom: SeatCardMeta = { typeLine: 'Legendary Creature — God Bard' };

  const cardMetaByName = new Map<string, SeatCardMeta>([
    ['The Eldest Reborn', eldestReborn],
    ['The Kami War', kamiWar],
    ['Barbara Wright', barbara],
    ['Tom Bombadil', tom],
  ]);

  function makeCommands() {
    return {
      counterCommands: {
        increment: vi.fn(),
        set: vi.fn(),
        setCardCounters: vi.fn(),
        flipCoin: vi.fn(),
      } as unknown as PlayerCounterCommands,
      zoneCommands: {
        move: vi.fn(),
        moveCards: vi.fn(),
        draw: vi.fn(),
        shuffleLibrary: vi.fn(),
      } as unknown as PlayerZoneCommands,
      cardCommands: {
        createToken: vi.fn(),
        setPT: vi.fn(),
        setAnnotation: vi.fn(),
        clone: vi.fn(),
      } as unknown as PlayerCardCommands,
    };
  }

  it('adds 1 lore counter on Saga ETB, advances on FirstMain, and triggers final-chapter sacrifice with Tom Bombadil reminder', () => {
    const cmds = makeCommands();
    const initialProps: UseSagaLifecycleArgs = {
      isSelf: true,
      hydrated: true,
      isActive: true,
      activePhase: Phase.Draw,
      playerId: 1,
      battlefieldCards: [makeCard('1', 'Tom Bombadil')],
      cardMetaByName,
      ...cmds,
    };

    const { result, rerender } = renderHook((props: UseSagaLifecycleArgs) => useSagaLifecycle(props), {
      initialProps,
    });

    // Saga enters the battlefield -> auto-places 1 lore counter
    rerender({
      ...initialProps,
      battlefieldCards: [makeCard('1', 'Tom Bombadil'), makeCard('10', 'The Eldest Reborn', 0)],
    });
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 1 },
    ]);

    // Server echoes lore=1 -> Chapter I notice appears
    rerender({
      ...initialProps,
      battlefieldCards: [makeCard('1', 'Tom Bombadil'), makeCard('10', 'The Eldest Reborn', 1)],
    });
    expect(result.current.sagaNotices).toHaveLength(1);
    expect(result.current.sagaNotices[0]).toMatchObject({
      cardId: '10',
      currentLore: 1,
      isFinalChapter: false,
      watchers: [],
    });

    // Transition Draw -> FirstMain -> increments lore counter to 2
    vi.mocked(cmds.counterCommands.setCardCounters).mockClear();
    rerender({
      ...initialProps,
      activePhase: Phase.FirstMain,
      battlefieldCards: [makeCard('1', 'Tom Bombadil'), makeCard('10', 'The Eldest Reborn', 1)],
    });
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 2 },
    ]);

    // Final chapter reached (lore=3) -> marks isFinalChapter + Tom Bombadil watcher
    rerender({
      ...initialProps,
      activePhase: Phase.FirstMain,
      battlefieldCards: [makeCard('1', 'Tom Bombadil'), makeCard('10', 'The Eldest Reborn', 3)],
    });
    expect(result.current.sagaNotices[0]).toMatchObject({
      currentLore: 3,
      isFinalChapter: true,
      watchers: ['Tom Bombadil'],
    });

    // Clicking Sacrifice moves the Saga to Graveyard and clears the notice
    act(() => result.current.sacrificeSaga('10'));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.TABLE, [10], { zone: ZoneName.GRAVE });
    expect(result.current.sagaNotices).toHaveLength(0);
  });

  it('offers Read ahead when Barbara Wright is on board and supports transforming The Kami War on final chapter', () => {
    const cmds = makeCommands();
    const initialProps: UseSagaLifecycleArgs = {
      isSelf: true,
      hydrated: true,
      isActive: true,
      activePhase: Phase.FirstMain,
      playerId: 1,
      battlefieldCards: [makeCard('2', 'Barbara Wright')],
      cardMetaByName,
      ...cmds,
    };

    const { result, rerender } = renderHook((props: UseSagaLifecycleArgs) => useSagaLifecycle(props), {
      initialProps,
    });

    // The Kami War enters with Barbara Wright out -> opens Read ahead instead of auto-setting 1
    rerender({
      ...initialProps,
      battlefieldCards: [makeCard('2', 'Barbara Wright'), makeCard('20', 'The Kami War', 0)],
    });
    expect(cmds.counterCommands.setCardCounters).not.toHaveBeenCalled();
    expect(result.current.activeReadAhead).toMatchObject({
      cardId: '20',
      cardName: 'The Kami War',
      finalChapter: 3,
    });

    // Choose Chapter III via Read ahead
    act(() => result.current.chooseReadAheadChapter('20', 3));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 20, counterId: LORE_COUNTER_ID, value: 3 },
    ]);

    // Server echoes lore=3 -> only Chapter III triggers (Read ahead CR 702.155a) with transformTarget
    rerender({
      ...initialProps,
      battlefieldCards: [makeCard('2', 'Barbara Wright'), makeCard('20', 'The Kami War', 3)],
    });
    expect(result.current.sagaNotices[0].triggeredChapters.map((c) => c.chapter)).toEqual([3]);
    expect(result.current.sagaNotices[0].transformTarget?.name).toBe('O-Kagachi Made Manifest');

    act(() => result.current.transformSaga(result.current.sagaNotices[0]));
    expect(cmds.cardCommands.createToken).toHaveBeenCalledWith(expect.objectContaining({
      name: 'O-Kagachi Made Manifest',
      pt: '6/6',
      targetCardId: 20,
      targetMode: 'transform_into',
    }));
  });

  it('executes chapter effects: Bath Song, Mending III, First Iroan Games, Bahamut Mega Flare, and Smaug death', () => {
    const cmds = makeCommands();
    const onSay = vi.fn();
    const richMeta = new Map<string, SeatCardMeta>([
      ...cardMetaByName.entries(),
      [
        'The Bath Song',
        {
          typeLine: 'Enchantment — Saga',
          cmc: 4,
          text: [
            'I, II — Draw two cards, then discard a card.',
            'III — Shuffle any number of target cards from your graveyard into your library. Add {U}{U}.',
          ].join('\n'),
        },
      ],
      [
        'The Mending of Dominaria',
        {
          typeLine: 'Enchantment — Saga',
          cmc: 5,
          text: [
            'I, II — Mill two cards.',
            'III — Return all land cards from your graveyard to the battlefield, then shuffle your graveyard into your library.',
          ].join('\n'),
        },
      ],
      [
        'The First Iroan Games',
        {
          typeLine: 'Enchantment — Saga',
          cmc: 3,
          text: [
            'I — Create a 1/1 white Human Soldier creature token.',
            'II — Put three +1/+1 counters on target creature you control.',
            'III — If you control a creature with power 4 or greater, draw two cards.',
            'IV — Create a Gold token.',
          ].join('\n'),
        },
      ],
      [
        'Summon: Bahamut',
        {
          typeLine: 'Enchantment Creature — Saga Dragon',
          cmc: 9,
          pt: '9/9',
          text: [
            'I, II — Destroy up to one target nonland permanent.',
            'III — Draw two cards.',
            'IV — Mega Flare — Deals damage equal to total MV of other permanents.',
          ].join('\n'),
        },
      ],
      ['Forest', { typeLine: 'Basic Land — Forest', cmc: 0 }],
      ['Sol Ring', { typeLine: 'Artifact', cmc: 1 }],
      ['Human Soldier', { typeLine: 'Creature — Human Soldier', pt: '1/1', cmc: 0 }],
    ]);

    const manaCounters = {
      U: { id: 2, count: 0 },
      R: { id: 4, count: 0 },
    };

    const baseProps: UseSagaLifecycleArgs = {
      isSelf: true,
      hydrated: true,
      isActive: true,
      activePhase: Phase.FirstMain,
      playerId: 1,
      battlefieldCards: [makeCard('100', 'Sol Ring'), { ...makeCard('101', 'Human Soldier'), pt: '1/1' }],
      handCards: [{ id: '201', name: 'Forest', scryfallId: '' }],
      graveyardCards: [
        { id: '301', name: 'Forest', scryfallId: '' },
        { id: '302', name: 'Sol Ring', scryfallId: '' },
      ],
      deckCount: 40,
      manaCounters,
      lifeCounter: { id: 0, value: 40 },
      cardMetaByName: richMeta,
      onSay,
      ...cmds,
    };

    const { result, rerender } = renderHook((props: UseSagaLifecycleArgs) => useSagaLifecycle(props), {
      initialProps: baseProps,
    });

    // 1. Bath Song enters at lore 1 -> Resolve draws 2 and opens hand discard picker
    rerender({ ...baseProps, battlefieldCards: [...baseProps.battlefieldCards, makeCard('40', 'The Bath Song', 0)] });
    rerender({ ...baseProps, battlefieldCards: [...baseProps.battlefieldCards, makeCard('40', 'The Bath Song', 1)] });
    act(() => result.current.resolveSagaChapter(result.current.sagaNotices[0]));
    expect(cmds.zoneCommands.draw).toHaveBeenCalledWith(2);
    expect(result.current.sagaNotices[0].interaction).toMatchObject({ kind: 'pick_hand_card', mode: 'discard_only' });

    act(() => result.current.pickHandCard('40', '201'));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.HAND, [201], { zone: ZoneName.GRAVE });

    // Bath Song III -> adds {U}{U} and shuffles selected graveyard cards
    rerender({ ...baseProps, battlefieldCards: [...baseProps.battlefieldCards, makeCard('40', 'The Bath Song', 3)] });
    act(() => result.current.resolveSagaChapter(result.current.sagaNotices[0]));
    expect(cmds.counterCommands.increment).toHaveBeenCalledWith(2, 2);
    act(() => result.current.shuffleGraveyardSelection('40', ['302']));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.GRAVE, [302], { zone: ZoneName.DECK, index: 'end' });
    expect(cmds.zoneCommands.shuffleLibrary).toHaveBeenCalled();

    // 2. Mending of Dominaria III -> returns Forest to TABLE, moves Sol Ring to DECK, shuffles
    rerender({
      ...baseProps,
      battlefieldCards: [...baseProps.battlefieldCards, makeCard('41', 'The Mending of Dominaria', 0)],
    });
    rerender({
      ...baseProps,
      battlefieldCards: [...baseProps.battlefieldCards, makeCard('41', 'The Mending of Dominaria', 3)],
    });
    const mendingNotice = result.current.sagaNotices.find((n) => n.cardId === '41')!;
    act(() => result.current.resolveSagaChapter(mendingNotice));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.GRAVE, [301], { zone: ZoneName.TABLE, index: 'end' });
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.GRAVE, [302], { zone: ZoneName.DECK, index: 'end' });

    // 3. First Iroan Games II -> +3/+3 counters on Human Soldier -> 4/4
    rerender({
      ...baseProps,
      battlefieldCards: [...baseProps.battlefieldCards, makeCard('42', 'The First Iroan Games', 0)],
    });
    rerender({
      ...baseProps,
      battlefieldCards: [...baseProps.battlefieldCards, makeCard('42', 'The First Iroan Games', 2)],
    });
    const iroan2 = result.current.sagaNotices.find((n) => n.cardId === '42')!;
    act(() => result.current.resolveSagaChapter(iroan2));
    act(() => result.current.pickBattlefieldCards('42', ['101']));
    expect(cmds.cardCommands.setPT).toHaveBeenCalledWith([{ cardId: 101, pt: '4/4' }]);
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([{ cardId: 101, counterId: 1, value: 3 }]);

    // 4. Bahamut IV Mega Flare -> computes MV of other permanents (Sol Ring=1) and announces
    rerender({
      ...baseProps,
      battlefieldCards: [makeCard('100', 'Sol Ring'), makeCard('43', 'Summon: Bahamut', 0)],
    });
    rerender({
      ...baseProps,
      battlefieldCards: [makeCard('100', 'Sol Ring'), makeCard('43', 'Summon: Bahamut', 4)],
    });
    const bahamut4 = result.current.sagaNotices.find((n) => n.cardId === '43')!;
    act(() => result.current.resolveSagaChapter(bahamut4));
    expect(onSay).toHaveBeenCalledWith('Mega Flare (Summon: Bahamut IV) deals 1 damage to each opponent!');

    // 5. Smaug leaves battlefield -> offers 14 Treasure tokens
    rerender({ ...baseProps, battlefieldCards: [makeCard('99', 'Smaug')] });
    rerender({ ...baseProps, battlefieldCards: [] });
    const smaugNotice = result.current.sagaNotices.find((n) => n.isSmaugDeath);
    expect(smaugNotice).toBeDefined();
    vi.mocked(cmds.cardCommands.createToken).mockClear();
    act(() => result.current.resolveSagaChapter(smaugNotice!));
    expect(cmds.cardCommands.createToken).toHaveBeenCalledTimes(14);
  });
});
