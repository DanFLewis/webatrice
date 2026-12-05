import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HandManaBar, LandManaCircle } from './ManaIndicator';
import { parseManaCostPips } from './manaIndicators';

describe('ManaIndicator components', () => {
  it('renders a single-color land circle as a solid circle and multi-color as divided slices', () => {
    const { container: mono } = render(<LandManaCircle indicator={{ colors: ['G'] }} />);
    expect(mono.querySelector('[data-land-mana="G"]')).toBeInTheDocument();
    expect(mono.querySelectorAll('path')).toHaveLength(0);

    const { container: tri } = render(<LandManaCircle indicator={{ colors: ['W', 'U', 'B'] }} />);
    expect(tri.querySelector('[data-land-mana="WUB"]')).toBeInTheDocument();
    expect(tri.querySelectorAll('path')).toHaveLength(3);

    const { container: wubrg } = render(<LandManaCircle indicator={{ colors: ['W', 'U', 'B', 'R', 'G'] }} />);
    expect(wubrg.querySelector('[data-land-mana="WUBRG"]')).toBeInTheDocument();
    expect(wubrg.querySelectorAll('path')).toHaveLength(5);
  });

  it('renders colorless diamond, dynamic wildcard wedges, and empty dynamic ring', () => {
    const { container: colorless } = render(<LandManaCircle indicator={{ colors: ['C'] }} />);
    expect(colorless.querySelector('[data-land-mana="C"] path')).toBeInTheDocument();

    const { container: thriving } = render(
      <LandManaCircle indicator={{ colors: ['W'], hasDynamicWildcard: true, dynamic: true }} />,
    );
    expect(thriving.querySelector('[data-land-mana="W+any"]')).toBeInTheDocument();
    // 1 fixed half + 4 remaining WUBRG wedges = 5 paths
    expect(thriving.querySelectorAll('path')).toHaveLength(5);

    const { container: empty } = render(<LandManaCircle indicator={{ colors: [], dynamic: true }} />);
    expect(empty.querySelector('[data-land-mana="dynamic-empty"]')).toBeInTheDocument();
  });

  it('renders HandManaBar with mana cost pips or a land circle', () => {
    const { container: spell } = render(<HandManaBar costPips={parseManaCostPips('{2}{W}{U}')} />);
    expect(spell.querySelector('[data-hand-mana-bar]')).toBeInTheDocument();
    expect(spell.querySelectorAll('svg')).toHaveLength(3);
    expect(spell.textContent).toContain('2');

    const { container: land } = render(<HandManaBar landMana={{ colors: ['B', 'R'] }} />);
    expect(land.querySelector('[data-land-mana="BR"]')).toBeInTheDocument();

    const { container: sol } = render(<LandManaCircle indicator={{ colors: ['C'], amount: 2 }} />);
    expect(sol.querySelector('[data-mana-amount="2"]')).toBeInTheDocument();
    expect(sol.querySelector('[data-mana-amount-badge]')?.textContent).toBe('2');
  });
});
