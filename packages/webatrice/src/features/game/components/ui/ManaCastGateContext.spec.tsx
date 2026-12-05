import { act, fireEvent, screen, within } from '@testing-library/react';
import { create } from '@bufbuild/protobuf';
import { describe, expect, it, vi } from 'vitest';

import { games } from '@cockatrice/datatrice';
import { makeCard, makeCounter, makeZoneEntry } from '@cockatrice/datatrice/testing';
import { ZoneName } from '@cockatrice/sockatrice';
import {
  Event_SetCounterSchema,
  ServerInfo_Zone_ZoneType,
  type MoveCardParams,
} from '@cockatrice/sockatrice/generated';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import {
  MANA_COUNTER_IDS,
  buildSeatGameState,
  type SeatGameSpec,
} from '../../__test-utils__/seatFixtures';
import {
  ManaCastGateProvider,
  useManaCastGate,
  useManaCastGateController,
  type ManaCastGate,
} from './ManaCastGateContext';
import type { SeatCardMeta } from './PlayerBoard/useSeatCardMetadata';

const META = new Map<string, SeatCardMeta>([
  ['Forest', { typeLine: 'Basic Land — Forest', manaCost: '' }],
  ['Llanowar Elves', { typeLine: 'Creature — Elf Druid', manaCost: '{G}' }],
  ['Cultivate', { typeLine: 'Sorcery', manaCost: '{2}{G}' }],
  ['Tom Bombadil', { typeLine: 'Legendary Creature — God Bard', manaCost: '{W}{U}{B}{R}{G}' }],
  ['Sol Ring', { typeLine: 'Artifact', manaCost: '{1}' }],
]);

function setup({
  automateCardEffects = true,
  mana = {} as Partial<Record<'w' | 'u' | 'b' | 'r' | 'g' | 'x', number>>,
  commandZoneCards = [] as Array<{ id: number; name: string }>,
  commanderTax = 0,
} = {}) {
  const spec: SeatGameSpec = {
    localPlayerId: 1,
    automateCardEffects,
    seats: [
      {
        playerId: 1,
        name: 'Alice',
        hand: [
          makeCard({ id: 10, name: 'Forest' }),
          makeCard({ id: 11, name: 'Llanowar Elves' }),
          makeCard({ id: 12, name: 'Cultivate' }),
          makeCard({ id: 13, name: 'Sol Ring' }),
        ],
        stack: [makeCard({ id: 20, name: 'Cultivate' })],
        grave: [makeCard({ id: 21, name: 'Sol Ring' })],
      },
    ],
  };

  const preloadedState = buildSeatGameState(spec);
  const p1 = preloadedState.games.games[1].players[1];
  for (const [wireName, count] of Object.entries(mana)) {
    const id = MANA_COUNTER_IDS[wireName as keyof typeof MANA_COUNTER_IDS];
    if (id != null && p1.counters[id]) {
      p1.counters[id] = makeCounter({ id, name: wireName, count: count ?? 0 });
    }
  }
  if (commandZoneCards.length > 0) {
    p1.zones.command = makeZoneEntry({
      name: 'command',
      cards: commandZoneCards.map((c) => makeCard({ id: c.id, name: c.name })),
      cardCount: commandZoneCards.length,
      type: ServerInfo_Zone_ZoneType.PublicZone,
    });
  }
  if (commanderTax > 0) {
    p1.counters[21] = makeCounter({
      id: 21,
      name: 'Tax: Tom Bombadil',
      count: commanderTax,
    });
  }

  const webClient = createMockWebClient();
  let exposedGate: ManaCastGate | null = null;
  function Probe() {
    exposedGate = useManaCastGate();
    return null;
  }

  function Harness() {
    const controller = useManaCastGateController({ gameId: 1, readOnly: false });
    return (
      <ManaCastGateProvider controller={controller}>
        <Probe />
      </ManaCastGateProvider>
    );
  }

  const utils = renderWithProviders(<Harness />, { preloadedState, webClient });
  act(() => {
    exposedGate!.registerCardMeta(META);
  });

  return {
    ...utils,
    gate: () => exposedGate!,
    incCounter: vi.mocked(webClient.request.game.incCounter),
  };
}

function move(overrides: Partial<MoveCardParams> = {}): MoveCardParams {
  return {
    startPlayerId: 1,
    startZone: ZoneName.HAND,
    cardsToMove: { card: [{ cardId: 11 }] },
    targetPlayerId: 1,
    targetZone: ZoneName.STACK,
    x: -1,
    y: 0,
    ...overrides,
  } as MoveCardParams;
}

describe('ManaCastGateContext', () => {
  it('passes through without gating when automateCardEffects is off', () => {
    const { gate, incCounter } = setup({ automateCardEffects: false });
    const commit = vi.fn();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 11 }] } }), commit));

    expect(commit).toHaveBeenCalledOnce();
    expect(incCounter).not.toHaveBeenCalled();
    expect(screen.queryByTestId('cast-mana-dialog')).not.toBeInTheDocument();
  });

  it('passes lands, stack resolutions, graveyard moves, and face-down plays through without charging mana', () => {
    const { gate, incCounter } = setup({ automateCardEffects: true });
    const commit = vi.fn();

    act(() => {
      gate().gateMove(move({ cardsToMove: { card: [{ cardId: 10 }] }, targetZone: ZoneName.TABLE }), commit);
      gate().gateMove(move({ startZone: ZoneName.STACK, cardsToMove: { card: [{ cardId: 20 }] }, targetZone: ZoneName.TABLE }), commit);
      gate().gateMove(move({ startZone: ZoneName.GRAVE, cardsToMove: { card: [{ cardId: 21 }] }, targetZone: ZoneName.TABLE }), commit);
      gate().gateMove(move({ cardsToMove: { card: [{ cardId: 11, faceDown: true }] }, targetZone: ZoneName.TABLE }), commit);
    });

    expect(commit).toHaveBeenCalledTimes(4);
    expect(incCounter).not.toHaveBeenCalled();
    expect(screen.queryByTestId('cast-mana-dialog')).not.toBeInTheDocument();
  });

  it('auto-deducts exact unambiguous mana and commits immediately', () => {
    const { gate, incCounter, store } = setup({ mana: { g: 2, u: 1 } });
    const commit = vi.fn();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 11 }] } }), commit));

    expect(commit).toHaveBeenCalledOnce();
    expect(incCounter).toHaveBeenCalledWith(1, { counterId: MANA_COUNTER_IDS.g, delta: -1 }, expect.any(Object));
    expect(store.getState().games.games[1].players[1].counters[MANA_COUNTER_IDS.g].count).toBe(1);
    expect(screen.queryByTestId('cast-mana-dialog')).not.toBeInTheDocument();
  });

  it('blocks insufficient mana, supports Cancel and Cast anyway (Free) override', () => {
    const { gate, incCounter } = setup({ mana: { u: 2 } });
    const commit = vi.fn();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 11 }] } }), commit));

    expect(commit).not.toHaveBeenCalled();
    expect(screen.getByTestId('cast-mana-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'CastManaDialog.cancel' })[0]);
    expect(commit).not.toHaveBeenCalled();
    expect(screen.queryByTestId('cast-mana-dialog')).not.toBeInTheDocument();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 11 }] } }), commit));
    fireEvent.click(screen.getByRole('button', { name: 'CastManaDialog.castFree' }));
    expect(commit).toHaveBeenCalledOnce();
    expect(incCounter).not.toHaveBeenCalled();
  });

  it('opens CastManaDialog for ambiguous generic mana and subtracts the user selection on confirm', () => {
    const { gate, incCounter, store } = setup({ mana: { g: 2, w: 1, u: 1 } });
    const commit = vi.fn();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 12 }] } }), commit));

    expect(commit).not.toHaveBeenCalled();
    expect(screen.getByTestId('cast-mana-dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'CastManaDialog.payAndCast' }));

    expect(commit).toHaveBeenCalledOnce();
    expect(incCounter).toHaveBeenCalled();
    const counters = store.getState().games.games[1].players[1].counters;
    const remainingTotal =
      counters[MANA_COUNTER_IDS.g].count
      + counters[MANA_COUNTER_IDS.w].count
      + counters[MANA_COUNTER_IDS.u].count;
    expect(remainingTotal).toBe(1);
  });

  it('updates live when mana counters increase while CastManaDialog is open', () => {
    const { gate, store } = setup({ mana: { g: 1 } });
    const commit = vi.fn();

    act(() => gate().gateMove(move({ cardsToMove: { card: [{ cardId: 12 }] } }), commit));
    expect(within(screen.getByTestId('cast-mana-dialog')).getByRole('status')).toHaveTextContent(
      'CastManaDialog.insufficientShortfall',
    );

    act(() => {
      store.dispatch(games.Actions.counterSet({
        gameId: 1,
        playerId: 1,
        data: create(Event_SetCounterSchema, { counterId: MANA_COUNTER_IDS.g, value: 3 }),
      }));
    });

    expect(within(screen.getByTestId('cast-mana-dialog')).getByRole('status')).toHaveTextContent('CastManaDialog.ready');
    fireEvent.click(screen.getByRole('button', { name: 'CastManaDialog.payAndCast' }));
    expect(commit).toHaveBeenCalledOnce();
    expect(store.getState().games.games[1].players[1].counters[MANA_COUNTER_IDS.g].count).toBe(0);
  });

  it('applies commander tax when casting from a custom command zone', () => {
    const { gate } = setup({
      mana: { w: 1, u: 1, b: 1, r: 1, g: 1 },
      commandZoneCards: [{ id: 99, name: 'Tom Bombadil' }],
      commanderTax: 2,
    });
    const commit = vi.fn();

    act(() => {
      gate().gateMove(
        move({ startZone: 'command', cardsToMove: { card: [{ cardId: 99 }] }, targetZone: ZoneName.STACK }),
        commit,
      );
    });

    expect(commit).not.toHaveBeenCalled();
    expect(screen.getByTestId('cast-mana-dialog')).toBeInTheDocument();
    expect(screen.getByText('CastManaDialog.commanderTax')).toBeInTheDocument();
  });
});
