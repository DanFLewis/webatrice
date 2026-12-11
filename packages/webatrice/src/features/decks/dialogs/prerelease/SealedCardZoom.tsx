import { useCallback, useState, type FocusEvent, type MouseEvent } from 'react';

import type { OpenedCard } from '../../prerelease/collation';
import { SealedCardImage } from './SealedCardImage';

type ZoomCard = Pick<OpenedCard, 'name' | 'imageUri' | 'foil' | 'foilFinish'>;

/** Width of the zoomed card, in CSS pixels; its height follows the card's 488×680 shape. */
const ZOOM_WIDTH = 300;
const ZOOM_HEIGHT = Math.round((ZOOM_WIDTH * 680) / 488);
const GAP = 12;

interface Zoom { card: ZoomCard; rect: DOMRect }

/**
 * The build screen's card zoom (webatrice#288): hovering or focusing a card shows a large copy beside it, so its
 * text is readable at a glance. `bind` goes on each card's button.
 */
export function useSealedCardZoom() {
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const bind = useCallback((card: ZoomCard) => {
    const show = (event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) =>
      setZoom({ card, rect: event.currentTarget.getBoundingClientRect() });
    const hide = () => setZoom(null);
    return { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide };
  }, []);
  return { zoom, bind, clear: () => setZoom(null) };
}

/** Places the zoom beside the card: to its right when there's room, otherwise to its left, kept on screen. */
export function zoomPosition(rect: Pick<DOMRect, 'left' | 'right' | 'top'>, viewport: { width: number; height: number }) {
  const right = rect.right + GAP;
  const left = right + ZOOM_WIDTH <= viewport.width ? right : Math.max(GAP, rect.left - GAP - ZOOM_WIDTH);
  const top = Math.min(Math.max(GAP, rect.top), Math.max(GAP, viewport.height - ZOOM_HEIGHT - GAP));
  return { left, top };
}

export function SealedCardZoom({ zoom }: { zoom: Zoom | null }) {
  if (!zoom || !zoom.card.imageUri) {
    return null;
  }
  const { left, top } = zoomPosition(zoom.rect, { width: window.innerWidth, height: window.innerHeight });
  return (
    <div
      className="pointer-events-none fixed z-50 drop-shadow-2xl"
      style={{ left, top, width: ZOOM_WIDTH }}
      data-testid="sealed-card-zoom"
      aria-hidden
    >
      <SealedCardImage card={zoom.card} />
    </div>
  );
}
