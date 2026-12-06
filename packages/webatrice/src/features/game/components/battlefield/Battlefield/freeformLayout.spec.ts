import { applyFreeform, freeToPx, hasFreePosition, isFieldFreeform, pxToFree, type FreeformArea } from './freeformLayout';

const AREA: FreeformArea = { width: 1100, height: 600, cardWidth: 100, cardHeight: 100, mirrored: false };

describe('freeformLayout', () => {
  it('maps thousandths of the free area to px and back', () => {
    expect(freeToPx({ x: 500, y: 200 }, AREA)).toEqual({ x: 500, y: 100 });
    expect(pxToFree({ x: 500, y: 100 }, AREA)).toEqual({ x: 500, y: 200 });
  });

  it('clamps drops past the edges onto the board', () => {
    expect(pxToFree({ x: -40, y: 9999 }, AREA)).toEqual({ x: 0, y: 1000 });
  });

  it('flips y for a mirrored seat, so positions count from the owner side', () => {
    const mirrored = { ...AREA, mirrored: true };
    expect(freeToPx({ x: 0, y: 0 }, mirrored)).toEqual({ x: 0, y: 500 });
    expect(pxToFree({ x: 0, y: 500 }, mirrored)).toEqual({ x: 0, y: 0 });
  });

  it('knows a free position only when both coordinates are set', () => {
    expect(hasFreePosition({ freeX: 10, freeY: 0 })).toBe(true);
    expect(hasFreePosition({ freeX: 10, freeY: -1 })).toBe(false);
    expect(hasFreePosition({})).toBe(false);
  });

  it('moves free cards, carries their attachments along and leaves grid cards alone', () => {
    const grid = new Map([
      ['1', { x: 50, y: 10 }],
      ['2', { x: 30, y: 15 }], // attached to 1
      ['3', { x: 200, y: 10 }],
    ]);
    const cards = [
      { id: '1', freeX: 1000, freeY: 1000 },
      { id: '2', attachTargetCardId: 1, attachTargetPlayerId: 7, freeX: 0, freeY: 0 },
      { id: '3' },
    ];
    const placed = applyFreeform(grid, cards, 7, AREA);
    expect(placed.get('1')).toEqual({ x: 1000, y: 500 });
    expect(placed.get('2')).toEqual({ x: 980, y: 505 });
    expect(placed.get('3')).toEqual({ x: 200, y: 10 });
  });
});

describe('isFieldFreeform', () => {
  const placed = { freeX: 10, freeY: 20 };

  it('uses the local player preference for their field, whatever their cards say', () => {
    expect(isFieldFreeform(true, false, [placed])).toBe(false);
    expect(isFieldFreeform(true, true, [{}])).toBe(true);
  });

  it('draws another player field freeform only when their cards were placed freeform, ignoring the viewer preference', () => {
    expect(isFieldFreeform(false, true, [{}, {}])).toBe(false);
    expect(isFieldFreeform(false, false, [{}, placed])).toBe(true);
  });
});
