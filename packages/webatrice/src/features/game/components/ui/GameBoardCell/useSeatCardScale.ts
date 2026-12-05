import { useLayoutEffect, useMemo, useState, type RefObject } from 'react';

import { battlefieldSlots } from '../../battlefield/Battlefield/battlefieldSlots';
import { useCardScale } from '../CardScaleContext';
import type { BattlefieldCardViewModel } from '../PlayerBoard/playerBoard.types';
import { fitCardScale } from '../seatFit';
import { seatCardScale } from '../seatScale';

export function useSeatCardScale(
  cellRef: RefObject<HTMLElement | null>,
  cards: readonly BattlefieldCardViewModel[],
  playerId: number,
  verticalHand: boolean,
  hasStackColumn = true,
  inlineHand = false,
): number {
  const { scale: boardHeightScale } = useCardScale();
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = cellRef.current;
    if (!el) {
      return undefined;
    }
    const read = () => {
      const rect = el.getBoundingClientRect();
      setSize((prev) => (prev.width === rect.width && prev.height === rect.height
        ? prev
        : { width: rect.width, height: rect.height }));
    };
    read();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [cellRef]);
  const heightScale = size.height > 0 ? fitCardScale(size.height, { inlineHand }) : boardHeightScale;
  const slots = useMemo(() => battlefieldSlots(cards, playerId, false).slots, [cards, playerId]);
  return useMemo(
    () => seatCardScale({ seatWidth: size.width, heightScale, slots, verticalHand, hasStackColumn }),
    [size.width, heightScale, slots, verticalHand, hasStackColumn],
  );
}
