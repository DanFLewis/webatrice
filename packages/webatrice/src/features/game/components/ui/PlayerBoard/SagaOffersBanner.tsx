import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import { FloatingPromptItem, useFloatingPromptDragHandle } from '../FloatingPromptStack';
import { GAME_FOCUS_RING } from '../focusRing';
import type { SagaTransformOffer } from './useSagaOffers';

interface Props {
  transforms: readonly SagaTransformOffer[];
  onTransform: (offer: SagaTransformOffer) => void;
}

const BTN = cx(
  'rounded-ui-sm border border-border-subtle bg-bg-base px-2 py-1 text-[11px] font-semibold text-text-primary',
  'hover:border-accent hover:bg-bg-elevated',
  GAME_FOCUS_RING,
);

export default function SagaOffersBanner({ transforms, onTransform }: Props) {
  const { t } = useTranslation();
  const { onDragHandlePointerDown, dragging } = useFloatingPromptDragHandle();
  if (transforms.length === 0) {
    return null;
  }
  return (
    <FloatingPromptItem
      order={30}
      role="status"
      ariaLabel={t('SagaOffersBanner.label')}
      fallbackClassName="pointer-events-none fixed left-1/2 top-16 z-[284] flex max-w-[92vw] -translate-x-1/2 flex-col items-center"
    >
      <div
        onPointerDown={onDragHandlePointerDown}
        className={cx(
          'pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-ui-md border border-accent/80',
          'bg-bg-surface/95 px-3 py-1.5 shadow-glow backdrop-blur-sm',
          onDragHandlePointerDown && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
        )}
      >
        {transforms.map((offer) => (
          <button
            key={offer.cardId}
            type="button"
            className={BTN}
            data-testid="saga-transform"
            onClick={() => onTransform(offer)}
          >
            {t('SagaOffersBanner.transform', { card: offer.cardName, name: offer.target.name })}
          </button>
        ))}
      </div>
    </FloatingPromptItem>
  );
}
