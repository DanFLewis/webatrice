import { act, render, screen } from '@testing-library/react';

import { CardPreviewProvider, createCardPreviewStore } from '../ui/CardPreviewContext';
import { CardCounterList } from './CardCounterList';
import CardPreviewPane from './CardPreviewPane';

describe('CardCounterList', () => {
  it('lists each named counter with its token and wording', () => {
    const { container } = render(
      <CardCounterList counters={[{ id: 1, value: 3, counterType: '+1/+1' }, { id: 2, value: 1, counterType: 'charge' }]} />,
    );
    expect(screen.getByRole('list', { name: 'SeatCard.allCounters' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-counter-type]')).toHaveLength(2);
    expect(container.querySelector('[data-counter-type="charge"]')).toHaveAttribute('aria-label');
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('SeatCard.counterTokenLabel');
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('SeatCard.counterTokenLabel');
  });

  it('renders nothing when there are no counters', () => {
    const { container, rerender } = render(<CardCounterList counters={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<CardCounterList />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('CardPreviewPane counters', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  });

  it('shows the hovered card counters, and none when it has none', () => {
    const store = createCardPreviewStore();
    render(
      <CardPreviewProvider store={store}>
        <CardPreviewPane />
      </CardPreviewProvider>,
    );
    act(() => store.setHoveredCard({ name: 'Bears', counters: [{ id: 1, value: 2, counterType: 'charge' }] }));
    expect(screen.getByRole('list', { name: 'SeatCard.allCounters' })).toHaveTextContent('SeatCard.counterTokenLabel');
    act(() => store.setHoveredCard({ name: 'Elves' }));
    expect(screen.queryByRole('list', { name: 'SeatCard.allCounters' })).toBeNull();
  });
});
