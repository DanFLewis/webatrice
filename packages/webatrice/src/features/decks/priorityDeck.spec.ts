import {
  parseCommanderField,
  priorityCardCount,
  priorityCommanderPrefill,
  priorityDeckFromDeck,
  priorityDeckFromText,
  priorityDeckProblems,
  priorityIssueBody,
  priorityIssueTitle,
  serializePriorityDeck,
} from './priorityDeck';
import type { DeckCard, HydratedDeck } from './types';

function card(name: string, quantity: number, extra: Partial<DeckCard> = {}): DeckCard {
  return { name, quantity, category: 'main', lookupSource: 'dexie', ...extra };
}

const deck: HydratedDeck = {
  name: 'Brago Flicker',
  meta: { v: 1, updatedAt: '2026-01-01T00:00:00.000Z' },
  format: 'commander',
  cards: [
    card('Brago, King Eternal', 1, { isCommander: true }),
    card('Sol Ring', 1),
    card('Island', 30),
    card('Island', 2),
    card('Negate', 1, { category: 'sideboard' }),
  ],
};

describe('priorityDeck serializer', () => {
  it('writes headers, commander and mainboard only, merging duplicates', () => {
    const pd = priorityDeckFromDeck(deck);
    expect(serializePriorityDeck(pd, { url: 'https://archidekt.com/decks/1' })).toBe([
      '# name: Brago Flicker',
      '# commander: Brago, King Eternal',
      '# url: https://archidekt.com/decks/1',
      '1 Brago, King Eternal',
      '1 Sol Ring',
      '32 Island',
    ].join('\n'));
    expect(priorityCardCount(pd)).toBe(34);
  });

  it('omits the url line when empty and joins partner commanders', () => {
    const pd = priorityDeckFromDeck({
      ...deck,
      cards: [card('Tymna the Weaver', 1, { isCommander: true }), card('Thrasios, Triton Hero', 1, { isCommander: true })],
    });
    const text = serializePriorityDeck(pd);
    expect(text).toContain('# commander: Tymna the Weaver + Thrasios, Triton Hero');
    expect(text).not.toContain('# url');
  });

  it('quotes notes so they cannot read as card lines', () => {
    const body = priorityIssueBody(priorityDeckFromDeck(deck), { notes: '3 combos\nPanharmonicon matters' });
    expect(body.split('\n').slice(-3)).toEqual(['> **Notes**', '> 3 combos', '> Panharmonicon matters']);
  });

  it('builds the title', () => {
    expect(priorityIssueTitle('  Brago   Flicker ')).toBe('Priority deck: Brago Flicker');
  });

  it('parses a pasted list, dropping sideboard and maybeboard', () => {
    const text = [
      'Commander', '1 Atraxa, Praetors\' Voice', '', 'Deck', '1 Sol Ring', '2 Forest', '',
      'Sideboard', '1 Negate', '', 'Maybeboard', '1 Mana Crypt',
    ].join('\n');
    const pd = priorityDeckFromText(text, 'Pasted');
    expect(pd.name).toBe('Pasted');
    expect(pd.commanders).toEqual(['Atraxa, Praetors\' Voice']);
    expect(pd.cards.map((c) => c.name)).toEqual(['Atraxa, Praetors\' Voice', 'Sol Ring', 'Forest']);
  });

  it('reports problems', () => {
    expect(priorityDeckProblems({ name: '', commanders: [], cards: [] })).toEqual(['no-cards', 'no-name', 'no-commander']);
    expect(priorityDeckProblems(priorityDeckFromDeck(deck))).toEqual([]);
  });

  it('splits the commander field', () => {
    expect(parseCommanderField('A, B; C + D')).toEqual(['A, B', 'C', 'D']);
  });
});

describe('priorityCommanderPrefill', () => {
  it('prefers the banner card', () => {
    expect(priorityCommanderPrefill({ ...deck, bannerCard: 'Sol Ring' })).toBe('Sol Ring');
  });

  it('joins command-zone and sideboard commanders without a banner, empty with none', () => {
    const partners = {
      ...deck,
      cards: [
        card('Tymna the Weaver', 1, { isCommander: true }),
        card('Thrasios, Triton Hero', 1, { isCommander: true, category: 'sideboard' }),
      ],
    };
    expect(priorityCommanderPrefill(partners)).toBe('Tymna the Weaver + Thrasios, Triton Hero');
    expect(priorityCommanderPrefill({ ...deck, cards: [card('Sol Ring', 1)] })).toBe('');
  });
});
