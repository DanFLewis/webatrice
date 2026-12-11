import { FOIL_FINISHES } from '@app/types';

import { foilFinishOf, isFoilFinish } from './foilFinish';

describe('foilFinishOf', () => {
  it('is traditional foil for an ordinary printing', () => {
    expect(foilFinishOf({ finishes: ['nonfoil', 'foil'] })).toBe('traditional');
    expect(foilFinishOf({})).toBe('traditional');
  });

  it('is etched when etched is the only foil the printing comes in', () => {
    expect(foilFinishOf({ finishes: ['etched'] })).toBe('etched');
    expect(foilFinishOf({ finishes: ['nonfoil', 'etched'] })).toBe('etched');
    expect(foilFinishOf({ finishes: ['foil', 'etched'] })).toBe('traditional');
  });

  it.each([
    ['galaxyfoil', 'galaxy'],
    ['surgefoil', 'surge'],
    ['textured', 'textured'],
    ['raisedfoil', 'textured'],
    ['gilded', 'gilded'],
    ['halofoil', 'halo'],
    ['oilslick', 'oilslick'],
    ['rainbowfoil', 'rainbow'],
    ['doublerainbow', 'doublerainbow'],
    ['confettifoil', 'confetti'],
    ['stepandcompleat', 'stepandcompleat'],
    ['neonink', 'neonink'],
    ['fracturefoil', 'fracture'],
    ['ripplefoil', 'ripple'],
    ['silverfoil', 'silver'],
    ['dragonscalefoil', 'dragonscale'],
    ['singularityfoil', 'singularity'],
    ['cosmicfoil', 'cosmic'],
    ['manafoil', 'mana'],
  ])('reads the %s promo type as %s', (promo, finish) => {
    expect(foilFinishOf({ finishes: ['foil'], promo_types: ['boosterfun', promo] })).toBe(finish);
  });

  it('prefers the more specific treatment when a printing lists several', () => {
    expect(foilFinishOf({ promo_types: ['textured', 'stepandcompleat'] })).toBe('stepandcompleat');
  });

  it('knows its own finishes', () => {
    expect(FOIL_FINISHES.every(isFoilFinish)).toBe(true);
    expect(isFoilFinish('glitter')).toBe(false);
  });
});
