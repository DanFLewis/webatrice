import { attackerHint, blockerHint } from './combatHints';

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
  });

  it('dims permanents without a P/T as not creatures', () => {
    expect(attackerHint({ tapped: false })).toEqual({ legal: false, reason: 'notCreature' });
    expect(blockerHint({ tapped: false, pt: '  ' })).toEqual({ legal: false, reason: 'notCreature' });
  });

  it('treats a face-down creature with P/T as a creature', () => {
    expect(attackerHint({ ...base, faceDown: true })).toEqual({ legal: true });
  });
});
