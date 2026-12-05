import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CardPreviewProvider, createCardPreviewStore } from '../CardPreviewContext';
import type { SeatCardMeta } from './useSeatCardMetadata';
import { PickerCardChip, resolveChipLandMana } from './PickerCardChip';

describe('PickerCardChip', () => {
  const meta = new Map<string, SeatCardMeta>([
    [
      'Indatha Triome',
      {
        typeLine: 'Land — Plains Swamp Forest',
        producedMana: ['W', 'B', 'G'],
        cipt: true,
        scryfallId: 'indatha-uuid',
      },
    ],
    [
      'The Eldest Reborn',
      {
        typeLine: 'Enchantment — Saga',
        scryfallId: 'eldest-uuid',
      },
    ],
  ]);

  it('resolves multi-color Triome mana indicators and renders the divided mana circle', () => {
    expect(resolveChipLandMana('Indatha Triome', meta.get('Indatha Triome'), meta)).toMatchObject({
      colors: ['W', 'B', 'G'],
    });
    expect(resolveChipLandMana('Plains', undefined)).toMatchObject({ colors: ['W'] });
    expect(resolveChipLandMana('The Eldest Reborn', meta.get('The Eldest Reborn'), meta)).toBeNull();

    const { container } = render(
      <PickerCardChip
        card={{ name: 'Indatha Triome', scryfallId: '' }}
        cardMetaByName={meta}
        label="Indatha Triome (tapped)"
      />,
    );
    expect(container.querySelector('[data-land-mana="WBG"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Indatha Triome (tapped)' })).toBeTruthy();
  });

  it('triggers hover card preview on mouse enter and clears hover zoom on mouse leave or click', () => {
    const store = createCardPreviewStore();
    const onClick = vi.fn();

    render(
      <CardPreviewProvider store={store}>
        <PickerCardChip
          card={{ name: 'Indatha Triome', scryfallId: '' }}
          cardMetaByName={meta}
          onClick={onClick}
        />
      </CardPreviewProvider>,
    );

    const btn = screen.getByRole('button', { name: 'Indatha Triome' });
    fireEvent.mouseEnter(btn);
    expect(store.getPreviewCard()).toMatchObject({ name: 'Indatha Triome', scryfallId: 'indatha-uuid' });
    expect(store.getHoverZoom()?.card.name).toBe('Indatha Triome');

    fireEvent.mouseLeave(btn);
    expect(store.getHoverZoom()).toBeNull();

    fireEvent.mouseEnter(btn);
    expect(store.getHoverZoom()).not.toBeNull();
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(store.getHoverZoom()).toBeNull();
  });
});
