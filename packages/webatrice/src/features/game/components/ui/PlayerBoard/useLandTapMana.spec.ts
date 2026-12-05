import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BattlefieldCardViewModel, ManaSymbol, PlayerCounterCommands } from './playerBoard.types';
import type { SeatCardMeta } from './useSeatCardMetadata';
import { useLandTapMana } from './useLandTapMana';

const MANA_COUNTERS: Partial<Record<ManaSymbol, { id: number; count: number }>> = {
  W: { id: 1, count: 0 },
  U: { id: 2, count: 0 },
  B: { id: 3, count: 0 },
  R: { id: 4, count: 0 },
  G: { id: 5, count: 0 },
  C: { id: 6, count: 0 },
};

function makeCard(id: string, name: string, extra: Partial<BattlefieldCardViewModel> = {}): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    slot: { row: 2, col: 0 },
    subSlot: 0,
    tapped: false,
    ...extra,
  };
}

function makeCounterCommands() {
  return {
    increment: vi.fn(),
    set: vi.fn(),
    setCardCounters: vi.fn(),
    flipCoin: vi.fn(),
  } as unknown as PlayerCounterCommands;
}

describe('useLandTapMana', () => {
  const forestMeta: SeatCardMeta = { typeLine: 'Basic Land — Forest' };
  const fountainMeta: SeatCardMeta = { typeLine: 'Land — Plains Island' };
  const bearMeta: SeatCardMeta = { typeLine: 'Creature — Bear', manaCost: '{1}{G}' };
  const reliquaryMeta: SeatCardMeta = { typeLine: 'Land', text: '{T}: Add {C}.', producedMana: ['C'] };

  const cardMetaByName = new Map<string, SeatCardMeta>([
    ['Forest', forestMeta],
    ['Hallowed Fountain', fountainMeta],
    ['Grizzly Bears', bearMeta],
    ['Reliquary Tower', reliquaryMeta],
  ]);

  it('immediately increments the mana pool for single-color and colorless lands', () => {
    const counterCommands = makeCounterCommands();
    const { result } = renderHook(() => useLandTapMana({
      isSelf: true,
      manaCounters: MANA_COUNTERS,
      counterCommands,
      landManaContext: { cardMetaByName, ownBattlefield: [] },
    }));

    act(() => {
      result.current.onTapCards([
        makeCard('1', 'Forest'),
        makeCard('2', 'Forest'),
        makeCard('3', 'Reliquary Tower'),
        makeCard('4', 'Grizzly Bears'),
      ]);
    });

    expect(counterCommands.increment).toHaveBeenCalledWith(5, 2);
    expect(counterCommands.increment).toHaveBeenCalledWith(6, 1);
    expect(counterCommands.increment).toHaveBeenCalledTimes(2);
    expect(result.current.activeManaChoice).toBeNull();
  });

  it('queues multi-color lands for player choice and increments on selection', () => {
    const counterCommands = makeCounterCommands();
    const { result } = renderHook(() => useLandTapMana({
      isSelf: true,
      manaCounters: MANA_COUNTERS,
      counterCommands,
      landManaContext: { cardMetaByName, ownBattlefield: [] },
    }));

    act(() => {
      result.current.onTapCards([
        makeCard('10', 'Hallowed Fountain'),
        makeCard('11', 'Hallowed Fountain'),
      ]);
    });

    expect(counterCommands.increment).not.toHaveBeenCalled();
    expect(result.current.pendingManaChoiceCount).toBe(2);
    expect(result.current.activeManaChoice).toEqual({
      cardId: '10',
      cardName: 'Hallowed Fountain',
      options: ['W', 'U'],
      amount: 1,
    });

    act(() => result.current.chooseManaColor('U'));
    expect(counterCommands.increment).toHaveBeenCalledWith(2, 1);
    expect(result.current.pendingManaChoiceCount).toBe(1);

    act(() => result.current.dismissManaChoice());
    expect(result.current.activeManaChoice).toBeNull();
    expect(counterCommands.increment).toHaveBeenCalledTimes(1);
  });

  it('does nothing for opponent seats', () => {
    const counterCommands = makeCounterCommands();
    const { result } = renderHook(() => useLandTapMana({
      isSelf: false,
      manaCounters: MANA_COUNTERS,
      counterCommands,
      landManaContext: { cardMetaByName, ownBattlefield: [] },
    }));

    act(() => {
      result.current.onTapCards([makeCard('1', 'Forest'), makeCard('2', 'Hallowed Fountain')]);
    });

    expect(counterCommands.increment).not.toHaveBeenCalled();
    expect(result.current.activeManaChoice).toBeNull();
  });

  it('adds multi-mana for Sol Ring, all colors for Bloom Tender, and X chosen mana for Sanctum Weaver', () => {
    const solRing: SeatCardMeta = { typeLine: 'Artifact', manaCost: '{1}', text: '{T}: Add {C}{C}.' };
    const bloom: SeatCardMeta = {
      typeLine: 'Creature — Elf Druid',
      manaCost: '{1}{G}',
      colors: ['G'],
      text: '{T}: For each color among permanents you control, add one mana of that color.',
    };
    const weaver: SeatCardMeta = {
      typeLine: 'Enchantment Creature — Dryad',
      manaCost: '{1}{G}',
      colors: ['G'],
      text: '{T}: Add X mana of any one color, where X is the number of enchantments you control.',
    };
    const saga: SeatCardMeta = {
      typeLine: 'Enchantment — Saga',
      manaCost: '{2}{W}{U}',
      colors: ['W', 'U'],
    };
    const meta = new Map<string, SeatCardMeta>([
      ['Sol Ring', solRing],
      ['Bloom Tender', bloom],
      ['Sanctum Weaver', weaver],
      ['Test Saga', saga],
    ]);
    const ownBattlefield = [
      makeCard('1', 'Sol Ring'),
      makeCard('2', 'Bloom Tender'),
      makeCard('3', 'Sanctum Weaver'),
      makeCard('4', 'Test Saga'),
    ];
    const counterCommands = makeCounterCommands();
    const { result } = renderHook(() => useLandTapMana({
      isSelf: true,
      manaCounters: MANA_COUNTERS,
      counterCommands,
      landManaContext: { cardMetaByName: meta, ownBattlefield },
    }));

    act(() => {
      result.current.onTapCards([
        makeCard('1', 'Sol Ring'),
        makeCard('2', 'Bloom Tender'),
        makeCard('3', 'Sanctum Weaver'),
      ]);
    });

    // Sol Ring (+2 C) and Bloom Tender (+1 W, +1 U, +1 G) apply immediately
    expect(counterCommands.increment).toHaveBeenCalledWith(6, 2);
    expect(counterCommands.increment).toHaveBeenCalledWith(1, 1);
    expect(counterCommands.increment).toHaveBeenCalledWith(2, 1);
    expect(counterCommands.increment).toHaveBeenCalledWith(5, 1);

    // Sanctum Weaver prompts with amount=2 (Sanctum Weaver + Test Saga)
    expect(result.current.activeManaChoice).toEqual({
      cardId: '3',
      cardName: 'Sanctum Weaver',
      options: ['W', 'U', 'B', 'R', 'G'],
      amount: 2,
    });

    act(() => result.current.chooseManaColor('R'));
    expect(counterCommands.increment).toHaveBeenCalledWith(4, 2);
    expect(result.current.activeManaChoice).toBeNull();
  });
});
