import { act, waitFor } from '@testing-library/react';

import { lookupCards, parseCod } from '@app/services';
import { connectedState, createMockWebClient, renderWithProviders } from '../../../__test-utils__';
import { useDeckImportFlow, type DeckImportFlow } from './useDeckImportFlow';
import type { FetchedDeck } from '../deckLinkImport';

vi.mock('@app/services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@app/services')>()),
  lookupCards: vi.fn(),
}));

let flow: DeckImportFlow;
let imported: string[] = [];
function Probe() {
  flow = useDeckImportFlow(true, (xml) => {
    imported.push(xml);
  });
  return null;
}

const fetched: FetchedDeck = {
  kind: 'ok', provider: 'moxfield', deckName: 'Brago Flicker', commanders: ['Brago, King Eternal'],
  decklist: 'Commander\n1 Brago, King Eternal\n\nDeck\n1 Sol Ring', sourceUpdatedAt: '2026-12-01T00:00:00Z',
};

beforeEach(() => {
  imported = [];
  vi.mocked(lookupCards).mockResolvedValue(new Map());
});

describe('importFetched', () => {
  it('reviews the fetched deck and saves its name, commander and source in the .cod', async () => {
    renderWithProviders(<Probe />, { preloadedState: connectedState, webClient: createMockWebClient() });
    await act(() => flow.importFetched(fetched, 'https://moxfield.com/decks/abc'));
    await waitFor(() => expect(flow.phase).toBe('review'));
    expect(flow.name).toBe('Brago Flicker');
    expect(flow.format).toBe('commander');
    act(() => flow.confirm());
    const cod = parseCod(imported[0]);
    expect(cod.name).toBe('Brago Flicker');
    expect(cod.cards.find((c) => c.isCommander)?.name).toBe('Brago, King Eternal');
    expect(cod.meta.source).toEqual({ provider: 'moxfield', url: 'https://moxfield.com/decks/abc', updatedAt: '2026-12-01T00:00:00Z' });
  });

  it('reports an empty fetched list instead of reviewing it', async () => {
    renderWithProviders(<Probe />, { preloadedState: connectedState, webClient: createMockWebClient() });
    await act(() => flow.importFetched({ ...fetched, decklist: '' }, 'https://moxfield.com/decks/abc'));
    expect(flow.phase).toBe('input');
    expect(flow.error).toBe('DeckImport.error.noCards');
  });
});
