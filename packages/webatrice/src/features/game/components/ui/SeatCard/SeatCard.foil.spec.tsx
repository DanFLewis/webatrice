import { fireEvent } from '@testing-library/react';

import { renderWithProviders } from '../../../../../__test-utils__';
import { CardPreviewProvider, createCardPreviewStore } from '../CardPreviewContext';
import SeatCard from './SeatCard';

describe('SeatCard foil (DECK-FOIL)', () => {
  it('lays the foil finish over a face-up card', () => {
    const { container } = renderWithProviders(<SeatCard name="Sol Ring" foil="surge" />);
    expect(container.querySelector('.foil-layer')).toHaveAttribute('data-foil', 'surge');
  });

  it('hands its finish to the enlarged previews when hovered', () => {
    const store = createCardPreviewStore();
    const { container } = renderWithProviders(
      <CardPreviewProvider store={store}><SeatCard name="Tom Bombadil" foil="surge" /></CardPreviewProvider>,
    );
    fireEvent.mouseEnter(container.querySelector('.foil-layer')!.parentElement!);
    expect(store.getPreviewCard()).toMatchObject({ name: 'Tom Bombadil', foil: 'surge' });
  });

  it('draws no foil on a face-down or non-foil card', () => {
    const faceDown = renderWithProviders(<SeatCard name="Sol Ring" foil="surge" faceDown id="7" />);
    expect(faceDown.container.querySelector('.foil-layer')).toBeNull();
    const plain = renderWithProviders(<SeatCard name="Sol Ring" />);
    expect(plain.container.querySelector('.foil-layer')).toBeNull();
  });
});
