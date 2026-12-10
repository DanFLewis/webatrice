import { scheduleScryfallRequest } from '../../../services/scryfall/scheduler';

import { buildSetPool, fetchPrereleaseSets, fetchSetPool, PrereleaseDataError, prereleaseSets, poolSize } from './setPool';

vi.mock('../../../services/scryfall/scheduler', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../services/scryfall/scheduler')>(),
  scheduleScryfallRequest: vi.fn(),
}));

const request = vi.mocked(scheduleScryfallRequest);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function card(name: string, rarity: string, extra: Record<string, unknown> = {}) {
  return { id: `id-${name}`, name, set: 'dsk', collector_number: '1', rarity, type_line: 'Creature — Human', ...extra };
}

afterEach(() => request.mockReset());

describe('prereleaseSets', () => {
  const set = (code: string, set_type: string, released_at: string, extra: Record<string, unknown> = {}) => ({
    code, name: code.toUpperCase(), set_type, released_at, card_count: 100, ...extra,
  });

  it('keeps released paper expansion and core sets, newest first', () => {
    const list = prereleaseSets([
      set('m21', 'core', '2020-07-03'),
      set('dsk', 'expansion', '2024-09-27'),
      set('ydsk', 'alchemy', '2024-10-01'),
      set('dmu', 'expansion', '2022-09-09', { digital: true }),
      set('fut', 'expansion', '2099-01-01'),
      set('cmm', 'masters', '2023-08-04'),
      set('emp', 'expansion', '2023-01-01', { card_count: 0 }),
    ], '2026-12-10');
    expect(list.map((s) => s.code)).toEqual(['dsk', 'm21']);
  });
});

describe('fetchPrereleaseSets', () => {
  it('reads Scryfall /sets', async () => {
    const dsk = { code: 'dsk', name: 'Duskmourn', set_type: 'expansion', released_at: '2024-09-27', card_count: 1 };
    request.mockResolvedValueOnce(json({ data: [dsk] }));
    await expect(fetchPrereleaseSets(undefined, '2026-01-01'))
      .resolves.toEqual([{ code: 'dsk', name: 'Duskmourn', releasedAt: '2024-09-27' }]);
    expect(request).toHaveBeenCalledWith('https://api.scryfall.com/sets', { signal: undefined });
  });

  it('throws when Scryfall fails', async () => {
    request.mockResolvedValueOnce(json({}, 500));
    await expect(fetchPrereleaseSets()).rejects.toBeInstanceOf(PrereleaseDataError);
  });
});

describe('buildSetPool', () => {
  it('buckets by rarity, splits out basics and keeps rare or mythic promos', () => {
    const pool = buildSetPool([
      card('Grunt', 'common', { image_uris: { normal: 'n.jpg' } }),
      card('Captain', 'uncommon'),
      card('Lord', 'rare'),
      card('Dragon', 'mythic'),
      card('Timeshifted', 'special'),
      card('Forest', 'common', { type_line: 'Basic Land — Forest' }),
      card('Flip', 'common', { card_faces: [{ image_uris: { normal: 'face.jpg' } }] }),
      card('Weird', 'unknown'),
    ], [card('Promo Lord', 'rare', { set: 'pdsk' }), card('Promo Grunt', 'common', { set: 'pdsk' })]);
    expect(pool.common.map((c) => c.name)).toEqual(['Grunt', 'Flip']);
    expect(pool.common[0].imageUri).toBe('n.jpg');
    expect(pool.common[1].imageUri).toBe('face.jpg');
    expect(pool.uncommon.map((c) => c.name)).toEqual(['Captain']);
    expect(pool.rare.map((c) => c.name)).toEqual(['Lord', 'Timeshifted']);
    expect(pool.mythic.map((c) => c.name)).toEqual(['Dragon']);
    expect(pool.basics.map((c) => c.name)).toEqual(['Forest']);
    expect(pool.promos.map((c) => c.name)).toEqual(['Promo Lord']);
    expect(poolSize(pool)).toBe(6);
  });
});

describe('fetchSetPool', () => {
  it('pages the booster search and treats a promo 404 as no promos', async () => {
    request
      .mockResolvedValueOnce(json({ data: [card('A', 'common')], has_more: true, next_page: 'https://api.scryfall.com/next' }))
      .mockResolvedValueOnce(json({ data: [card('B', 'rare')], has_more: false }))
      .mockResolvedValueOnce(json({ object: 'error', code: 'not_found' }, 404));
    const pool = await fetchSetPool('DSK');
    expect(pool.common.map((c) => c.name)).toEqual(['A']);
    expect(pool.rare.map((c) => c.name)).toEqual(['B']);
    expect(pool.promos).toEqual([]);
    expect(decodeURIComponent(request.mock.calls[0][0])).toContain('q=e:dsk is:booster');
    expect(request.mock.calls[1][0]).toBe('https://api.scryfall.com/next');
    expect(decodeURIComponent(request.mock.calls[2][0])).toContain('q=e:pdsk is:prerelease');
  });

  it('rejects with PrereleaseDataError on a server error', async () => {
    request.mockResolvedValueOnce(json({}, 503));
    await expect(fetchSetPool('dsk')).rejects.toBeInstanceOf(PrereleaseDataError);
  });
});
