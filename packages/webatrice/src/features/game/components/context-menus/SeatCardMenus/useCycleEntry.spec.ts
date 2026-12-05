import { hasPlainCycling } from './useCycleEntry';

describe('hasPlainCycling', () => {
  it('matches a plain Cycling line', () => {
    expect(hasPlainCycling('Flying\nCycling {2} ({2}, Discard this card: Draw a card.)')).toBe(true);
    expect(hasPlainCycling('Cycling\u2014Pay 2 life.')).toBe(true);
  });

  it('ignores TypeCycling, other text and missing text', () => {
    expect(hasPlainCycling('Plainscycling {1}')).toBe(false);
    expect(hasPlainCycling('Draw a card. Cycling matters.')).toBe(false);
    expect(hasPlainCycling(undefined)).toBe(false);
  });
});
