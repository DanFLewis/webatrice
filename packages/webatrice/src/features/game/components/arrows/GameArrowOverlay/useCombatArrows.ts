import type { ServerInfo_Combat } from '@cockatrice/sockatrice/generated';
import { ArrowColor, rgbaToCss } from '@app/types';

import { makeCardKey, makePlayerKey, type CardRegistry } from '../../../utils/CardRegistry/CardRegistryContext';
import type { ResolvedArrow } from './useGameArrowOverlay';

const ATTACK_COLOR = rgbaToCss(ArrowColor.RED);
// Keeps the head tip off the life circle rim, like the player-target arrows.
const HEAD_CLEARANCE_PX = 7;

/** Combat arrows are not Server_Arrows; negative ids keep their keys apart from the server's. */
export function combatArrowId(attackerCardId: number): number {
  return -(attackerCardId + 1);
}

function cardEl(playerId: number, cardId: number, registry: CardRegistry): HTMLElement | null {
  return registry.get(makeCardKey(playerId, 'table', cardId))
    ?? document.querySelector<HTMLElement>(
      `[data-card-id="${CSS.escape(String(cardId))}"]`
      + `[data-card-owner="${CSS.escape(String(playerId))}"][data-card-zone="table"]`,
    );
}

function playerEl(playerId: number, registry: CardRegistry): HTMLElement | null {
  return registry.get(makePlayerKey(playerId))
    ?? document.querySelector<HTMLElement>(
      `[data-arrow-target-kind="player"][data-arrow-target-player-id="${CSS.escape(String(playerId))}"]`,
    );
}

/**
 * One solid red arrow per declared attack, from the attacker to the attacked seat or permanent.
 * Derived from the combat snapshot, so the arrows survive phase changes and reconnects. Attacks
 * whose endpoints are not on screen are skipped.
 */
export function resolveCombatArrows(
  combat: ServerInfo_Combat | undefined,
  registry: CardRegistry,
  containerRect: DOMRect,
): ResolvedArrow[] {
  const out: ResolvedArrow[] = [];
  for (const attack of combat?.attack ?? []) {
    const sourceEl = cardEl(attack.attackerPlayerId, attack.attackerCardId, registry);
    const isPlayerTarget = attack.defenderCardId < 0;
    const targetEl = isPlayerTarget
      ? playerEl(attack.defenderPlayerId, registry)
      : cardEl(attack.defenderPlayerId, attack.defenderCardId, registry);
    if (!sourceEl || !targetEl) {
      continue;
    }
    const s = sourceEl.getBoundingClientRect();
    const t = targetEl.getBoundingClientRect();
    const x1 = s.left + s.width / 2 - containerRect.left;
    const y1 = s.top + s.height / 2 - containerRect.top;
    const cx = t.left + t.width / 2 - containerRect.left;
    const cy = t.top + t.height / 2 - containerRect.top;
    let x2 = cx;
    let y2 = cy;
    if (isPlayerTarget) {
      const r = Math.min(t.width, t.height) / 2 + HEAD_CLEARANCE_PX;
      const d = Math.hypot(x1 - cx, y1 - cy);
      if (d > r && d !== 0) {
        x2 = cx + ((x1 - cx) * r) / d;
        y2 = cy + ((y1 - cy) * r) / d;
      }
    }
    out.push({
      arrowId: combatArrowId(attack.attackerCardId),
      ownerPlayerId: attack.attackerPlayerId,
      x1, y1, x2, y2,
      color: ATTACK_COLOR,
      combat: true,
    });
  }
  return out;
}
