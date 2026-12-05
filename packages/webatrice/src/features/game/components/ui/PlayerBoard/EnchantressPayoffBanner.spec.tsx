import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SeatCardMeta } from './useSeatCardMetadata';
import EnchantressPayoffBanner from './EnchantressPayoffBanner';

describe('EnchantressPayoffBanner', () => {
  const meta = new Map<string, SeatCardMeta>([
    ['Sol Ring', { typeLine: 'Artifact', cmc: 1 }],
    ['The Eldest Reborn', { typeLine: 'Enchantment — Saga', cmc: 5 }],
    ['The Bath Song', { typeLine: 'Enchantment — Saga', cmc: 4 }],
  ]);

  const baseHandlers = {
    onResolveEnchantmentETB: vi.fn(),
    onResolveSagaFinalPayoffs: vi.fn(),
    onExecuteTomCascade: vi.fn(),
    onResolveNarciSacrifice: vi.fn(),
    onCreateSmotheringTreasures: vi.fn(),
    onStartEivorMill: vi.fn(),
    onConfirmEivorPick: vi.fn(),
    onStartTerraMill: vi.fn(),
    onConfirmTerraPick: vi.fn(),
    onConfirmTerraTrance: vi.fn(),
    onConfirmReplenish: vi.fn(),
    onCastSuspendedResurgent: vi.fn(),
    onConfirmDanceOfTheManse: vi.fn(),
    onDismiss: vi.fn(),
  };

  it('renders Tom Bombadil cascade with 4+ lore badge and executes cascade on click', () => {
    const onExecuteTomCascade = vi.fn();
    render(
      <EnchantressPayoffBanner
        {...baseHandlers}
        onExecuteTomCascade={onExecuteTomCascade}
        prompt={{ kind: 'tom_bombadil_cascade', libraryDumped: true }}
        suspendedResurgent={{ cardId: '95', timeCounters: 2 }}
        tomProtected
        graveyardCards={[]}
        revealedLibraryCards={[
          { id: '0', name: 'Sol Ring', scryfallId: '' },
          { id: '1', name: 'The Bath Song', scryfallId: '' },
        ]}
        cardMetaByName={meta}
      />,
    );

    expect(screen.getByTestId('resurgent-suspend-pill')).toBeTruthy();
    expect(screen.getByText('EnchantressBanner.tomProtectedBadge')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'EnchantressBanner.tomPutIntoPlay' }));
    expect(onExecuteTomCascade).toHaveBeenCalledTimes(1);
  });

  it('supports Dance of the Manse X=6 selection and confirmation', () => {
    const onConfirmDanceOfTheManse = vi.fn();
    render(
      <EnchantressPayoffBanner
        {...baseHandlers}
        onConfirmDanceOfTheManse={onConfirmDanceOfTheManse}
        prompt={{ kind: 'dance_of_the_manse', stackCardId: '90' }}
        suspendedResurgent={null}
        tomProtected={false}
        graveyardCards={[
          { id: '301', name: 'Sol Ring', scryfallId: '' },
          { id: '302', name: 'The Eldest Reborn', scryfallId: '' },
        ]}
        revealedLibraryCards={[]}
        cardMetaByName={meta}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'EnchantressBanner.selectUpToX' }));
    fireEvent.click(screen.getByRole('button', { name: 'EnchantressBanner.confirmDance' }));
    expect(onConfirmDanceOfTheManse).toHaveBeenCalledWith('90', 6, ['301', '302']);
  });

  it('renders Utopia Sprawl Forest & color picker and submits chosen Forest and color', () => {
    const onConfirmUtopiaSprawl = vi.fn();
    const landMeta = new Map<string, SeatCardMeta>([
      ...meta,
      ['Forest', { typeLine: 'Basic Land — Forest' }],
      ['Temple Garden', { typeLine: 'Land — Forest Plains' }],
    ]);
    render(
      <EnchantressPayoffBanner
        {...baseHandlers}
        onConfirmUtopiaSprawl={onConfirmUtopiaSprawl}
        prompt={{ kind: 'utopia_sprawl_setup', sourceCardId: '11' }}
        suspendedResurgent={null}
        tomProtected={false}
        ownCards={[
          { id: '10', name: 'Forest', scryfallId: '', slot: { row: 0, col: 0 }, subSlot: 0, tapped: false },
          { id: '12', name: 'Temple Garden', scryfallId: '', slot: { row: 0, col: 1 }, subSlot: 0, tapped: false },
          { id: '11', name: 'Utopia Sprawl', scryfallId: '', slot: { row: 1, col: 0 }, subSlot: 0, tapped: false },
        ]}
        graveyardCards={[]}
        revealedLibraryCards={[]}
        cardMetaByName={landMeta}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Temple Garden/ }));
    fireEvent.click(screen.getByRole('button', { name: 'PlayerInfoPanel.mana.U' }));
    expect(onConfirmUtopiaSprawl).toHaveBeenCalledWith('11', '12', 'U');
  });

  it('confirms Terra Trance transformation from the tap banner', () => {
    const onConfirmTerraTrance = vi.fn();
    render(
      <EnchantressPayoffBanner
        {...baseHandlers}
        onConfirmTerraTrance={onConfirmTerraTrance}
        prompt={{ kind: 'terra_trance', sourceCardId: '8' }}
        suspendedResurgent={null}
        tomProtected={false}
        graveyardCards={[]}
        revealedLibraryCards={[]}
        cardMetaByName={meta}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'EnchantressBanner.confirmTerraTrance' }));
    expect(onConfirmTerraTrance).toHaveBeenCalledWith('8');
  });
});
