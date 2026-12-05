import { act, renderHook } from '@testing-library/react';
import { ZoneName } from '@cockatrice/sockatrice';
import { describe, expect, it, vi } from 'vitest';

import { CANONICAL_PLUS_ONE_COUNTER_ID, CHARGE_COUNTER_ID, PLUS_ONE_COUNTER_ID } from '../SeatCard/counterRules';
import { configureClientRules, resetClientRules } from '../SeatCard/clientCardRules';
import { LORE_COUNTER_ID } from '../SeatCard/sagaRules';
import type {
  BattlefieldCardViewModel,
  PlayerCardCommands,
  PlayerCounterCommands,
  PlayerZoneCommands,
} from './playerBoard.types';
import { useCounterManipulation, type UseCounterManipulationArgs } from './useCounterManipulation';
import type { SeatCardMeta } from './useSeatCardMetadata';

function makeCard(
  id: string,
  name: string,
  counters: { id: number; value: number; counterType?: string }[] = [],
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

describe('useCounterManipulation', () => {
  const cardMetaByName = new Map<string, SeatCardMeta>([
    ['Power Conduit', { typeLine: 'Artifact' }],
    ['Goldberry, River-Daughter', { typeLine: 'Legendary Creature — Nymph', pt: '1/3' }],
    ['Hex Parasite', { typeLine: 'Artifact Creature — Phyrexian Insect', pt: '1/1' }],
    ['Thrull Parasite', { typeLine: 'Creature — Thrull', pt: '1/1' }],
    ['O\'aka, Traveling Merchant', { typeLine: 'Legendary Creature — Human Citizen', pt: '2/2' }],
    ['Satsuki, the Living Lore', { typeLine: 'Legendary Creature — Human Druid', pt: '1/3' }],
    ['Scholar of New Horizons', { typeLine: 'Creature — Human Scout', pt: '1/1' }],
    ['Sigurd, Jarl of Ravensthorpe', { typeLine: 'Legendary Creature — Human Warrior', pt: '3/3' }],
    ['Xavier Sal, Infested Captain', { typeLine: 'Legendary Creature — Human Fungus Pirate', pt: '3/3' }],
    ['The Eldest Reborn', { typeLine: 'Enchantment — Saga' }],
    ['The Bath Song', { typeLine: 'Enchantment — Saga' }],
    ['Wraith', { typeLine: 'Creature — Wraith', pt: '3/3' }],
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
        setTapped: vi.fn(),
        setPT: vi.fn(),
        setAnnotation: vi.fn(),
        clone: vi.fn(),
        createToken: vi.fn(),
      } as unknown as PlayerCardCommands,
    };
  }

  it('handles Scholar ETB, Satsuki lore + death trigger, and Sigurd lore-gain trigger', () => {
    const cmds = makeCommands();
    const baseProps: UseCounterManipulationArgs = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [
        makeCard('1', 'Satsuki, the Living Lore'),
        makeCard('2', 'Sigurd, Jarl of Ravensthorpe'),
        makeCard('10', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 1 }]),
      ],
      cardMetaByName,
      ...cmds,
    };

    const { result, rerender } = renderHook(
      (props: UseCounterManipulationArgs) => useCounterManipulation(props),
      { initialProps: baseProps },
    );

    // 1. Scholar of New Horizons enters -> gets +1/+1 counter and 2/2 P/T
    rerender({
      ...baseProps,
      battlefieldCards: [...baseProps.battlefieldCards, makeCard('3', 'Scholar of New Horizons')],
    });
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 3, counterId: PLUS_ONE_COUNTER_ID, value: 1 },
    ]);
    expect(cmds.cardCommands.setPT).toHaveBeenCalledWith([{ cardId: 3, pt: '2/2' }]);

    // 2. Satsuki {T} -> taps Satsuki and adds +1 lore to all Sagas
    vi.mocked(cmds.counterCommands.setCardCounters).mockClear();
    act(() => result.current.activateCounterAbility(baseProps.battlefieldCards[0], 'satsuki_lore'));
    expect(cmds.cardCommands.setTapped).toHaveBeenCalledWith([1], true);
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 2 },
    ]);

    // 3. Server echoes lore=2 on The Eldest Reborn -> Sigurd triggers +1/+1 counter prompt
    rerender({
      ...baseProps,
      battlefieldCards: [
        makeCard('1', 'Satsuki, the Living Lore'),
        makeCard('2', 'Sigurd, Jarl of Ravensthorpe'),
        makeCard('10', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 2 }]),
        makeCard('3', 'Scholar of New Horizons', [{ id: PLUS_ONE_COUNTER_ID, value: 1 }], '2/2'),
      ],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'sigurd_trigger', sagaName: 'The Eldest Reborn' });
    act(() => result.current.pickSigurdTriggerCreature('3'));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 3, counterId: PLUS_ONE_COUNTER_ID, value: 2 },
    ]);
    expect(cmds.cardCommands.setPT).toHaveBeenCalledWith([{ cardId: 3, pt: '3/3' }]);

    // 4. Satsuki dies (leaves board to graveyard) -> offers return Saga from GY to hand
    rerender({
      ...baseProps,
      battlefieldCards: [makeCard('2', 'Sigurd, Jarl of Ravensthorpe')],
      graveyardCards: [
        { id: '1', name: 'Satsuki, the Living Lore', scryfallId: '' },
        { id: '99', name: 'The Bath Song', scryfallId: '' },
      ],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'satsuki_death' });
    act(() => result.current.pickSatsukiReturn('graveyard', '99'));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.GRAVE, [99], { zone: ZoneName.HAND });
  });

  it('handles Power Conduit, Goldberry pull/push, Hex/Thrull Parasite, O\'aka, Scholar, and Xavier Sal', () => {
    const cmds = makeCommands();
    const openZoneView = vi.fn();
    const onSay = vi.fn();
    const props: UseCounterManipulationArgs = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [
        makeCard('1', 'Power Conduit'),
        makeCard('2', 'Goldberry, River-Daughter', [{ id: LORE_COUNTER_ID, value: 1 }]),
        makeCard('3', 'Hex Parasite', [], '1/1'),
        makeCard('4', 'Thrull Parasite', [], '1/1'),
        makeCard('5', 'O\'aka, Traveling Merchant', [], '2/2'),
        makeCard('6', 'Scholar of New Horizons', [{ id: PLUS_ONE_COUNTER_ID, value: 1 }], '2/2'),
        makeCard('7', 'Xavier Sal, Infested Captain', [], '3/3'),
        makeCard('10', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 2 }]),
        makeCard('11', 'Wraith', [], '3/3'),
      ],
      manaCounters: { U: { id: 2, count: 2 }, B: { id: 3, count: 1 } },
      lifeCounter: { id: 0, value: 40 },
      cardMetaByName,
      openZoneView,
      onSay,
      ...cmds,
    };

    const { result } = renderHook(() => useCounterManipulation(props));

    // Power Conduit: remove lore from Saga -> charge counter on Power Conduit
    act(() => result.current.activateCounterAbility(props.battlefieldCards[0], 'power_conduit'));
    act(() => result.current.pickPowerConduitSource('1', '10', LORE_COUNTER_ID));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 1 },
    ]);
    expect(result.current.activePrompt).toMatchObject({ kind: 'power_conduit_dest' });
    act(() => result.current.pickPowerConduitDest('1', 'charge'));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 1, counterId: CHARGE_COUNTER_ID, value: 1 },
    ]);

    // Goldberry push: move lore from Goldberry to Saga, spend {U}, draw 1
    act(() => result.current.activateCounterAbility(props.battlefieldCards[1], 'goldberry_push'));
    act(() => result.current.pickGoldberryPush('2', '10', [LORE_COUNTER_ID]));
    expect(cmds.counterCommands.increment).toHaveBeenCalledWith(2, -1);
    expect(cmds.zoneCommands.draw).toHaveBeenCalledWith(1);

    // Hex Parasite: pay 2 life, remove 2 lore from Saga -> Hex gets +2/+0 -> 3/1
    act(() => result.current.activateCounterAbility(props.battlefieldCards[2], 'hex_parasite'));
    act(() => result.current.confirmHexParasite('3', '10', LORE_COUNTER_ID, 2, true));
    expect(cmds.counterCommands.increment).toHaveBeenCalledWith(0, -2);
    expect(cmds.cardCommands.setPT).toHaveBeenCalledWith([{ cardId: 3, pt: '3/1' }]);

    // O'aka: remove counter -> draw 1
    vi.mocked(cmds.zoneCommands.draw).mockClear();
    act(() => result.current.activateCounterAbility(props.battlefieldCards[4], 'oaka_draw'));
    act(() => result.current.pickOakaDraw('5', '10', LORE_COUNTER_ID));
    expect(cmds.zoneCommands.draw).toHaveBeenCalledWith(1);

    // Scholar search: remove counter -> opens library view
    act(() => result.current.activateCounterAbility(props.battlefieldCards[5], 'scholar_search'));
    act(() => result.current.pickScholarSearch('6', '6', PLUS_ONE_COUNTER_ID));
    expect(openZoneView).toHaveBeenCalledWith({ playerId: 1, zoneName: ZoneName.DECK });

    // Xavier Sal Populate: remove counter -> clone Wraith token
    act(() => result.current.activateCounterAbility(props.battlefieldCards[6], 'xavier_populate'));
    act(() => result.current.pickXavierPopulateSource('7', '10', LORE_COUNTER_ID));
    act(() => result.current.pickXavierPopulateCopy('11'));
    expect(cmds.cardCommands.clone).toHaveBeenCalledWith(expect.objectContaining({ name: 'Wraith', pt: '3/3' }));

    // Xavier Sal Proliferate: sacrifice Wraith -> proliferate Saga + Scholar
    act(() => result.current.activateCounterAbility(props.battlefieldCards[6], 'xavier_proliferate'));
    act(() => result.current.pickXavierProliferateSacrifice('7', '11'));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.TABLE, [11], { zone: ZoneName.GRAVE });
    expect(result.current.activePrompt).toMatchObject({ kind: 'proliferate' });
    act(() => result.current.confirmProliferate(['10', '6'], { sourceName: 'Xavier Sal, Infested Captain' }));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 6, counterId: PLUS_ONE_COUNTER_ID, value: 2 },
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 3 },
    ]);
  });

  it('auto-offers Clockspinning (with Buyback) and Ripples of Potential (Proliferate -> Phase Out) on stack', () => {
    const cmds = makeCommands();
    const baseProps: UseCounterManipulationArgs = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [
        makeCard('10', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 2 }]),
      ],
      stackCards: [],
      cardMetaByName,
      ...cmds,
    };

    const { result, rerender } = renderHook(
      (props: UseCounterManipulationArgs) => useCounterManipulation(props),
      { initialProps: baseProps },
    );

    // Clockspinning arrives on stack -> remove 1 lore + Buyback to hand
    rerender({
      ...baseProps,
      stackCards: [{ id: '50', name: 'Clockspinning', scryfallId: '' }],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'clockspinning', stackCardId: '50' });
    act(() => result.current.confirmClockspinning('50', '10', LORE_COUNTER_ID, -1, true));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 10, counterId: LORE_COUNTER_ID, value: 1 },
    ]);
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.STACK, [50], { zone: ZoneName.HAND });

    // Ripples of Potential arrives on stack -> Proliferate -> Phase Out -> move to grave
    rerender({
      ...baseProps,
      stackCards: [{ id: '51', name: 'Ripples of Potential', scryfallId: '' }],
    });
    expect(result.current.activePrompt).toMatchObject({
      kind: 'proliferate',
      fromStackCardId: '51',
      phaseOutAfter: true,
    });
    act(() =>
      result.current.confirmProliferate(['10'], {
        fromStackCardId: '51',
        phaseOutAfter: true,
        sourceName: 'Ripples of Potential',
      }));
    expect(result.current.activePrompt).toMatchObject({ kind: 'ripples_phase_out', candidateIds: ['10'] });

    act(() => result.current.confirmRipplesPhaseOut('51', ['10']));
    expect(cmds.cardCommands.setAnnotation).toHaveBeenCalledWith(10, 'Phased out');
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.STACK, [51], { zone: ZoneName.GRAVE });
  });

  it('opens interactive prompts when tapping O\'aka, Power Conduit, Thrull, Scholar, Satsuki, Goldberry, and Xavier Sal', () => {
    const cmds = makeCommands();
    const oaka = makeCard('20', 'O\'aka, Traveling Merchant');
    const conduit = makeCard('21', 'Power Conduit');
    const thrull = makeCard('22', 'Thrull Parasite');
    const scholar = makeCard('23', 'Scholar of New Horizons');
    const satsuki = makeCard('24', 'Satsuki, the Living Lore');
    const goldberry = makeCard('25', 'Goldberry, River-Daughter');
    const xavier = makeCard('26', 'Xavier Sal, Infested Captain');
    const hex = makeCard('27', 'Hex Parasite');
    const saga = makeCard('30', 'The Eldest Reborn', [{ id: LORE_COUNTER_ID, value: 1 }]);

    const props: UseCounterManipulationArgs = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [oaka, conduit, thrull, scholar, satsuki, goldberry, xavier, hex, saga],
      cardMetaByName,
      ...cmds,
    };

    const { result } = renderHook(() => useCounterManipulation(props));

    // O'aka tap opens oaka_draw and deduplicates repeated taps
    act(() => result.current.onTapCards([oaka]));
    act(() => result.current.onTapCards([oaka]));
    expect(result.current.activePrompt).toEqual({ kind: 'oaka_draw', sourceCardId: '20' });
    expect(result.current.pendingCount).toBe(1);
    act(() => result.current.pickOakaDraw('20', '30', LORE_COUNTER_ID));
    expect(cmds.zoneCommands.draw).toHaveBeenCalledWith(1);
    expect(result.current.activePrompt).toBeNull();

    // Hex Parasite has no {T} ability, so tapping it does nothing
    act(() => result.current.onTapCards([hex]));
    expect(result.current.activePrompt).toBeNull();

    // Power Conduit, Thrull Parasite, Scholar of New Horizons each open their picker
    act(() => result.current.onTapCards([conduit]));
    expect(result.current.activePrompt).toEqual({ kind: 'power_conduit_source', sourceCardId: '21' });
    act(() => result.current.dismissCounterPrompt());

    act(() => result.current.onTapCards([thrull]));
    expect(result.current.activePrompt).toEqual({ kind: 'thrull_remove', sourceCardId: '22' });
    act(() => result.current.dismissCounterPrompt());

    act(() => result.current.onTapCards([scholar]));
    expect(result.current.activePrompt).toEqual({ kind: 'scholar_search', sourceCardId: '23' });
    act(() => result.current.dismissCounterPrompt());

    // Satsuki opens a non-destructive confirmation prompt; confirming adds +1 lore to all Sagas
    act(() => result.current.onTapCards([satsuki]));
    expect(result.current.activePrompt).toEqual({ kind: 'satsuki_lore', sourceCardId: '24' });
    act(() => result.current.confirmSatsukiLore('24'));
    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 30, counterId: LORE_COUNTER_ID, value: 2 },
    ]);
    expect(result.current.activePrompt).toBeNull();

    // Goldberry opens chooser -> selecting Pull transitions directly to goldberry_pull
    act(() => result.current.onTapCards([goldberry]));
    expect(result.current.activePrompt).toEqual({ kind: 'goldberry_choose', sourceCardId: '25' });
    act(() => result.current.chooseTapSubAbility('goldberry_pull', '25'));
    expect(result.current.activePrompt).toEqual({ kind: 'goldberry_pull', sourceCardId: '25' });
    act(() => result.current.dismissCounterPrompt());

    // Xavier Sal opens chooser -> selecting Proliferate transitions directly to xavier_proliferate_sac
    act(() => result.current.onTapCards([xavier]));
    expect(result.current.activePrompt).toEqual({ kind: 'xavier_choose', sourceCardId: '26' });
    act(() => result.current.chooseTapSubAbility('xavier_proliferate_sac', '26'));
    expect(result.current.activePrompt).toEqual({ kind: 'xavier_proliferate_sac', sourceCardId: '26' });
  });

  it('handles Scholar of New Horizons with server canonical +1/+1 counters and Plains land search', () => {
    const cmds = makeCommands();
    const onStartLandSearch = vi.fn();
    const landMeta = new Map<string, SeatCardMeta>([
      ...cardMetaByName,
      ['Plains', { typeLine: 'Basic Land — Plains' }],
      ['Island', { typeLine: 'Basic Land — Island' }],
    ]);
    const ownPlains = makeCard('1', 'Plains');
    const scholarWithServerCounter = makeCard(
      '6',
      'Scholar of New Horizons',
      [{ id: CANONICAL_PLUS_ONE_COUNTER_ID, value: 1, counterType: '+1/+1' }],
      '2/2',
    );
    const baseProps: UseCounterManipulationArgs = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [ownPlains],
      opponentBattlefieldCards: [
        { name: 'Island', ownerPlayerId: 2 },
        { name: 'Island', ownerPlayerId: 2 },
      ],
      cardMetaByName: landMeta,
      onStartLandSearch,
      ...cmds,
    };

    const { result, rerender } = renderHook(
      (props: UseCounterManipulationArgs) => useCounterManipulation(props),
      { initialProps: baseProps },
    );

    // Entering with a server-placed canonical +1/+1 counter must NOT add a duplicate slot-1 counter or override P/T
    rerender({ ...baseProps, battlefieldCards: [ownPlains, scholarWithServerCounter] });
    expect(cmds.counterCommands.setCardCounters).not.toHaveBeenCalled();
    expect(cmds.cardCommands.setPT).not.toHaveBeenCalled();

    // Tapping Scholar opens scholar_search; picking the canonical counter removes it without overriding P/T
    // and starts a Plains search with chooseDestination=true (opponent has 2 lands vs our 1)
    act(() => result.current.onTapCards([scholarWithServerCounter]));
    expect(result.current.activePrompt).toEqual({ kind: 'scholar_search', sourceCardId: '6' });
    act(() => result.current.pickScholarSearch('6', '6', CANONICAL_PLUS_ONE_COUNTER_ID));

    expect(cmds.counterCommands.setCardCounters).toHaveBeenCalledWith([
      { cardId: 6, counterId: CANONICAL_PLUS_ONE_COUNTER_ID, value: 0 },
    ]);
    expect(cmds.cardCommands.setPT).not.toHaveBeenCalled();
    expect(onStartLandSearch).toHaveBeenCalledWith({
      sourceName: 'Scholar of New Horizons',
      subtypes: ['Plains'],
      basicOnly: false,
      toBattlefield: 1,
      toHand: 1,
      entersTapped: true,
      chooseDestination: true,
      lifeCost: 0,
      isFetchland: false,
    });

    // When no opponent controls more lands than we do, Scholar searches a Plains straight to hand
    onStartLandSearch.mockClear();
    rerender({
      ...baseProps,
      battlefieldCards: [ownPlains, makeCard('2', 'Plains'), scholarWithServerCounter],
    });
    act(() => result.current.pickScholarSearch('6', '6', CANONICAL_PLUS_ONE_COUNTER_ID));
    expect(onStartLandSearch).toHaveBeenCalledWith({
      sourceName: 'Scholar of New Horizons',
      subtypes: ['Plains'],
      basicOnly: false,
      toBattlefield: 0,
      toHand: 1,
      entersTapped: true,
      lifeCost: 0,
      isFetchland: false,
    });
  });
});

describe('useCounterManipulation with automation off', () => {
  it('opens no Goldberry or Xavier Sal prompt on tap', () => {
    const goldberry = makeCard('5', 'Goldberry, River-Daughter', [{ id: LORE_COUNTER_ID, value: 1 }]);
    const xavier = makeCard('6', 'Xavier Sal, Infested Captain', [], '3/3');
    const meta = new Map<string, SeatCardMeta>([
      ['Goldberry, River-Daughter', { typeLine: 'Legendary Creature — Nymph', pt: '1/3' }],
      ['Xavier Sal, Infested Captain', { typeLine: 'Legendary Creature — Human Fungus Pirate', pt: '3/3' }],
    ]);
    const noop = vi.fn();
    const props = {
      isSelf: true,
      hydrated: true,
      playerId: 1,
      battlefieldCards: [goldberry, xavier],
      cardMetaByName: meta,
    } as unknown as UseCounterManipulationArgs;
    try {
      configureClientRules({ gameId: 9, automateCardEffects: true, query: null });
      const on = renderHook(() => useCounterManipulation(props));
      act(() => on.result.current.onTapCards([goldberry]));
      expect(on.result.current.activePrompt).toMatchObject({ kind: 'goldberry_choose' });

      configureClientRules({ gameId: 9, automateCardEffects: false, query: null });
      const off = renderHook(() => useCounterManipulation(props));
      act(() => off.result.current.onTapCards([goldberry, xavier]));
      expect(off.result.current.activePrompt).toBeNull();
      void noop;
    } finally {
      resetClientRules();
    }
  });
});
