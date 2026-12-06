import { describe, expect, it } from 'vitest';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import {
  LORE_COUNTER_ID,
  loreCounterValue,
  parseSagaChapters,
  resolveSagaBadge,
  resolveSagaInfo,
} from './sagaRules';

describe('sagaRules', () => {
  it('parses standard, shared-line, and 4-chapter Saga oracle texts', () => {
    const chapters = parseSagaChapters(
      'I, II — Destroy up to one target nonland permanent.\n'
      + 'III — Draw two cards.\n'
      + 'IV — Each opponent loses 4 life.',
    );
    expect(chapters).toEqual([
      { chapter: 1, roman: 'I', text: 'Destroy up to one target nonland permanent.' },
      { chapter: 2, roman: 'II', text: 'Destroy up to one target nonland permanent.' },
      { chapter: 3, roman: 'III', text: 'Draw two cards.' },
      { chapter: 4, roman: 'IV', text: 'Each opponent loses 4 life.' },
    ]);
  });

  it('treats the back face of a double-faced Saga as no longer a Saga', () => {
    const kamiWar: SeatCardMeta = {
      typeLine: 'Enchantment — Saga // Enchantment Creature — Dragon Spirit',
      layout: 'transform',
      faces: [
        { name: 'The Kami War', typeLine: 'Enchantment — Saga',
          text: 'I — Exile target nonland permanent.\nIII — Exile this Saga, then return it transformed.' },
        { name: 'O-Kagachi Made Manifest', typeLine: 'Enchantment Creature — Dragon Spirit' },
      ],
    };
    expect(resolveSagaInfo({ name: 'The Kami War' }, kamiWar)).toMatchObject({
      finalChapter: 3,
      hasReadAhead: false,
      transformTarget: { name: 'O-Kagachi Made Manifest' },
    });
    expect(resolveSagaInfo({ name: 'X' }, { typeLine: 'Enchantment — Saga', text: 'Read ahead\nI — a' })?.hasReadAhead).toBe(true);
    expect(resolveSagaInfo({ name: 'O-Kagachi Made Manifest' }, kamiWar)).toBeNull();
  });

  it('computes Saga badge state', () => {
    const bahamut: SeatCardMeta = {
      typeLine: 'Enchantment Creature — Saga Dragon',
      text: 'I, II — Destroy target permanent.\nIII — Draw two cards.\nIV — Mega Flare.',
    };
    expect(
      resolveSagaBadge(
        { name: 'Summon: Bahamut', counters: [{ id: LORE_COUNTER_ID, value: 2 }] },
        bahamut,
      ),
    ).toEqual({ currentLore: 2, finalChapter: 4 });
  });
});

describe('loreCounterValue', () => {
  it('reads the server named lore counter (id 103)', () => {
    expect(loreCounterValue({ counters: [{ id: 103, value: 2, counterType: 'lore' }] })).toBe(2);
  });
  it('still reads manual slot A', () => {
    expect(loreCounterValue({ counters: [{ id: LORE_COUNTER_ID, value: 1 }] })).toBe(1);
  });
});
