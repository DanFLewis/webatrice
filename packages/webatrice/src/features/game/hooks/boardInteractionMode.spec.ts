import { deriveBoardMode, modeClaimsCardPress } from './boardInteractionMode';

const armed = { playerId: 2, owner: 1 };
const blockPick = { attackerPlayerId: 2, attackerCardId: 3, owner: 1 };

describe('boardInteractionMode', () => {
  it('is idle with nothing active', () => {
    expect(deriveBoardMode({})).toEqual({ kind: 'idle' });
  });

  it('targeting beats every other mode', () => {
    expect(deriveBoardMode({ targeting: 'arrow', prompt: true, armed, blockPick }).kind).toBe('targeting');
  });

  it('a prompt beats combat picks, and attackers beat blockers', () => {
    expect(deriveBoardMode({ prompt: true, armed }).kind).toBe('prompt');
    expect(deriveBoardMode({ armed, blockPick }).kind).toBe('declaring-attackers');
    expect(deriveBoardMode({ blockPick }).kind).toBe('declaring-blockers');
  });

  it('claims presses only on the owner\'s cards for combat picks, and always for an arrow pick', () => {
    expect(modeClaimsCardPress(deriveBoardMode({ armed }), 1)).toBe(true);
    expect(modeClaimsCardPress(deriveBoardMode({ armed }), 2)).toBe(false);
    expect(modeClaimsCardPress(deriveBoardMode({ blockPick }), 1)).toBe(true);
    expect(modeClaimsCardPress(deriveBoardMode({ targeting: 'arrow' }), 9)).toBe(true);
    expect(modeClaimsCardPress(deriveBoardMode({ targeting: 'attach' }), 1)).toBe(false);
    expect(modeClaimsCardPress(deriveBoardMode({}), 1)).toBe(false);
  });
});
