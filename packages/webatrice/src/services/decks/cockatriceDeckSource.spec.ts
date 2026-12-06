import type { DeckMeta } from '@app/types';

import { parseMeta, serializeMeta } from './cockatriceDeckMetadata';

describe('deck source in meta', () => {
  const source = { provider: 'moxfield', url: 'https://moxfield.com/decks/abc', updatedAt: '2026-12-01T00:00:00Z' } as const;
  const meta: DeckMeta = { v: 1, updatedAt: '2026-12-02T00:00:00.000Z', source };

  it('round-trips through the comments trailer, next to a description', () => {
    const text = serializeMeta({ ...meta, description: 'my notes' });
    expect(text.startsWith('my notes')).toBe(true);
    expect(parseMeta(text)).toEqual({ ...meta, description: 'my notes' });
  });

  it('keeps a source without an update time', () => {
    const bare = { provider: 'archidekt', url: 'https://archidekt.com/decks/9' } as const;
    expect(parseMeta(serializeMeta({ ...meta, source: bare })).source).toEqual(bare);
  });

  it('drops a malformed source and writes nothing when there is none', () => {
    expect(parseMeta(JSON.stringify({ v: 1, updatedAt: 'x', source: { provider: 'other', url: 'u' } })).source).toBeUndefined();
    expect(parseMeta(JSON.stringify({ v: 1, updatedAt: 'x', source: { provider: 'moxfield' } })).source).toBeUndefined();
    expect(serializeMeta({ v: 1, updatedAt: 'x' })).toBe('');
  });
});
