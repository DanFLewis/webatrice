import { fireEvent, screen } from '@testing-library/react';

import { renderWithProviders } from '../../../../__test-utils__';
import type { DeckCard } from '../../types';
import { CommanderSlots } from './CommanderSlots';

vi.mock('../../hooks/useQuickAddSuggestions', () => ({
  useQuickAddSuggestions: (q: string) => ({ suggestions: q.length >= 2 ? [{ name: 'Kenrith', source: 'scryfall' }] : [] }),
}));

const cards: DeckCard[] = [
  { name: 'Atraxa', quantity: 1, category: 'main', isCommander: true, colorIdentity: ['W', 'U', 'B', 'G'], lookupSource: 'scryfall' },
  { name: 'Edgar Markov', quantity: 1, category: 'main', typeLine: 'Legendary Creature', lookupSource: 'scryfall' },
];

function setup(list: DeckCard[] = cards) {
  const onAssign = vi.fn();
  const onUnmark = vi.fn();
  renderWithProviders(<CommanderSlots cards={list} onAssign={onAssign} onUnmark={onUnmark} />);
  return { onAssign, onUnmark };
}

describe('CommanderSlots', () => {
  it('shows the commander and an add-partner slot', () => {
    setup();
    expect(screen.getByText('Atraxa')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CommanderSlots.addPartner/ })).toBeInTheDocument();
  });

  it('shows an empty choose slot when no commander is set', () => {
    setup([cards[1]]);
    expect(screen.getByRole('button', { name: /CommanderSlots.choose/ })).toBeInTheDocument();
  });

  it('unmarks a commander by row index', () => {
    const { onUnmark } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'CommanderSlots.unmark' }));
    expect(onUnmark).toHaveBeenCalledWith(0);
  });

  it('swaps using a legendary card already in the deck', () => {
    const { onAssign } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'CommanderSlots.swap' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edgar Markov' }));
    expect(onAssign).toHaveBeenCalledWith('Edgar Markov', 0);
  });

  it('fills the partner slot from search results without replacing anyone', () => {
    const { onAssign } = setup();
    fireEvent.click(screen.getByRole('button', { name: /CommanderSlots.addPartner/ }));
    fireEvent.change(screen.getByLabelText('CommanderSlots.picker.search'), { target: { value: 'Ken' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kenrith' }));
    expect(onAssign).toHaveBeenCalledWith('Kenrith', undefined);
  });
});
