import type { SeatDragSource } from '../../../hooks/seatDropPlan';

/**
 * Whether dropping this drag on its owner's battlefield casts it to the stack: a hand drag of cards that are all
 * known non-lands while `playToStack` is on. Lands and cards with unknown metadata keep the battlefield slot preview.
 */
export function dragCastsToStack(drag: SeatDragSource | null, playToStack: boolean): boolean {
  return playToStack
    && drag != null
    && drag.zone === 'hand'
    && drag.cards.length > 0
    && drag.cards.every((card) => card.isLand === false);
}
