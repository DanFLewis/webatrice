import { attackerHint, blockerHint, hintPT } from './combatHints';

const base = { tapped: false, pt: '2/2' };

describe('combatHints', () => {
  it('passes an untapped, awake creature for both roles', () => {
    expect(attackerHint(base)).toEqual({ legal: true });
    expect(blockerHint(base)).toEqual({ legal: true });
  });

  it('dims tapped creatures with a reason', () => {
    expect(attackerHint({ ...base, tapped: true })).toEqual({ legal: false, reason: 'tapped' });
    expect(blockerHint({ ...base, tapped: true })).toEqual({ legal: false, reason: 'tapped' });
  });

  it('dims summoning-sick attackers but not blockers', () => {
    expect(attackerHint({ ...base, summoningSick: true })).toEqual({ legal: false, reason: 'summoningSick' });
    expect(blockerHint({ ...base, summoningSick: true })).toEqual({ legal: true });
    // Haste (a static such as an all-creatures-have-haste enchantment, or a pump) lets a sick creature attack.
    expect(attackerHint({ ...base, summoningSick: true, hasHaste: true })).toEqual({ legal: true });
    expect(attackerHint({ ...base, summoningSick: true, hasHaste: false })).toEqual({ legal: false, reason: 'summoningSick' });
  });

  it('dims permanents without a P/T as not creatures', () => {
    expect(attackerHint({ tapped: false })).toEqual({ legal: false, reason: 'notCreature' });
    expect(blockerHint({ tapped: false, pt: '  ' })).toEqual({ legal: false, reason: 'notCreature' });
  });

  it('treats a face-down creature with P/T as a creature', () => {
    expect(attackerHint({ ...base, faceDown: true })).toEqual({ legal: true });
  });

  it('falls back to the printed P/T of a printed creature when the server has none', () => {
    expect(hintPT('', { creature: true, pt: '9/9' })).toBe('9/9');
    expect(hintPT(undefined, { creature: true, pt: '9/9' })).toBe('9/9');
    expect(hintPT('3/3', { creature: true, pt: '9/9' })).toBe('3/3');
    expect(hintPT('', { creature: false, pt: '3/2' })).toBeUndefined();
    expect(attackerHint({ tapped: false, pt: hintPT('', { creature: true, pt: '9/9' }) })).toEqual({ legal: true });
  });
});
