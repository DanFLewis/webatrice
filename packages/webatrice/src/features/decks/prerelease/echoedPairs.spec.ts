import { echoedPairs, openPrereleaseKit, seededRng, type SealedCard, type SetPool } from './collation';

let id = 0;
function card(name: string, rarity: SealedCard['rarity'], extra: Partial<SealedCard> = {}): SealedCard {
  id += 1;
  return { name, rarity, set: 'fra', collectorNumber: String(id), scryfallId: `c${id}`, typeLine: 'Legendary Creature — Human', ...extra };
}
const echo = (name: string, rarity: SealedCard['rarity'] = 'uncommon') => card(name, rarity, { watermark: 'echoverse' });

function pool(): SetPool {
  return {
    common: Array.from({ length: 30 }, (_, i) => card(`Common ${i}`, 'common', { typeLine: 'Creature — Elf' })),
    uncommon: [
      card('Ghalta the Unstoppable', 'uncommon'), echo('Ghalta the Immovable'),
      card('Massacre Girl, Most Wanted', 'uncommon'), echo('Rescue Girl, First Responder'),
      card('Way of the Mentor', 'uncommon'), echo('Way of the Healer'),
      ...Array.from({ length: 12 }, (_, i) => card(`Uncommon ${i}`, 'uncommon', { typeLine: 'Instant' })),
    ],
    rare: [
      card('Vraska\'s Final Mercy', 'rare', { typeLine: 'Sorcery' }),
      card('Vraska, the Cutting Glare', 'rare'),
      echo('Vraska, Soul of Stone', 'rare'),
    ],
    mythic: [card('Chandra, Torch of Defiance', 'mythic'), echo('Chandra, Chill of Compliance', 'mythic')],
    basics: [],
    promos: [],
  };
}

describe('echoedPairs', () => {
  it('pairs each Echoverse legend with its Multiverse namesake, by alias where the names differ', () => {
    const pairs = echoedPairs(pool()).map(([e, m]) => [e.name, m.name]);
    expect(pairs).toEqual(expect.arrayContaining([
      ['Ghalta the Immovable', 'Ghalta the Unstoppable'],
      ['Rescue Girl, First Responder', 'Massacre Girl, Most Wanted'],
      ['Vraska, Soul of Stone', 'Vraska, the Cutting Glare'],
      ['Chandra, Chill of Compliance', 'Chandra, Torch of Defiance'],
    ]));
    expect(pairs.some(([e]) => e === 'Way of the Healer')).toBe(false);
    expect(pairs).toHaveLength(4);
  });

  it('is empty for a set without Echoverse cards', () => {
    const p = pool();
    for (const list of [p.uncommon, p.rare, p.mythic]) {
      list.forEach((c) => delete c.watermark);
    }
    expect(echoedPairs(p)).toEqual([]);
  });
});

describe('Play Boosters of a set with echoed pairs', () => {
  it('always hold both halves of at least one pair, keeping 14 cards', () => {
    const p = pool();
    const pairs = echoedPairs(p);
    for (let seed = 1; seed <= 40; seed++) {
      const kit = openPrereleaseKit(p, 'play', seededRng(seed));
      for (const pack of kit.packs) {
        expect(pack).toHaveLength(13);
        const names = new Set(pack.filter((c) => !c.foil).map((c) => c.name));
        expect(pairs.some(([e, m]) => names.has(e.name) && names.has(m.name))).toBe(true);
      }
    }
  });
});
