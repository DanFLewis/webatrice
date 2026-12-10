import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { parseCod } from '@app/services';

import type { SealedCard, SetPool } from '../prerelease/collation';
import { fetchPrereleaseSets, fetchSetPool } from '../prerelease/setPool';
import { PrereleaseDeckDialog } from './PrereleaseDeckDialog';

vi.mock('../prerelease/setPool', async (importOriginal) => ({
  ...await importOriginal<typeof import('../prerelease/setPool')>(),
  fetchPrereleaseSets: vi.fn(),
  fetchSetPool: vi.fn(),
}));

const sets = vi.mocked(fetchPrereleaseSets);
const setPool = vi.mocked(fetchSetPool);

function cards(rarity: SealedCard['rarity'], count: number): SealedCard[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `${rarity} ${i}`, rarity, set: 'dsk', collectorNumber: String(i), scryfallId: `${rarity}-${i}`,
  }));
}

const POOL: SetPool = {
  common: cards('common', 40),
  uncommon: cards('uncommon', 20),
  rare: cards('rare', 10),
  mythic: cards('mythic', 4),
  basics: [],
  promos: [{ name: 'Promo', rarity: 'mythic', set: 'pdsk', collectorNumber: '1s', scryfallId: 'promo' }],
};

beforeEach(() => {
  sets.mockResolvedValue([
    { code: 'dsk', name: 'Duskmourn', releasedAt: '2024-09-27' },
    { code: 'mkm', name: 'Murders at Karlov Manor', releasedAt: '2024-02-09' },
  ]);
  setPool.mockResolvedValue(POOL);
});

afterEach(() => vi.clearAllMocks());

/** From the opened kit: open every pack and go to the build screen. */
async function buildAll() {
  fireEvent.click(await screen.findByRole('button', { name: 'PackShelf.openAll' }));
  fireEvent.click(screen.getByRole('button', { name: 'PackShelf.build' }));
}

describe('PrereleaseDeckDialog', () => {
  it('renders nothing while closed', () => {
    render(<PrereleaseDeckDialog open={false} onClose={() => {}} onCreate={() => true} />);
    expect(screen.queryByText('PrereleaseDeckDialog.title')).toBeNull();
    expect(sets).not.toHaveBeenCalled();
  });

  it('opens a kit pack by pack, then builds and saves the deck with the rest in the sideboard', async () => {
    const onCreate = vi.fn((_xml: string) => true);
    render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={onCreate} seed={42} />);

    const select = await screen.findByRole('combobox');
    await waitFor(() => expect(select).toHaveValue('dsk'));
    fireEvent.change(select, { target: { value: 'mkm' } });
    fireEvent.click(screen.getByRole('button', { name: /PrereleaseDeckDialog.open/ }));

    expect(await screen.findByRole('heading', { name: 'PrereleaseDeckDialog.revealTitle' })).toBeInTheDocument();
    expect(setPool).toHaveBeenCalledWith('mkm', expect.any(AbortSignal));
    const shelf = screen.getByRole('list', { name: 'PackShelf.packs' });
    expect(within(shelf).getAllByRole('button', { name: 'PackShelf.openOne' })).toHaveLength(7);
    const build = screen.getByRole('button', { name: 'PackShelf.build' });
    expect(build).toBeDisabled();

    fireEvent.click(within(shelf).getAllByRole('button', { name: 'PackShelf.openOne' })[0]);
    expect(within(screen.getByRole('list', { name: 'PackShelf.cardsOf' })).getAllByRole('listitem')).toHaveLength(13);
    fireEvent.click(screen.getByRole('button', { name: 'PackShelf.openAll' }));
    expect(build).toBeEnabled();
    fireEvent.click(build);

    expect(screen.getByRole('heading', { name: 'PrereleaseDeckDialog.buildTitle' })).toBeInTheDocument();
    const adds = screen.getAllByRole('button', { name: 'SealedBuildScreen.add' });
    expect(adds).toHaveLength(6 * 13 + 1);
    fireEvent.click(adds[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'SealedBuildScreen.add' })[0]);
    expect(screen.getAllByRole('button', { name: 'SealedBuildScreen.remove' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'SealedBuildScreen.addBasic' })[0]);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' My pool ' } });
    fireEvent.click(screen.getByRole('button', { name: 'PrereleaseDeckDialog.createDeck' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    const deck = parseCod(onCreate.mock.calls[0][0]);
    expect(deck.name).toBe('My pool');
    expect(deck.format).toBe('prerelease');
    const count = (category: string) => deck.cards.filter((c) => c.category === category).reduce((n, c) => n + c.quantity, 0);
    expect(count('main')).toBe(3);
    expect(count('sideboard')).toBe(6 * 13 + 1 - 2);
    expect(deck.cards.find((c) => c.name === 'Plains')).toMatchObject({ quantity: 1, category: 'main' });
  });

  it('opens the same packs for the same seed', async () => {
    const pools: string[] = [];
    for (let run = 0; run < 2; run++) {
      const onCreate = vi.fn((_xml: string) => true);
      const { unmount } = render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={onCreate} seed={7} />);
      await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('dsk'));
      fireEvent.click(screen.getByRole('button', { name: /PrereleaseDeckDialog.open/ }));
      await buildAll();
      fireEvent.click(screen.getByRole('button', { name: 'PrereleaseDeckDialog.createDeck' }));
      pools.push(JSON.stringify(parseCod(onCreate.mock.calls[0][0]).cards));
      unmount();
    }
    expect(pools[0]).toBe(pools[1]);
  });

  it('shows an error when the set list fails to load', async () => {
    sets.mockRejectedValueOnce(new Error('down'));
    render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={() => true} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('PrereleaseDeckDialog.error.sets');
  });

  it('shows an error for a set with no booster cards and goes back to the picker', async () => {
    setPool.mockResolvedValueOnce({ common: [], uncommon: [], rare: [], mythic: [], basics: [], promos: [] });
    render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={() => true} />);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('dsk'));
    fireEvent.click(screen.getByRole('button', { name: /PrereleaseDeckDialog.open/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('PrereleaseDeckDialog.error.empty');
    fireEvent.click(screen.getByRole('button', { name: 'Common.action.back' }));
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('ignores a pool that arrives after the dialog closed', async () => {
    let resolvePool: (pool: SetPool) => void = () => {};
    setPool.mockReturnValueOnce(new Promise((resolve) => {
      resolvePool = resolve;
    }));
    const { rerender } = render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={() => true} />);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('dsk'));
    fireEvent.click(screen.getByRole('button', { name: /PrereleaseDeckDialog.open/ }));
    rerender(<PrereleaseDeckDialog open={false} onClose={() => {}} onCreate={() => true} />);
    rerender(<PrereleaseDeckDialog open onClose={() => {}} onCreate={() => true} />);
    resolvePool(POOL);
    await waitFor(() => expect(screen.getByRole('combobox')).toBeInTheDocument());
    expect(screen.queryByRole('heading', { name: 'PrereleaseDeckDialog.revealTitle' })).toBeNull();
  });

  it('keeps an unsaved pool when closed and reopened, and says when saving failed', async () => {
    const onCreate = vi.fn((_xml: string) => false);
    const { rerender } = render(<PrereleaseDeckDialog open onClose={() => {}} onCreate={onCreate} seed={3} />);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('dsk'));
    fireEvent.click(screen.getByRole('button', { name: /PrereleaseDeckDialog.open/ }));
    await buildAll();
    fireEvent.click(screen.getByRole('button', { name: 'PrereleaseDeckDialog.createDeck' }));
    expect(screen.getByRole('alert')).toHaveTextContent('PrereleaseDeckDialog.error.save');

    rerender(<PrereleaseDeckDialog open={false} onClose={() => {}} onCreate={onCreate} seed={3} />);
    rerender(<PrereleaseDeckDialog open onClose={() => {}} onCreate={onCreate} seed={3} />);
    expect(await screen.findByRole('heading', { name: 'PrereleaseDeckDialog.buildTitle' })).toBeInTheDocument();
    expect(setPool).toHaveBeenCalledTimes(1);
  });
});
