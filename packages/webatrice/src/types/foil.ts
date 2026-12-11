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
