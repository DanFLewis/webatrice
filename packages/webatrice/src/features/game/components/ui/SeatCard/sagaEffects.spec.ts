import { describe, expect, it } from 'vitest';

import {
  appendAnnotation,
  manaValueOf,
} from './sagaEffects';

describe('sagaEffects helpers', () => {
  it('computes manaValueOf from cmc or Scryfall manaCost symbols', () => {
    expect(manaValueOf({ cmc: 5 })).toBe(5);
    expect(manaValueOf({ manaCost: '{3}{W}{U}' })).toBe(5);
    expect(manaValueOf({ manaCost: '{X}{G}{G}' })).toBe(2);
    expect(manaValueOf({ manaCost: '{2/W}{R}' })).toBe(3);
    expect(manaValueOf(undefined)).toBe(0);
  });

  it('parses and appends annotations cleanly', () => {
    expect(appendAnnotation('', 'Indestructible')).toBe('Indestructible');
    expect(appendAnnotation('Indestructible', 'Indestructible')).toBe('Indestructible');
    expect(appendAnnotation('Indestructible', 'Lifelink')).toBe('Indestructible; Lifelink');
  });
});
