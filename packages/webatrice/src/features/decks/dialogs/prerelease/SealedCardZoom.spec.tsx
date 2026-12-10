import { fireEvent, render, screen } from '@testing-library/react';

import { SealedCardZoom, useSealedCardZoom, zoomPosition } from './SealedCardZoom';

function Harness() {
  const zoom = useSealedCardZoom();
  return (
    <>
      <button type="button" {...zoom.bind({ name: 'Lightning Strike', imageUri: 'strike.jpg', foil: false })}>strike</button>
      <button type="button" {...zoom.bind({ name: 'No Art', foil: false })}>blank</button>
      <SealedCardZoom zoom={zoom.zoom} />
    </>
  );
}

describe('sealed card zoom', () => {
  it('shows a large copy while a card is hovered or focused', () => {
    render(<Harness />);
    expect(screen.queryByTestId('sealed-card-zoom')).toBeNull();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'strike' }));
    expect(screen.getByTestId('sealed-card-zoom').querySelector('img')).toHaveAttribute('src', 'strike.jpg');
    fireEvent.mouseLeave(screen.getByRole('button', { name: 'strike' }));
    expect(screen.queryByTestId('sealed-card-zoom')).toBeNull();
    fireEvent.focus(screen.getByRole('button', { name: 'strike' }));
    expect(screen.getByTestId('sealed-card-zoom')).toBeInTheDocument();
  });

  it('shows nothing for a card without an image', () => {
    render(<Harness />);
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'blank' }));
    expect(screen.queryByTestId('sealed-card-zoom')).toBeNull();
  });

  it('sits to the right of the card when there is room, else to its left, and stays on screen', () => {
    const viewport = { width: 1400, height: 900 };
    expect(zoomPosition({ left: 100, right: 200, top: 50 }, viewport)).toEqual({ left: 212, top: 50 });
    expect(zoomPosition({ left: 1200, right: 1300, top: 50 }, viewport)).toEqual({ left: 888, top: 50 });
    expect(zoomPosition({ left: 100, right: 200, top: 800 }, viewport).top).toBe(900 - 418 - 12);
    expect(zoomPosition({ left: 100, right: 200, top: -40 }, viewport).top).toBe(12);
  });
});
