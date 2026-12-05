import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { resolveFetchlandSpec, resolveLandRampSpellSpec } from '../SeatCard/landSearchRules';
import type { SeatCardMeta } from './useSeatCardMetadata';
import LandSearchBanner from './LandSearchBanner';

describe('LandSearchBanner', () => {
  const meta = new Map<string, SeatCardMeta>([
    ['Forest', { typeLine: 'Basic Land — Forest' }],
    ['Plains', { typeLine: 'Basic Land — Plains' }],
    ['Indatha Triome', { typeLine: 'Land — Plains Swamp Forest', cipt: true }],
    ['Sol Ring', { typeLine: 'Artifact' }],
  ]);

  const baseHandlers = {
    onCrackFetchland: vi.fn(),
    onStartRamp: vi.fn(),
    onConfirmSearch: vi.fn(),
    onFailToFind: vi.fn(),
    onConfirmPlazaProtect: vi.fn(),
    onDismiss: vi.fn(),
  };

  it('filters library cards for a fetchland and confirms on single click', () => {
    const onConfirmSearch = vi.fn();
    const spec = resolveFetchlandSpec('Flooded Strand')!;
    render(
      <LandSearchBanner
        {...baseHandlers}
        onConfirmSearch={onConfirmSearch}
        prompt={{ kind: 'search_library', spec }}
        ownCards={[]}
        revealedLibraryCards={[
          { id: '0', name: 'Sol Ring', scryfallId: '' },
          { id: '1', name: 'Forest', scryfallId: '' },
          { id: '2', name: 'Plains', scryfallId: '' },
          { id: '3', name: 'Indatha Triome', scryfallId: '' },
        ]}
        cardMetaByName={meta}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Sol Ring' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Forest' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Plains' }));
    expect(onConfirmSearch).toHaveBeenCalledWith(spec, ['2'], [], undefined);
  });

  it('supports split Battlefield + Hand selection for Cultivate', () => {
    const onConfirmSearch = vi.fn();
    const spec = resolveLandRampSpellSpec('Cultivate')!;
    render(
      <LandSearchBanner
        {...baseHandlers}
        onConfirmSearch={onConfirmSearch}
        prompt={{ kind: 'search_library', spec, stackCardId: '80' }}
        ownCards={[]}
        revealedLibraryCards={[
          { id: '1', name: 'Forest', scryfallId: '' },
          { id: '2', name: 'Plains', scryfallId: '' },
          { id: '3', name: 'Indatha Triome', scryfallId: '' },
        ]}
        cardMetaByName={meta}
      />,
    );

    // Indatha Triome is nonbasic -> excluded from Cultivate
    expect(screen.queryByRole('button', { name: /Indatha Triome/ })).toBeNull();

    // Pick Forest for battlefield, Plains for hand
    const forestButtons = screen.getAllByRole('button', { name: 'Forest' });
    fireEvent.click(forestButtons[0]);
    const plainsButtons = screen.getAllByRole('button', { name: 'Plains' });
    fireEvent.click(plainsButtons[plainsButtons.length - 1]);
    fireEvent.click(screen.getByRole('button', { name: 'LandSearchBanner.confirmSplit' }));

    expect(onConfirmSearch).toHaveBeenCalledWith(spec, ['1'], ['2'], '80');
  });
});
