import { describe, expect, it, vi } from 'vitest';
import { fetchAdvertisedAltCosts, kickerOptionsFromText, kickerParams, withAdvertisedAltCost } from './kickerOptions';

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
  it('no longer guesses from rules text', () => {
    expect(kickerOptionsFromText('You may pay {1}{U} rather than pay this spell\'s mana cost.\nCounter target spell.')).toBeNull();
    expect(kickerOptionsFromText('If you control a commander, you may cast this spell without paying its mana cost.')).toBeNull();
  });

  it('offers the alternative cost the server advertises and can charge', () => {
    const alt = { index: 0, text: 'Pay 1 life and exile a blue card.', cost: 'PayLife<1>', automated: true, reason: '' };
    expect(withAdvertisedAltCost(null, [alt])).toEqual({
      kicker: false, multikicker: false, buyback: false, altCost: true, altCostLabel: 'Pay 1 life and exile a blue card.',
    });
    const kicker = { kicker: true, multikicker: false, buyback: false };
    expect(withAdvertisedAltCost(kicker, [{ ...alt, text: '' }])).toEqual({ ...kicker, altCost: true });
    expect(withAdvertisedAltCost(kicker, [{ ...alt, automated: false, reason: 'unreadable' }])).toBe(kicker);
    expect(withAdvertisedAltCost(null, [])).toBeNull();
    expect(withAdvertisedAltCost(null, undefined)).toBeNull();
  });

  it('asks the server, and the face for a multi-face card', async () => {
    const alt = { index: 0, text: 'Free', cost: '0', automated: true, reason: '' };
    const base = { status: 'automated' as const, reasons: [], summary: '', abilities: [] };
    const query = vi.fn()
      .mockResolvedValueOnce({ ...base, faceNames: ['A', 'B'], altCosts: [] })
      .mockResolvedValueOnce({ ...base, faceNames: ['A'], altCosts: [alt] });
    await expect(fetchAdvertisedAltCosts(query, 3, 'A')).resolves.toEqual([alt]);
    expect(query).toHaveBeenLastCalledWith(3, { cardName: 'A', faceName: 'A' });
    await expect(fetchAdvertisedAltCosts(null, 3, 'A')).resolves.toEqual([]);
    await expect(fetchAdvertisedAltCosts(vi.fn().mockRejectedValue(new Error('x')), 3, 'A')).resolves.toEqual([]);
  });

  it('sends alt_cost only when chosen', () => {
    expect(kickerParams({ kicks: 0, buyback: false, altCost: false })).toEqual({});
    expect(kickerParams({ kicks: 0, buyback: false, altCost: true })).toEqual({ altCost: true });
  });
});
