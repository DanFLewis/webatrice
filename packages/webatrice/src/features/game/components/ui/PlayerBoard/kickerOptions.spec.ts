import { describe, expect, it } from 'vitest';
import { kickerOptionsFromText, kickerParams } from './kickerOptions';

describe('kickerOptionsFromText', () => {
  it('reads kicker, multikicker and buyback lines', () => {
    expect(kickerOptionsFromText('Kicker {R} (You may pay an additional {R}.)\nDeal 2 damage.')).toEqual({
      kicker: true, multikicker: false, buyback: false,
    });
    expect(kickerOptionsFromText('Multikicker {2}{G}\nCreate a token.')?.multikicker).toBe(true);
    expect(kickerOptionsFromText('Buyback {3}\nDraw a card.')?.buyback).toBe(true);
  });

  it('ignores cards that only mention kicked in text or have no text', () => {
    expect(kickerOptionsFromText('If this spell was kicked, draw a card.')).toBeNull();
    expect(kickerOptionsFromText('Flying')).toBeNull();
    expect(kickerOptionsFromText(undefined)).toBeNull();
  });
});

describe('kickerParams', () => {
  it('sends nothing for the default choice', () => {
    expect(kickerParams(undefined)).toEqual({});
    expect(kickerParams({ kicks: 0, buyback: false })).toEqual({});
    expect(kickerParams({ kicks: 3, buyback: true })).toEqual({ kicks: 3, buyback: true });
  });
});

describe('alternative cost', () => {
  it('reads "rather than pay" and "without paying" forms, not reminder text', () => {
    expect(kickerOptionsFromText('You may pay {1}{U} rather than pay this spell\'s mana cost.\nCounter target spell.')).toEqual({
      kicker: false, multikicker: false, buyback: false, altCost: true,
    });
    expect(kickerOptionsFromText('If you control a commander, you may cast this spell without paying its mana cost.')?.altCost).toBe(true);
    expect(kickerOptionsFromText('Flash (You may cast it without paying its mana cost.)')).toBeNull();
  });

  it('sends alt_cost only when chosen', () => {
    expect(kickerParams({ kicks: 0, buyback: false, altCost: false })).toEqual({});
    expect(kickerParams({ kicks: 0, buyback: false, altCost: true })).toEqual({ altCost: true });
  });
});
