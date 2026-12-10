import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { BasicPrintings } from '../../prerelease/basicPrintings';
import type { DeckCard } from '../../types';
import { SealedPanel } from './SealedPanel';

const plains = (id: string, fullArt = false) => ({
  name: 'Plains', rarity: 'common' as const, set: 'eoe', collectorNumber: id, scryfallId: id, ...(fullArt ? { fullArt } : {}),
});

const printings: BasicPrintings = { Plains: [plains('252'), plains('262', true)], Island: [], Swamp: [], Mountain: [], Forest: [] };

function renderPanel(cards: DeckCard[] = []) {
  const onAddBasic = vi.fn();
  const onRemoveBasic = vi.fn();
  render(
    <SealedPanel
      cards={cards}
      prerelease={{ set: 'eoe', pool: {} }}
      onAddBasic={onAddBasic}
      onRemoveBasic={onRemoveBasic}
      printings={printings}
    />,
  );
  return { onAddBasic, onRemoveBasic };
}

describe('SealedPanel', () => {
  it('adds a basic in the default printing, or the full-art one once picked', async () => {
    const user = userEvent.setup();
    const { onAddBasic } = renderPanel();
    await user.click(screen.getAllByRole('button', { name: /SealedPanel.addBasic/ })[0]);
    expect(onAddBasic).toHaveBeenLastCalledWith('Plains', '252');
    await user.selectOptions(screen.getByRole('combobox', { name: /SealedPanel.printing/ }), '262');
    await user.click(screen.getAllByRole('button', { name: /SealedPanel.addBasic/ })[0]);
    expect(onAddBasic).toHaveBeenLastCalledWith('Plains', '262');
  });

  it('removes only when the deck has one, and shows the shape against the sealed targets', async () => {
    const user = userEvent.setup();
    const { onRemoveBasic } = renderPanel([
      { name: 'Plains', quantity: 2, category: 'main', lookupSource: 'scryfall', typeLine: 'Basic Land' },
    ]);
    const removes = screen.getAllByRole('button', { name: /SealedPanel.removeBasic/ });
    expect(removes[0]).toBeEnabled();
    expect(removes[1]).toBeDisabled();
    await user.click(removes[0]);
    expect(onRemoveBasic).toHaveBeenCalledWith('Plains');
    expect(screen.getByRole('list', { name: 'SealedPanel.shape' })).toHaveTextContent('SealedPanel.total.lands');
    expect(screen.getByRole('list', { name: 'SealedPanel.curve' }).querySelectorAll('li')).toHaveLength(6);
  });
});
