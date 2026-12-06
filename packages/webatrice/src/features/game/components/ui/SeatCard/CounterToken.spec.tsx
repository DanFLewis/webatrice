import { fireEvent, render, screen } from '@testing-library/react';

import { CounterOverflow, CounterToken } from './CounterToken';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
}));

describe('CounterToken', () => {
  it('draws a registry glyph token carrying data-counter-type', () => {
    const { container } = render(<CounterToken type="shield" value={1} />);
    const token = container.querySelector('[data-counter-type="shield"]');
    expect(token).not.toBeNull();
    expect(token?.querySelector('svg')).not.toBeNull();
    expect(token).not.toHaveAttribute('data-counter-fallback');
  });

  it('draws a Mana glyph path for stun', () => {
    const { container } = render(<CounterToken type="stun" value={1} />);
    expect(container.querySelector('[data-counter-type="stun"] svg path')?.getAttribute('d')).toMatch(/^M/);
  });

  it('shows the count badge only above 1', () => {
    const { container, rerender } = render(<CounterToken type="shield" value={1} />);
    expect(container.querySelector('[data-counter-count]')).toBeNull();
    rerender(<CounterToken type="shield" value={3} />);
    expect(container.querySelector('[data-counter-count]')).toHaveTextContent('3');
  });

  it('labels with the plural count and the localized type name', () => {
    render(<CounterToken type="Shield" value={2} />);
    const token = screen.getByRole('img');
    expect(token.getAttribute('aria-label')).toBe(
      'SeatCard.counterTokenLabel {"count":2,"type":"SeatCard.counterType.shield"}',
    );
    expect(token.getAttribute('title')).toBe(token.getAttribute('aria-label'));
  });

  it('draws an unknown type as a dashed two-letter fallback using the raw type', () => {
    render(<CounterToken type="oil" value={1} />);
    const token = screen.getByRole('img');
    expect(token).toHaveAttribute('data-counter-type', 'oil');
    expect(token).toHaveAttribute('data-counter-fallback', 'true');
    expect(token).toHaveTextContent('Oi');
    expect(token.style.outline).toContain('dashed');
    expect(token.getAttribute('aria-label')).toContain('"type":"oil"');
  });
});

describe('CounterOverflow', () => {
  const counters = [
    { id: 106, value: 1, counterType: 'shield' },
    { id: 107, value: 2, counterType: 'stun' },
    { id: 108, value: 1, counterType: 'oil' },
  ];

  it('expands to list every token, with aria-expanded, and collapses again', () => {
    const { container } = render(<CounterOverflow hidden={2} counters={counters} />);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('[data-counter-panel]')).toBeNull();

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const panel = container.querySelector('[data-counter-panel]');
    expect(panel?.querySelectorAll('[data-counter-type]')).toHaveLength(3);
    expect(panel?.querySelector('[data-counter-type="oil"]')).not.toBeNull();

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on Escape', () => {
    render(<CounterOverflow hidden={2} counters={counters} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('stops pointer, click and key events from reaching the card', () => {
    const onPointerDown = vi.fn();
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    const { container } = render(
      <div onPointerDown={onPointerDown} onClick={onClick} onKeyDown={onKeyDown}>
        <CounterOverflow hidden={2} counters={counters} />
      </div>,
    );
    const button = screen.getByRole('button');
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.click(container.querySelector('[data-counter-panel]')!);
    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(onKeyDown).not.toHaveBeenCalled();
  });
});
