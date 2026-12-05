import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import InteractionSpellBanner from './InteractionSpellBanner';

describe('InteractionSpellBanner', () => {
  it('resolves Heroic Intervention on click', () => {
    const onResolveHeroic = vi.fn();
    render(
      <InteractionSpellBanner
        prompt={{ stackCardId: '60', cardName: 'Heroic Intervention', kind: 'heroic_intervention' }}
        ownStackCards={[{ id: '60', name: 'Heroic Intervention', scryfallId: '' }]}
        onResolveHeroic={onResolveHeroic}
        onTargetOpponent={vi.fn()}
        onResolveOpponent={vi.fn()}
        onCounterOwn={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'InteractionBanner.resolveHeroic' }));
    expect(onResolveHeroic).toHaveBeenCalledWith('60');
  });

  it('offers opponent targeting and countering own stack spells for An Offer You Can\'t Refuse', () => {
    const onCounterOwn = vi.fn();
    const prompt = { stackCardId: '71', cardName: 'An Offer You Can\'t Refuse', kind: 'an_offer_you_cant_refuse' as const };
    render(
      <InteractionSpellBanner
        prompt={prompt}
        ownStackCards={[
          { id: '70', name: 'Sol Ring', scryfallId: '' },
          { id: '71', name: 'An Offer You Can\'t Refuse', scryfallId: '' },
        ]}
        onResolveHeroic={vi.fn()}
        onTargetOpponent={vi.fn()}
        onResolveOpponent={vi.fn()}
        onCounterOwn={onCounterOwn}
        onDismiss={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'InteractionBanner.counterOwnOffer' }));
    expect(onCounterOwn).toHaveBeenCalledWith(prompt, '70');
  });
});
