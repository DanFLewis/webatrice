import { describe, expect, it } from 'vitest';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import {
  LORE_COUNTER_ID,
  parseSagaChapters,
  resolveSagaBadge,
  resolveSagaInfo,
  sagaFinalChapterWatchers,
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

  it('detects Read ahead from Barbara Wright and transform targets on double-faced Sagas', () => {
    const kamiWar: SeatCardMeta = {
      typeLine: 'Enchantment — Saga // Enchantment Creature — Dragon Spirit',
      layout: 'transform',
      faces: [
        {
          name: 'The Kami War',
          typeLine: 'Enchantment — Saga',
          text: 'I — Exile target nonland permanent.\nII — Return target permanent.\nIII — Exile this Saga, then return it transformed.',
        },
        {
          name: 'O-Kagachi Made Manifest',
          typeLine: 'Enchantment Creature — Dragon Spirit',
          colors: ['W', 'U', 'B', 'R', 'G'],
          power: '6',
          toughness: '6',
        },
      ],
    };

    const withoutBarbara = resolveSagaInfo({ name: 'The Kami War' }, kamiWar, []);
    expect(withoutBarbara).toMatchObject({
      finalChapter: 3,
      hasReadAhead: false,
      transformTarget: { name: 'O-Kagachi Made Manifest', pt: '6/6', color: 'm' },
    });

    const withBarbara = resolveSagaInfo(
      { name: 'The Kami War' },
      kamiWar,
      [{ name: 'Barbara Wright' }],
    );
    expect(withBarbara?.hasReadAhead).toBe(true);

    // Back face is no longer a Saga
    expect(resolveSagaInfo({ name: 'O-Kagachi Made Manifest' }, kamiWar, [])).toBeNull();
  });

  it('computes Saga badge state and detects final-chapter watchers', () => {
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

    expect(
      sagaFinalChapterWatchers([
        { name: 'Tom Bombadil' },
        { name: 'Narci, Fable Singer' },
        { name: 'Historian\'s Boon', faceDown: true },
      ]),
    ).toEqual(['Tom Bombadil', 'Narci, Fable Singer']);
  });
});
