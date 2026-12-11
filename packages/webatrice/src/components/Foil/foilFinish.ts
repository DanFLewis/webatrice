/**
 * Foil finishes (webatrice#287). Each is drawn by `Foil.css` as a light layer over the card art; Scryfall says which a
 * printing has through `finishes` (nonfoil / foil / etched) and `promo_types` (galaxyfoil, surgefoil, …).
 */
export const FOIL_FINISHES = [
  'traditional',
  'etched',
  'galaxy',
  'surge',
  'textured',
  'gilded',
  'halo',
  'oilslick',
  'rainbow',
  'doublerainbow',
  'confetti',
  'stepandcompleat',
  'neonink',
  'fracture',
  'ripple',
  'silver',
  'dragonscale',
  'singularity',
  'cosmic',
  'mana',
] as const;

export type FoilFinish = (typeof FOIL_FINISHES)[number];

/** Scryfall `promo_types` entries that name a foil treatment, in the order they win when a printing lists several. */
const PROMO_FINISH: ReadonlyArray<readonly [string, FoilFinish]> = [
  ['stepandcompleat', 'stepandcompleat'],
  ['oilslick', 'oilslick'],
  ['galaxyfoil', 'galaxy'],
  ['surgefoil', 'surge'],
  ['halofoil', 'halo'],
  ['textured', 'textured'],
  ['raisedfoil', 'textured'],
  ['gilded', 'gilded'],
  ['doublerainbow', 'doublerainbow'],
  ['rainbowfoil', 'rainbow'],
  ['confettifoil', 'confetti'],
  ['neonink', 'neonink'],
  ['fracturefoil', 'fracture'],
  ['ripplefoil', 'ripple'],
  ['silverfoil', 'silver'],
  ['dragonscalefoil', 'dragonscale'],
  ['singularityfoil', 'singularity'],
  ['cosmicfoil', 'cosmic'],
  ['manafoil', 'mana'],
];

export interface ScryfallFinishData {
  finishes?: readonly string[];
  promo_types?: readonly string[];
}

/**
 * The finish a foil copy of this printing has: a named foil treatment from its promo types, etched when that's the
 * only foil it comes in, otherwise traditional foil.
 */
export function foilFinishOf(card: ScryfallFinishData): FoilFinish {
  const promos = new Set(card.promo_types ?? []);
  const named = PROMO_FINISH.find(([promo]) => promos.has(promo));
  if (named) {
    return named[1];
  }
  const finishes = card.finishes ?? [];
  return finishes.includes('etched') && !finishes.includes('foil') ? 'etched' : 'traditional';
}

export function isFoilFinish(value: unknown): value is FoilFinish {
  return typeof value === 'string' && (FOIL_FINISHES as readonly string[]).includes(value);
}
