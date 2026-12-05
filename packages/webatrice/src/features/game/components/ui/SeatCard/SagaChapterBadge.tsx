import { memo } from 'react';
import { toRomanNumeral, type SagaBadgeState } from './sagaRules';

/**
 * Compact Roman-numeral chapter tracker rendered in the bottom-left corner of Sagas on the battlefield.
 * Highlights the active chapter in accent (or amber on the final chapter) and dims completed chapters.
 */
export const SagaChapterBadge = memo(function SagaChapterBadge({
  saga,
}: {
  saga: SagaBadgeState;
}) {
  const chapters = Array.from({ length: saga.finalChapter }, (_, idx) => idx + 1);
  const atFinal = saga.currentLore >= saga.finalChapter;

  return (
    <div
      aria-hidden
      data-saga-chapters={`${saga.currentLore}/${saga.finalChapter}`}
      className="inline-flex items-center gap-[2px] rounded bg-over-art-backdrop/90 px-1 py-[2px] leading-none shadow"
      style={{ fontSize: 'calc(var(--card-width, 72px) * 0.13)' }}
    >
      {chapters.map((num) => {
        const isCurrent = num === saga.currentLore || (atFinal && num === saga.finalChapter);
        const isPast = num < saga.currentLore && !isCurrent;
        return (
          <span
            key={num}
            data-saga-step={num}
            data-saga-active={isCurrent || undefined}
            className={[
              'rounded-[2px] px-[2px] py-[1px] font-bold tracking-tight',
              isCurrent
                ? atFinal
                  ? 'bg-status-warning text-black'
                  : 'bg-accent text-text-on-accent'
                : isPast
                  ? 'text-text-disabled line-through opacity-75'
                  : 'text-over-art-text/75',
            ].join(' ')}
          >
            {toRomanNumeral(num)}
          </span>
        );
      })}
    </div>
  );
});
