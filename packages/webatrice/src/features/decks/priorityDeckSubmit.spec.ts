import { buildPrioritySubmission, priorityDecklistLines, prioritySubmitUi } from './priorityDeckSubmit';
import type { PriorityDeck } from './priorityDeck';

const deck: PriorityDeck = {
  name: 'Kenrith / Tymna',
  commanders: ['Tymna the Weaver', 'Thrasios, Triton Hero'],
  cards: [
    { name: 'Tymna the Weaver', quantity: 1 },
    { name: 'Thrasios, Triton Hero', quantity: 1 },
    { name: 'Island', quantity: 12 },
  ],
};

describe('priority deck submission command', () => {
  it('lists every card, commanders included, as N Card Name lines', () => {
    expect(priorityDecklistLines(deck)).toBe('1 Tymna the Weaver\n1 Thrasios, Triton Hero\n12 Island');
  });

  it('joins partners with " + " and passes url and notes', () => {
    expect(buildPrioritySubmission(deck, { url: 'https://x.test/1', notes: 'combo' })).toEqual({
      deckName: 'Kenrith / Tymna',
      commander: 'Tymna the Weaver + Thrasios, Triton Hero',
      url: 'https://x.test/1',
      notes: 'combo',
      decklist: '1 Tymna the Weaver\n1 Thrasios, Triton Hero\n12 Island',
    });
  });
});

describe('banner card', () => {
  it('is sent when the deck has one and omitted otherwise', () => {
    expect(buildPrioritySubmission(deck, { bannerCard: ' Tymna the Weaver ' })).toMatchObject({ bannerCard: 'Tymna the Weaver' });
    expect(Object.hasOwn(buildPrioritySubmission(deck, { bannerCard: ' ' }), 'bannerCard')).toBe(false);
    expect(Object.hasOwn(buildPrioritySubmission(deck), 'bannerCard')).toBe(false);
  });
});

describe('prioritySubmitUi', () => {
  it('thanks on ok', () => {
    expect(prioritySubmitUi({ kind: 'ok', cardLines: 3, itemId: 'deck-1' })).toEqual({ kind: 'thanks', itemId: 'deck-1' });
  });

  it('rounds the wait up to whole hours, at least one', () => {
    expect(prioritySubmitUi({ kind: 'rate-limited', retryAfterSeconds: 7200 })).toEqual({ kind: 'rate-limited', hours: 2 });
    expect(prioritySubmitUi({ kind: 'rate-limited', retryAfterSeconds: 7201 })).toEqual({ kind: 'rate-limited', hours: 3 });
    expect(prioritySubmitUi({ kind: 'rate-limited', retryAfterSeconds: 0 })).toEqual({ kind: 'rate-limited', hours: 1 });
  });

  it('shows the server message on invalid', () => {
    expect(prioritySubmitUi({ kind: 'invalid', message: 'decklist too long' })).toEqual({ kind: 'invalid', message: 'decklist too long' });
  });

  it('falls back to GitHub when not configured or refused', () => {
    expect(prioritySubmitUi({ kind: 'not-configured' })).toEqual({ kind: 'github' });
    expect(prioritySubmitUi({ kind: 'refused' })).toEqual({ kind: 'github' });
  });

  it('reports a failure', () => {
    expect(prioritySubmitUi({ kind: 'failed', message: '' })).toEqual({ kind: 'failed', message: '' });
  });
});
