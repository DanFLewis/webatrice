import { screen } from '@testing-library/react';
import { create } from '@bufbuild/protobuf';
import { ServerInfo_CardSchema, ServerInfo_CardCounterSchema } from '@cockatrice/sockatrice/generated';
import { makeZoneEntry } from '@cockatrice/datatrice/testing';

import { renderWithProviders } from '../../../../../__test-utils__';
import { renderSeatCell, type SeatGameSpec } from '../../../__test-utils__/seatFixtures';
import {
  MechanicIndicatorChips,
  deriveMechanicIndicators,
  ringBearerFrom,
} from './MechanicIndicators';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const RING = {
  name: 'The Ring',
  annotation: 'Ring level 2. Ring-bearer: Frodo, Hobbit. Your Ring-bearer is legendary.',
  counterList: [{ counterType: 'level', value: 2 }],
};
const DUNGEON = {
  name: 'Lost Mine',
  annotation: 'Cave Entrance',
  counterList: [{ counterType: 'room', value: 3 }],
};

describe('deriveMechanicIndicators', () => {
  it('finds the ring level, the bearer and the dungeon room by counter, not by name', () => {
    const model = deriveMechanicIndicators([{ ...RING, name: 'Anything' }, DUNGEON]);
    expect(model.ring).toMatchObject({ level: 2, bearer: 'Frodo, Hobbit' });
    expect(model.dungeon).toMatchObject({ name: 'Lost Mine', room: 3 });
  });

  it('yields nothing for a command zone of ordinary cards or a zero counter', () => {
    expect(deriveMechanicIndicators([{ name: 'Commander' }])).toEqual({});
    expect(deriveMechanicIndicators([{ name: 'x', counterList: [{ counterType: 'level', value: 0 }] }])).toEqual({});
  });

  it('reads the bearer from the annotation and ignores "none"', () => {
    expect(ringBearerFrom('Ring level 1. Ring-bearer: none. More.')).toBeUndefined();
    expect(ringBearerFrom('Ring-bearer: Sam.')).toBe('Sam');
    expect(ringBearerFrom(undefined)).toBeUndefined();
  });
});

describe('MechanicIndicatorChips', () => {
  it('renders nothing for an empty model', () => {
    renderWithProviders(<MechanicIndicatorChips model={{}} />);
    expect(screen.queryByRole('group', { name: 'Ring and dungeon progress' })).not.toBeInTheDocument();
  });

  it('shows the ring level without a bearer chip when no bearer is named', () => {
    renderWithProviders(<MechanicIndicatorChips model={{ ring: { level: 1, detail: '' } }} />);
    expect(screen.getByTestId('seat-ring-level')).toHaveTextContent('Ring 1');
    expect(screen.queryByTestId('seat-ring-bearer')).not.toBeInTheDocument();
    expect(screen.queryByTestId('seat-dungeon-room')).not.toBeInTheDocument();
  });

  it('shows ring level, bearer and dungeon room together', () => {
    renderWithProviders(<MechanicIndicatorChips model={deriveMechanicIndicators([RING, DUNGEON])} />);
    expect(screen.getByTestId('seat-ring-level')).toHaveTextContent('Ring 2');
    expect(screen.getByTestId('seat-ring-bearer')).toHaveTextContent('Bearer: Frodo, Hobbit');
    expect(screen.getByTestId('seat-dungeon-room')).toHaveTextContent('Room 3');
  });
});

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [{ playerId: 1, name: 'Alice' }, { playerId: 2, name: 'Bob' }],
};

function withCommandZone(seatId: number) {
  const card = create(ServerInfo_CardSchema, {
    id: 5, name: RING.name, annotation: RING.annotation,
    counterList: [create(ServerInfo_CardCounterSchema, { id: 1, counterType: 'level', value: 2 })],
  });
  return renderSeatCell(SPEC, seatId, {
    mutateState: (state) => {
      state.games.games[1].players[1].zones.command = makeZoneEntry({ name: 'command', cards: [card] });
    },
  });
}

describe('MechanicIndicators in the seat', () => {
  it('shows the indicators on the seat that owns the command-zone tokens only', () => {
    withCommandZone(1);
    expect(screen.getByTestId('seat-ring-level')).toBeInTheDocument();
  });

  it('shows nothing on a seat without them', () => {
    withCommandZone(2);
    expect(screen.queryByTestId('seat-ring-level')).not.toBeInTheDocument();
  });
});
