import { castableFaceNames, shownFaceName } from './castFaces';

const faces = [{ name: 'Front' }, { name: 'Back' }];

describe('castableFaceNames', () => {
  it.each(['modal_dfc', 'adventure', 'split', 'omen', 'prepare'])('lists both faces of a %s card', (layout) => {
    expect(castableFaceNames({ layout, faces })).toEqual(['Front', 'Back']);
  });

  it('is empty for transform, normal and unknown cards', () => {
    expect(castableFaceNames({ layout: 'transform', faces })).toEqual([]);
    expect(castableFaceNames({ layout: 'normal' })).toEqual([]);
    expect(castableFaceNames(undefined)).toEqual([]);
    expect(castableFaceNames({ layout: 'modal_dfc', faces: [{ name: 'Front' }] })).toEqual([]);
  });
});

describe('shownFaceName', () => {
  it('shows the active face, else the card name', () => {
    expect(shownFaceName({ name: 'Front', activeFace: 'Back' })).toBe('Back');
    expect(shownFaceName({ name: 'Front' })).toBe('Front');
    expect(shownFaceName({ name: 'Front', activeFace: 'Back', faceDown: true })).toBe('Front');
  });
});
