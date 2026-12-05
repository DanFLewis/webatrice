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
      } as unknown as PlayerZoneCommands,
      cardCommands: {
        createToken: vi.fn(),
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
});
