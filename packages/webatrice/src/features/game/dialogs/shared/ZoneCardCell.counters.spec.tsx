import { fireEvent, render } from '@testing-library/react';

import { CardPreviewProvider, createCardPreviewStore } from '../../components/ui/CardPreviewContext';
import { ZoneCardCell } from './ZoneCardCell';

const COUNTERS = [{ id: 1, value: 2, counterType: 'charge' }];
const tokens = (c: HTMLElement) => c.querySelectorAll('[data-counter-type="charge"]');

describe('ZoneCardCell counters', () => {
  it('shows the card counters in the zone viewer, in grid and pile layouts', () => {
    const card = { id: '1', name: 'Bears', scryfallId: 'abc', counters: COUNTERS };
    const { container, rerender } = render(<ZoneCardCell card={card} />);
    expect(tokens(container)).toHaveLength(1);
    rerender(<ZoneCardCell card={card} pile={{ index: 0, isLast: true }} />);
    expect(tokens(container)).toHaveLength(1);
  });

  it('shows none when the card has no counters', () => {
    const { container } = render(<ZoneCardCell card={{ id: '1', name: 'Bears', scryfallId: 'abc' }} />);
    expect(container.querySelector('[data-counter-type]')).toBeNull();
  });

  it('hands the counters to the info panel on pile hover', () => {
    const store = createCardPreviewStore();
    const { container } = render(
      <CardPreviewProvider store={store}>
        <ZoneCardCell card={{ id: '1', name: 'Bears', scryfallId: 'abc', counters: COUNTERS }} pile={{ index: 0, isLast: true }} marked />
      </CardPreviewProvider>,
    );
    fireEvent.mouseEnter(container.querySelector('[data-card-id]') as HTMLElement);
    expect(store.getPreviewCard()?.counters).toEqual(COUNTERS);
  });

  it('renders time counters on suspended cards in exile', () => {
    const timeCounters = [{ id: 109, value: 2, counterType: 'TIME' }];
    const { container } = render(
      <ZoneCardCell card={{ id: '10', name: 'Resurgent Belief', scryfallId: 'rb', counters: timeCounters }} />,
    );
    const token = container.querySelector('[data-counter-type="TIME"]');
    expect(token).not.toBeNull();
    expect(token).toHaveTextContent('2');
  });
});
