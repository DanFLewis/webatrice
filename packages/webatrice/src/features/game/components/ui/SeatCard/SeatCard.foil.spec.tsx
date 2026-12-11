import { renderWithProviders } from '../../../../../__test-utils__';
import SeatCard from './SeatCard';

describe('SeatCard foil (DECK-FOIL)', () => {
  it('lays the foil finish over a face-up card', () => {
    const { container } = renderWithProviders(<SeatCard name="Sol Ring" foil="surge" />);
    expect(container.querySelector('.foil-layer')).toHaveAttribute('data-foil', 'surge');
  });

  it('draws no foil on a face-down or non-foil card', () => {
    const faceDown = renderWithProviders(<SeatCard name="Sol Ring" foil="surge" faceDown id="7" />);
    expect(faceDown.container.querySelector('.foil-layer')).toBeNull();
    const plain = renderWithProviders(<SeatCard name="Sol Ring" />);
    expect(plain.container.querySelector('.foil-layer')).toBeNull();
  });
});
