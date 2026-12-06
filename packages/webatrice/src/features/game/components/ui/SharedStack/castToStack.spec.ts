import type { SeatDragSource } from '../../../hooks/seatDropPlan';
import { dragCastsToStack } from './castToStack';

const drag = (zone: string, isLand?: boolean) =>
  ({ kind: 'seat', seatPlayerId: 1, zone, cards: [{ id: '1', isLand }] }) as unknown as SeatDragSource;

describe('dragCastsToStack', () => {
  it('casts only known non-land hand drags when playToStack is on', () => {
    expect(dragCastsToStack(drag('hand', false), true)).toBe(true);
    expect(dragCastsToStack(drag('hand', true), true)).toBe(false);
    expect(dragCastsToStack(drag('hand', undefined), true)).toBe(false);
    expect(dragCastsToStack(drag('hand', false), false)).toBe(false);
    expect(dragCastsToStack(drag('table', false), true)).toBe(false);
    expect(dragCastsToStack(null, true)).toBe(false);
  });
});
