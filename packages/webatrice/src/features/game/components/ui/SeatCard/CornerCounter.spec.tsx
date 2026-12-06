import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CornerCounter } from './CornerCounter';

describe('CornerCounter', () => {
  it('shows the value, keeps data-counter-type and labels the counter', () => {
    const { container } = render(<CornerCounter type="loyalty" value={4} />);
    const badge = container.querySelector('[data-counter-type="loyalty"]') as HTMLElement;
    expect(badge).toHaveTextContent('4');
    expect(badge).toHaveAttribute('data-counter-corner', 'true');
    expect(badge).toHaveAttribute('aria-label');
  });

  it('uses a different shape for defense than for loyalty', () => {
    const { container: a } = render(<CornerCounter type="loyalty" value={1} />);
    const { container: b } = render(<CornerCounter type="defense" value={1} />);
    const clip = (c: HTMLElement) => (c.firstElementChild as HTMLElement).style.clipPath;
    expect(clip(a)).not.toBe('');
    expect(clip(a)).not.toBe(clip(b));
  });
});
