import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import { GAME_FOCUS_RING } from '../focusRing';
import type { SagaReadAheadPrompt, SagaTransformOffer } from './useSagaOffers';

interface Props {
  readAhead: SagaReadAheadPrompt | null;
  transforms: readonly SagaTransformOffer[];
  onChooseChapter: (cardId: string, chapter: number) => void;
  onDismissReadAhead: (cardId: string) => void;
  onTransform: (offer: SagaTransformOffer) => void;
}

const BTN = cx(
  'rounded-ui-sm border border-border-subtle bg-bg-base px-2 py-1 text-[11px] font-semibold text-text-primary',
  'hover:border-accent hover:bg-bg-elevated',
  GAME_FOCUS_RING,
);

export default function SagaOffersBanner({ readAhead, transforms, onChooseChapter, onDismissReadAhead, onTransform }: Props) {
  const { t } = useTranslation();
  if (!readAhead && transforms.length === 0) {
    return null;
  }
  return (
    <div role="status" aria-label={t('SagaOffersBanner.label')} className="flex flex-wrap items-center gap-1.5 p-1.5">
      {readAhead && (
        <div className="flex flex-wrap items-center gap-1" data-testid="saga-read-ahead">
          <span className="text-[11px] font-semibold text-text-secondary">
            {t('SagaOffersBanner.readAhead', { card: readAhead.cardName })}
          </span>
          {readAhead.chapters.map((ch) => (
            <button
              key={ch.chapter}
              type="button"
              className={BTN}
              data-testid={`saga-read-ahead-${ch.chapter}`}
              onClick={() => onChooseChapter(readAhead.cardId, ch.chapter)}
            >
              {ch.roman}
            </button>
          ))}
          <button type="button" className={BTN} onClick={() => onDismissReadAhead(readAhead.cardId)}>
            {t('SagaOffersBanner.skip')}
          </button>
        </div>
      )}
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
