import { isLethalDamage, toughnessOf } from './damage';

describe('toughnessOf', () => {
  it.each([
    ['2/3', 3],
    ['0/0', 0],
    ['4/-1', -1],
    [' 1/ 5 ', 5],
  ])('reads %s as %d', (pt, expected) => {
    expect(toughnessOf(pt)).toBe(expected);
  });

  it.each([undefined, '', '3', '*/*', '2/*', '1/1+*', '2/'])('is unknown for %p', (pt) => {
    expect(toughnessOf(pt)).toBeNull();
  });
});

describe('isLethalDamage', () => {
  it('is lethal at or above toughness', () => {
    expect(isLethalDamage(3, '2/3')).toBe(true);
    expect(isLethalDamage(4, '2/3')).toBe(true);
  });

  it('is not lethal below toughness', () => {
    expect(isLethalDamage(2, '2/3')).toBe(false);
  });

  it('is never lethal with no damage, even on a 0-toughness creature', () => {
    expect(isLethalDamage(0, '0/0')).toBe(false);
    expect(isLethalDamage(undefined, '0/0')).toBe(false);
  });

  it('is not lethal when toughness is unknown', () => {
    expect(isLethalDamage(5, '*/*')).toBe(false);
    expect(isLethalDamage(5, undefined)).toBe(false);
  });
});
