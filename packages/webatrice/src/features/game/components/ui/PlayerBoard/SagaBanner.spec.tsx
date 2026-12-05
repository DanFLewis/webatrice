import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SagaBanner from './SagaBanner';

describe('SagaBanner', () => {
  it('renders Read ahead buttons and final-chapter Sacrifice / Transform actions', () => {
    const onChooseReadAhead = vi.fn();
    const onDismissReadAhead = vi.fn();
    const onSacrifice = vi.fn();
    const onTransform = vi.fn();
    const onDismissNotice = vi.fn();

    render(
      <SagaBanner
        readAhead={{
          cardId: '5',
          cardName: 'The Bath Song',
          finalChapter: 3,
          chapters: [
            { chapter: 1, roman: 'I', text: 'Draw two cards, then discard a card.' },
            { chapter: 2, roman: 'II', text: 'Draw two cards, then discard a card.' },
            { chapter: 3, roman: 'III', text: 'Add {U}{U}.' },
          ],
        }}
        notices={[
          {
            cardId: '10',
            cardName: 'The Eldest Reborn',
            currentLore: 3,
            finalChapter: 3,
            triggeredChapters: [{ chapter: 3, roman: 'III', text: 'Reanimate.' }],
            isFinalChapter: true,
            watchers: ['Tom Bombadil'],
          },
        ]}
        onChooseReadAhead={onChooseReadAhead}
        onDismissReadAhead={onDismissReadAhead}
        onSacrifice={onSacrifice}
        onTransform={onTransform}
        onDismissNotice={onDismissNotice}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'II' }));
    expect(onChooseReadAhead).toHaveBeenCalledWith('5', 2);

    fireEvent.click(screen.getByRole('button', { name: 'SagaBanner.sacrifice' }));
    expect(onSacrifice).toHaveBeenCalledWith('10');
  });
});
