import { useEffect } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { ZoneName } from '@cockatrice/sockatrice';
import { makeCard } from '@cockatrice/datatrice/testing';

import { createMockWebClient, renderWithProviders } from '../../../../../__test-utils__';
import { lookupCard } from '../../../../../services/cards/catalog/lookup';
import { buildSeatGameState, cardEl, type SeatGameSpec } from '../../../__test-utils__/seatFixtures';
import type { GameDialogs } from '../../../hooks/dialogs/gameDialogs.types';
import { GameIdProvider } from '../GameIdContext';
import {
  ClientStackResolverProvider,
  useClientStackResolver,
  type ClientStackResolverFn,
} from '../ClientStackResolverContext';
import SharedStackPanel from './SharedStackPanel';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const WRATH = makeCard({ id: 50, name: 'Wrath of God' });
const COUNTERSPELL = makeCard({ id: 60, name: 'Counterspell' });
const BEAR = makeCard({ id: 51, name: 'Grizzly Bears' });

const found = (name: string, typeLine: string, extra: Record<string, unknown> = {}) =>
  ({ found: true, source: 'scryfall', name, typeLine, printings: [], ...extra }) as Awaited<ReturnType<typeof lookupCard>>;

afterEach(() => {
  vi.mocked(lookupCard).mockImplementation(async (name: string) =>
    ({ found: false, source: 'unknown', name, printings: [] }) as Awaited<ReturnType<typeof lookupCard>>);
});

function RegisterClientResolver({ resolver }: { resolver: ClientStackResolverFn }) {
  const { registerResolver } = useClientStackResolver();
  useEffect(() => registerResolver(resolver), [registerResolver, resolver]);
  return null;
}

function renderStack(
  spec: SeatGameSpec,
  {
    stackOrder,
    openSeatCardMenu,
    clientResolver,
  }: {
    stackOrder?: { playerId: number; cardId: number }[];
    openSeatCardMenu?: GameDialogs['openSeatCardMenu'];
    clientResolver?: ClientStackResolverFn;
  } = {},
) {
  const preloadedState = buildSeatGameState(spec);
  if (stackOrder) {
    preloadedState.games.games[1].stackOrder = stackOrder;
  }
  const webClient = createMockWebClient();
  const utils = renderWithProviders(
    <GameIdProvider value={1}>
      <ClientStackResolverProvider>
        {clientResolver && <RegisterClientResolver resolver={clientResolver} />}
        <SharedStackPanel />
      </ClientStackResolverProvider>
    </GameIdProvider>,
    {
      preloadedState,
      webClient,
      cardVisualState: { canActFor: (id) => Boolean(spec.judge) || id === spec.localPlayerId },
      gameDialogs: openSeatCardMenu ? { openSeatCardMenu } : undefined,
    },
  );
  return { ...utils, game: webClient.request.game };
}

describe('SharedStackPanel', () => {
  it('renders nothing when no player has cards on the stack', () => {
    renderStack({
      localPlayerId: 1,
      seats: [
        { playerId: 1, name: 'Alex' },
        { playerId: 2, name: 'Kess' },
      ],
    });
    expect(screen.queryByTestId('shared-stack')).not.toBeInTheDocument();
  });

  it('shows all players\' spells in cross-player LIFO order and resolves the top own spell via Forge when automated', async () => {
    vi.mocked(lookupCard).mockImplementation(async (name: string) =>
      name === 'Wrath of God' ? found(name, 'Sorcery') : found(name, 'Instant'));
    const { game } = renderStack(
      {
        localPlayerId: 1,
        automateCardEffects: true,
        seats: [
          { playerId: 1, name: 'Alex', stack: [WRATH] },
          { playerId: 2, name: 'Kess', stack: [COUNTERSPELL] },
        ],
      },
      {
        stackOrder: [
          { playerId: 2, cardId: COUNTERSPELL.id },
          { playerId: 1, cardId: WRATH.id },
        ],
      },
    );
    await waitFor(() => expect(lookupCard).toHaveBeenCalledWith('Wrath of God'));
    await act(async () => {});

    const cards = screen.getByTestId('shared-stack').querySelectorAll('[data-card][data-zone="stack"]');
    expect(Array.from(cards).map((el) => el.getAttribute('data-card-id'))).toEqual(['60', '50']);
    expect(cardEl(WRATH.id, 'stack')).toHaveAttribute('data-card-owner', '1');
    expect(cardEl(COUNTERSPELL.id, 'stack')).toHaveAttribute('data-card-owner', '2');

    fireEvent.click(screen.getByTestId('stack-resolve'));
    await waitFor(() => expect(game.resolveCard).toHaveBeenCalledWith(1, { cardId: WRATH.id }));
    expect(game.moveCard).not.toHaveBeenCalled();
  });

  it('moves a permanent from the stack to the battlefield with P/T and cipt when Resolve is clicked, even in automated games', async () => {
    vi.mocked(lookupCard).mockImplementation(async (name: string) =>
      found(name, 'Creature — Bear', { power: '2', toughness: '2', cipt: true }));
    const { game } = renderStack({
      localPlayerId: 1,
      automateCardEffects: true,
      seats: [{ playerId: 1, name: 'Alex', stack: [BEAR] }],
    });
    await waitFor(() => expect(lookupCard).toHaveBeenCalledWith('Grizzly Bears'));
    await act(async () => {});

    fireEvent.click(screen.getByTestId('stack-resolve'));
    await waitFor(() => expect(game.moveCard).toHaveBeenCalledTimes(1));
    expect(game.resolveCard).not.toHaveBeenCalled();
    expect(vi.mocked(game.moveCard).mock.calls[0][1]).toMatchObject({
      startPlayerId: 1,
      startZone: ZoneName.STACK,
      cardsToMove: { card: [{ cardId: BEAR.id, pt: '2/2', tapped: true }] },
      targetPlayerId: 1,
      targetZone: ZoneName.TABLE,
    });
  });

  it('dispatches resolveCard for a server-offered trigger token even when its card name is a creature', async () => {
    vi.mocked(lookupCard).mockImplementation(async (name: string) =>
      found(name, 'Creature — Elemental', { power: '2', toughness: '2' }));
    const triggerOffer = makeCard({
      id: 77,
      name: 'Mulldrifter',
      destroyOnZoneChange: true,
      annotation: 'Trigger: when this enters. Resolve to run it, or move it away to decline.',
    });
    const { game } = renderStack({
      localPlayerId: 1,
      automateCardEffects: true,
      seats: [{ playerId: 1, name: 'Alex', stack: [triggerOffer] }],
    });
    await waitFor(() => expect(lookupCard).toHaveBeenCalledWith('Mulldrifter'));
    await act(async () => {});

    fireEvent.click(screen.getByTestId('stack-resolve'));
    await waitFor(() => expect(game.resolveCard).toHaveBeenCalledWith(1, { cardId: 77 }));
    expect(game.moveCard).not.toHaveBeenCalled();
  });

  it('shows a waiting state when an opponent\'s spell is on top, and lets you select your own lower spell to resolve', async () => {
    vi.mocked(lookupCard).mockImplementation(async (name: string) => found(name, 'Instant'));
    const { game } = renderStack(
      {
        localPlayerId: 1,
        automateCardEffects: false,
        seats: [
          { playerId: 1, name: 'Alex', stack: [WRATH] },
          { playerId: 2, name: 'Kess', stack: [COUNTERSPELL] },
        ],
      },
      {
        stackOrder: [
          { playerId: 1, cardId: WRATH.id },
          { playerId: 2, cardId: COUNTERSPELL.id },
        ],
      },
    );
    await waitFor(() => expect(lookupCard).toHaveBeenCalledWith('Wrath of God'));
    await act(async () => {});

    expect(screen.getByTestId('stack-waiting')).toHaveTextContent('Waiting on Kess');
    expect(screen.queryByTestId('stack-resolve')).not.toBeInTheDocument();

    fireEvent.click(cardEl(WRATH.id, 'stack'));
    fireEvent.click(screen.getByTestId('stack-resolve'));
    await waitFor(() => expect(game.moveCard).toHaveBeenCalledTimes(1));
    expect(vi.mocked(game.moveCard).mock.calls[0][1]).toMatchObject({
      startPlayerId: 1,
      startZone: ZoneName.STACK,
      cardsToMove: { card: [{ cardId: WRATH.id }] },
      targetZone: ZoneName.GRAVE,
    });
  });

  it('opens the seat stack menu on right-click for any player\'s spell', () => {
    const openSeatCardMenu = vi.fn();
    renderStack(
      {
        localPlayerId: 1,
        seats: [
          { playerId: 1, name: 'Alex' },
          { playerId: 2, name: 'Kess', stack: [COUNTERSPELL] },
        ],
      },
      { openSeatCardMenu },
    );
    fireEvent.contextMenu(cardEl(COUNTERSPELL.id, 'stack'), { clientX: 12, clientY: 34 });
    expect(openSeatCardMenu).toHaveBeenCalledWith({
      kind: 'stack',
      playerId: 2,
      cardId: '60',
      x: 12,
      y: 34,
    });
  });

  it('routes client-handled spells like Replenish to ClientStackResolver instead of server resolveCard', async () => {
    vi.mocked(lookupCard).mockImplementation(async (name: string) => found(name, 'Sorcery'));
    const replenish = makeCard({ id: 88, name: 'Replenish' });
    const clientResolver = vi.fn(() => true);
    const { game } = renderStack(
      {
        localPlayerId: 1,
        automateCardEffects: true,
        seats: [{ playerId: 1, name: 'Alex', stack: [replenish] }],
      },
      { clientResolver },
    );
    await waitFor(() => expect(lookupCard).toHaveBeenCalledWith('Replenish'));
    await act(async () => {});

    fireEvent.click(screen.getByTestId('stack-resolve'));
    await waitFor(() => expect(clientResolver).toHaveBeenCalledTimes(1));
    expect(clientResolver).toHaveBeenCalledWith(
      expect.objectContaining({ id: '88', name: 'Replenish' }),
      expect.objectContaining({ typeLine: 'Sorcery' }),
    );
    expect(game.resolveCard).not.toHaveBeenCalled();
    expect(game.moveCard).not.toHaveBeenCalled();
  });
});
