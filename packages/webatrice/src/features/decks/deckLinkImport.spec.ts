import type { TFunction } from 'i18next';

import {
  applyRefresh, diffDeckCards, diffIsEmpty, fallbackText, fetchableProvider, fetchedEntries, fetchedToParsedDeck, type FetchedDeck,
} from './deckLinkImport';
import type { ResolvedImportRow } from './deckImport';
import type { DeckCard, HydratedDeck } from './types';

const t = ((key: string, values?: Record<string, unknown>) => (values ? `${key}|${JSON.stringify(values)}` : key)) as unknown as TFunction;

const fetched: FetchedDeck = {
  kind: 'ok',
  provider: 'moxfield',
  deckName: 'Brago Flicker',
  decklist: 'Commander\n1 Brago, King Eternal (MH2) 12\n\nDeck\n1 Sol Ring (C21) 263\n3 Island\n\nSideboard\n1 Negate',
  commanders: ['Brago, King Eternal'],
  sourceUpdatedAt: '2026-12-01T00:00:00Z',
};

const card = (name: string, quantity: number, extra: Partial<DeckCard> = {}): DeckCard =>
  ({ name, quantity, category: 'main', lookupSource: 'dexie', ...extra });

describe('fetchableProvider', () => {
  it('fetches Moxfield and Archidekt only', () => {
    expect(fetchableProvider('https://moxfield.com/decks/abc')).toBe('moxfield');
    expect(fetchableProvider('https://archidekt.com/decks/12')).toBe('archidekt');
    expect(fetchableProvider('https://tappedout.net/mtg-decks/x/')).toBeNull();
    expect(fetchableProvider('https://deckstats.net/decks/1/2-x')).toBeNull();
    expect(fetchableProvider('nonsense')).toBeNull();
  });
});

describe('fallbackText', () => {
  it('gives each failure its own reason', () => {
    expect(fallbackText(t, { kind: 'blocked', message: '' }, 'Moxfield')).toContain('DeckLink.fallback.blocked');
    expect(fallbackText(t, { kind: 'not-found' }, 'Moxfield')).toContain('DeckLink.fallback.notFound');
    expect(fallbackText(t, { kind: 'rate-limited', retryAfterSeconds: 0 }, 'x')).toBe('DeckLink.fallback.rateLimited');
    expect(fallbackText(t, { kind: 'rate-limited', retryAfterSeconds: 30 }, 'x')).toContain('rateLimitedWait');
    expect(fallbackText(t, { kind: 'unavailable' }, 'x')).toBe('DeckLink.fallback.unavailable');
    expect(fallbackText(t, { kind: 'unsupported' }, 'x')).toBe('DeckLink.fallback.unsupported');
    expect(fallbackText(t, { kind: 'failed', message: '' }, 'x')).toBe('DeckLink.fallback.failed');
  });
});

describe('fetchedToParsedDeck', () => {
  it('names the deck, promotes the commander, keeps the sideboard and remembers the source', () => {
    const deck = fetchedToParsedDeck(fetched, ' https://moxfield.com/decks/abc ', 'moxfield');
    expect(deck.name).toBe('Brago Flicker');
    expect(deck.format).toBe('commander');
    expect(deck.meta.source).toEqual({
      provider: 'moxfield', url: 'https://moxfield.com/decks/abc', updatedAt: '2026-12-01T00:00:00Z',
    });
    expect(deck.cards.filter((c) => c.isCommander).map((c) => c.name)).toEqual(['Brago, King Eternal']);
    expect(deck.cards.find((c) => c.name === 'Island')?.quantity).toBe(3);
    expect(deck.cards.find((c) => c.name === 'Negate')?.category).toBe('sideboard');
    expect(deck.cards.find((c) => c.name === 'Sol Ring')).toMatchObject({ set: 'C21', collectorNumber: '263' });
  });

  it('trusts the returned commanders over headings, forcing them into the main deck', () => {
    const deck = fetchedToParsedDeck(
      { ...fetched, decklist: '1 Sol Ring\n\nSideboard\n1 Zur the Enchanter', commanders: ['Zur the Enchanter'] },
      'u',
      'archidekt',
    );
    expect(deck.cards.find((c) => c.name === 'Zur the Enchanter')).toMatchObject({ isCommander: true, category: 'main' });
    expect(deck.meta.source?.provider).toBe('archidekt');
  });

  it('lists a returned commander once when the decklist also carries it in the main deck', () => {
    const deck = fetchedToParsedDeck(
      { ...fetched, decklist: '1 Zur the Enchanter\n1 Sol Ring\n\nCommander\n1 Zur the Enchanter', commanders: ['Zur the Enchanter'] },
      'u',
      'archidekt',
    );
    expect(deck.cards.filter((c) => c.name === 'Zur the Enchanter')).toHaveLength(1);
    expect(deck.cards.find((c) => c.name === 'Zur the Enchanter')).toMatchObject({ isCommander: true, quantity: 1 });
  });

  it('omits the update time when the server sent none', () => {
    expect(fetchedToParsedDeck({ ...fetched, sourceUpdatedAt: '' }, 'u', 'moxfield').meta.source)
      .toEqual({ provider: 'moxfield', url: 'u' });
  });
});

describe('diffDeckCards', () => {
  const current = [
    card('Brago, King Eternal', 1, { isCommander: true }), card('Sol Ring', 1), card('Island', 3),
    card('Negate', 1, { category: 'sideboard' }),
  ];

  it('is empty when nothing moved', () => {
    expect(diffIsEmpty(diffDeckCards(current, current))).toBe(true);
  });

  it('lists added, removed, count changes and a commander change', () => {
    const incoming = [
      card('Zur the Enchanter', 1, { isCommander: true }), card('Sol Ring', 1), card('Island', 5), card('Arcane Signet', 1),
    ];
    const diff = diffDeckCards(current, incoming);
    expect(diff.added.map((c) => c.name)).toEqual(['Arcane Signet', 'Zur the Enchanter']);
    expect(diff.removed.map((c) => c.name)).toEqual(['Brago, King Eternal', 'Negate']);
    expect(diff.changed).toEqual([{ name: 'Island', zone: 'main', from: 3, to: 5 }]);
    expect(diff.commanders).toEqual({ from: ['Brago, King Eternal'], to: ['Zur the Enchanter'] });
  });

  it('treats a card moving between main and sideboard as removed plus added, and ignores sub-zone cards', () => {
    const diff = diffDeckCards(
      [card('Island', 1), card('Token', 1, { zonePath: ['tokens'] })],
      [card('Island', 1, { category: 'sideboard' })],
    );
    expect(diff.added).toHaveLength(1);
    expect(diff.removed).toHaveLength(1);
    expect(diff.removed[0].name).toBe('Island');
  });
});

describe('applyRefresh', () => {
  const deck: HydratedDeck = {
    name: 'Mine',
    format: 'commander',
    meta: { v: 1, updatedAt: 't', source: { provider: 'moxfield', url: 'u', updatedAt: 'old' } },
    cards: [card('Sol Ring', 1, { set: 'LTC', collectorNumber: '1' }), card('Island', 3), card('Note', 1, { zonePath: ['maybeboard'] })],
  };
  const row = (name: string, quantity: number, extra = {}): ResolvedImportRow => ({
    entry: { name, quantity, category: 'main', ...extra },
    lookup: { found: false, source: 'unknown', name, printings: [] },
  });

  it('follows the provider, keeps chosen printings, names and sub-zones, and moves the source time', () => {
    const next = applyRefresh(deck, [row('Sol Ring', 1), row('Island', 4), row('Brago, King Eternal', 1, { isCommander: true })], fetched);
    expect(next.name).toBe('Mine');
    expect(next.cards.find((c) => c.name === 'Sol Ring')?.set).toBe('LTC');
    expect(next.cards.find((c) => c.name === 'Island')?.quantity).toBe(4);
    expect(next.cards.find((c) => c.name === 'Brago, King Eternal')?.isCommander).toBe(true);
    expect(next.cards.find((c) => c.name === 'Note')).toBeDefined();
    expect(next.meta.source).toEqual({ provider: 'moxfield', url: 'u', updatedAt: '2026-12-01T00:00:00Z' });
    expect(deck.meta.source?.updatedAt).toBe('old');
  });

  it('clears a commander mark the provider no longer has', () => {
    const marked = { ...deck, cards: [card('Sol Ring', 1, { isCommander: true })] };
    expect(applyRefresh(marked, [row('Sol Ring', 1)], fetched).cards[0].isCommander).toBeUndefined();
  });
});

describe('fetchedEntries', () => {
  it('returns the cards that will be looked up', () => {
    expect(fetchedEntries(fetched).map((e) => e.name)).toEqual(['Brago, King Eternal', 'Sol Ring', 'Island', 'Negate']);
  });
});
