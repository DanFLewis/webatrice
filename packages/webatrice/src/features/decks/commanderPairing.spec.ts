import { canTakeSecondCommander, commanderPairStatus } from './commanderPairing';

const partnerA = { name: 'Thrasios', text: 'Partner\n{4}: Scry 1.', typeLine: 'Legendary Creature' };
const partnerB = { name: 'Tymna', text: 'Flying\nPartner', typeLine: 'Legendary Creature' };
const plain = { name: 'Atraxa', text: 'Flying, vigilance', typeLine: 'Legendary Creature' };

describe('commanderPairStatus', () => {
  it('accepts two Partner commanders', () => {
    expect(commanderPairStatus(partnerA, partnerB)).toBe('legal');
  });

  it('accepts Partner with only when each names the other', () => {
    const a = { name: 'Pir', text: 'Partner with Toothy, Imaginary Friend (When this enters...)' };
    const b = { name: 'Toothy, Imaginary Friend', text: 'Partner with Pir' };
    expect(commanderPairStatus(a, b)).toBe('legal');
    expect(commanderPairStatus(a, partnerB)).toBe('illegal');
    expect(commanderPairStatus(a, { ...b, text: 'Partner with Someone Else' })).toBe('illegal');
  });

  it('does not treat Partner with as plain Partner', () => {
    const pw = { name: 'Pir', text: 'Partner with Toothy' };
    expect(commanderPairStatus(pw, partnerA)).toBe('illegal');
  });

  it('accepts a Choose a Background commander with a Background', () => {
    const chooser = { name: 'Wilson', text: 'Choose a Background', typeLine: 'Legendary Creature' };
    const bg = { name: 'Raised by Giants', text: 'Commander creatures you own have...', typeLine: 'Legendary Enchantment - Background' };
    expect(commanderPairStatus(chooser, bg)).toBe('legal');
    expect(commanderPairStatus(plain, bg)).toBe('illegal');
  });

  it('accepts Friends forever pairs and Doctor\'s companion with a Doctor', () => {
    const f = { name: 'A', text: 'Friends forever' };
    expect(commanderPairStatus(f, { name: 'B', text: 'Friends forever' })).toBe('legal');
    const companion = { name: 'Rose', text: 'Doctor\'s companion' };
    const doctor = { name: 'Ten', text: 'x', typeLine: 'Legendary Creature - Time Lord Doctor' };
    expect(commanderPairStatus(companion, doctor)).toBe('legal');
  });

  it('flags two commanders without a pairing keyword', () => {
    expect(commanderPairStatus(plain, partnerA)).toBe('illegal');
  });

  it('stays quiet when oracle text is unknown', () => {
    expect(commanderPairStatus({ name: 'A' }, plain)).toBe('unknown');
  });
});

describe('canTakeSecondCommander', () => {
  it('is false for a commander with no pairing text, true when text is unknown or has a keyword', () => {
    expect(canTakeSecondCommander(plain)).toBe(false);
    expect(canTakeSecondCommander({ name: 'x' })).toBe(true);
    expect(canTakeSecondCommander(partnerA)).toBe(true);
  });
});
