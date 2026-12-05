import { CardDTO, lookupCard, type LookupResult } from '@app/services';

import { readCardPlacement } from './readCardPlacement';

vi.mock('@app/services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@app/services')>()),
  lookupCard: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readCardPlacement', () => {
  it('uses the matching face typeLine and P/T for a dual-faced card back face', async () => {
    vi.spyOn(CardDTO, 'get').mockResolvedValue(undefined);
    const mdfc: LookupResult = {
      found: true,
      source: 'scryfall',
      name: 'Kazandu Mammoth // Kazandu Valley',
      typeLine: 'Creature — Elephant // Land',
      power: '3',
      toughness: '3',
      layout: 'modal_dfc',
      printings: [],
      faces: [
        { name: 'Kazandu Mammoth', typeLine: 'Creature — Elephant', power: '3', toughness: '3' },
        { name: 'Kazandu Valley', typeLine: 'Land' },
      ],
    };
    vi.mocked(lookupCard).mockResolvedValue(mdfc);

    await expect(readCardPlacement('Kazandu Valley')).resolves.toEqual({
      tableRow: undefined,
      typeLine: 'Land',
      pt: undefined,
      cipt: undefined,
    });

    await expect(readCardPlacement('Kazandu Mammoth')).resolves.toEqual({
      tableRow: undefined,
      typeLine: 'Creature — Elephant',
      pt: '3/3',
      cipt: undefined,
    });
  });
});
