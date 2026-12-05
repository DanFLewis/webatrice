import { CardAttribute } from '../../../generated';
import { bulkSetCardAttr } from './bulkSetCardAttr';
import { NO_JUDGE, type CardLocation, type JudgeTarget } from './types';

// Set the same marked damage on every selected card in one batched container.
// Damage travels as integer text on AttrDamage; 0 clears it. Like AttrPT the
// server only accepts it on the sender's own battlefield cards.
export function bulkSetDamage(
  gameId: number,
  targets: readonly CardLocation[],
  damage: number,
  judgeTarget: JudgeTarget = NO_JUDGE,
): void {
  bulkSetCardAttr(gameId, targets, CardAttribute.AttrDamage, () => String(Math.max(0, Math.trunc(damage))), judgeTarget);
}
