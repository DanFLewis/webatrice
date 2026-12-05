import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SagaChapterBadge } from './SagaChapterBadge';

describe('SagaChapterBadge', () => {
  it('renders Roman numerals and marks the active chapter', () => {
    const { container } = render(<SagaChapterBadge saga={{ currentLore: 2, finalChapter: 4 }} />);
    expect(container.querySelector('[data-saga-chapters="2/4"]')).toBeInTheDocument();
    expect(container.querySelector('[data-saga-step="2"]')).toHaveAttribute('data-saga-active', 'true');
    expect(container.querySelector('[data-saga-step="1"]')).not.toHaveAttribute('data-saga-active');
    expect(container.textContent).toBe('IIIIIIIV');
  });
});
