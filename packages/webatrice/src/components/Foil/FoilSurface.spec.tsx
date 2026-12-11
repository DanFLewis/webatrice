import { render } from '@testing-library/react';

import { FoilSurface } from './FoilSurface';

describe('FoilSurface', () => {
  it('marks a foil card with its finish', () => {
    const { container } = render(<FoilSurface finish="galaxy"><img alt="card" /></FoilSurface>);
    const surface = container.firstElementChild!;
    expect(surface).toHaveClass('foil-surface');
    expect(surface).toHaveAttribute('data-foil', 'galaxy');
  });

  it('draws a plain card without the foil layer', () => {
    const { container } = render(<FoilSurface><img alt="card" /></FoilSurface>);
    expect(container.firstElementChild).not.toHaveClass('foil-surface');
    expect(container.firstElementChild).not.toHaveAttribute('data-foil');
  });
});
