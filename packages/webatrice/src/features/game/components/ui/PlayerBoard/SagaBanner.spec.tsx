import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SagaBanner from './SagaBanner';

describe('SagaBanner', () => {
  it('renders Read ahead buttons, Resolve button, and final-chapter Sacrifice action', () => {
    const onChooseReadAhead = vi.fn();
    const onDismissReadAhead = vi.fn();
    const onResolveChapter = vi.fn();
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
            effects: [{ kind: 'reanimate_from_graveyard', filter: 'creature_or_planeswalker' }],
            resolved: false,
            isFinalChapter: true,
            watchers: ['Tom Bombadil'],
          },
        ]}
        onChooseReadAhead={onChooseReadAhead}
        onDismissReadAhead={onDismissReadAhead}
        onResolveChapter={onResolveChapter}
        onSacrifice={onSacrifice}
        onTransform={onTransform}
        onDismissNotice={onDismissNotice}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'II' }));
    expect(onChooseReadAhead).toHaveBeenCalledWith('5', 2);

    fireEvent.click(screen.getByRole('button', { name: 'SagaBanner.resolve' }));
    expect(onResolveChapter).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'SagaBanner.sacrifice' }));
    expect(onSacrifice).toHaveBeenCalledWith('10');
  });

  it('renders inline hand discard picker and card-name input interactions', () => {
    const onPickHandCard = vi.fn();
    const onSubmitCardName = vi.fn();

    render(
      <SagaBanner
        readAhead={null}
        handCards={[
          { id: '101', name: 'Forest', scryfallId: '' },
          { id: '102', name: 'Sol Ring', scryfallId: '' },
        ]}
        notices={[
          {
            cardId: '20',
            cardName: 'Summon: G.F. Ifrit',
            currentLore: 1,
            finalChapter: 4,
            triggeredChapters: [{ chapter: 1, roman: 'I', text: 'Discard to draw.' }],
            effects: [{ kind: 'discard_to_draw' }],
            resolved: false,
            interaction: { kind: 'pick_hand_card', mode: 'discard_to_draw', remaining: 1, optional: true },
            isFinalChapter: false,
            watchers: [],
          },
          {
            cardId: '21',
            cardName: 'Medomai\'s Prophecy',
            currentLore: 2,
            finalChapter: 4,
            triggeredChapters: [{ chapter: 2, roman: 'II', text: 'Choose a card name.' }],
            effects: [{ kind: 'choose_card_name' }],
            resolved: false,
            interaction: { kind: 'input_card_name' },
            isFinalChapter: false,
            watchers: [],
          },
        ]}
        onChooseReadAhead={vi.fn()}
        onDismissReadAhead={vi.fn()}
        onPickHandCard={onPickHandCard}
        onSubmitCardName={onSubmitCardName}
        onSacrifice={vi.fn()}
        onTransform={vi.fn()}
        onDismissNotice={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Forest' }));
    expect(onPickHandCard).toHaveBeenCalledWith('20', '101');

    const input = screen.getByPlaceholderText('SagaBanner.cardNamePlaceholder');
    fireEvent.change(input, { target: { value: 'Tom Bombadil' } });
    fireEvent.click(screen.getByRole('button', { name: 'SagaBanner.saveName' }));
    expect(onSubmitCardName).toHaveBeenCalledWith('21', 'Tom Bombadil');
  });
});
