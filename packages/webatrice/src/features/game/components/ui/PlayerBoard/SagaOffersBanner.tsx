import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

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
  if (transforms.length === 0) {
    return null;
  }
  return (
    <div role="status" aria-label={t('SagaOffersBanner.label')} className="flex flex-wrap items-center gap-1.5 p-1.5">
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
  );
}
