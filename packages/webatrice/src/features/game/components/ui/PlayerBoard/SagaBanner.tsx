import { createPortal } from 'react-dom';
import { BookOpen, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cx } from '@app/utils';

import { toRomanNumeral } from '../SeatCard/sagaRules';
import { GAME_FOCUS_RING } from '../focusRing';
import type { SagaChapterNotice, SagaReadAheadPrompt } from './useSagaLifecycle';

export interface SagaBannerProps {
  readAhead: SagaReadAheadPrompt | null;
  notices: readonly SagaChapterNotice[];
  onChooseReadAhead: (cardId: string, chapter: number) => void;
  onDismissReadAhead: (cardId: string) => void;
  onSacrifice: (cardId: string) => void;
  onTransform: (notice: SagaChapterNotice) => void;
  onDismissNotice: (cardId: string) => void;
}

export default function SagaBanner({
  readAhead,
  notices,
  onChooseReadAhead,
  onDismissReadAhead,
  onSacrifice,
  onTransform,
  onDismissNotice,
}: SagaBannerProps) {
  const { t } = useTranslation();

  if (!readAhead && notices.length === 0) {
    return null;
  }

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-label={t('SagaBanner.label')}
      className="pointer-events-none fixed bottom-4 left-1/2 z-[280] flex max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2"
    >
      {readAhead && (
        <div
          data-testid="saga-read-ahead"
          className={cx(
            'pointer-events-auto flex flex-wrap items-center gap-2 rounded-ui-md border border-accent/80',
            'bg-bg-surface/95 px-3 py-2 shadow-glow backdrop-blur-sm',
          )}
        >
          <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0">
            <div className="text-xs font-bold text-text-primary">
              {t('SagaBanner.readAheadTitle', { card: readAhead.cardName })}
            </div>
            <div className="text-[11px] text-text-muted">{t('SagaBanner.readAheadPrompt')}</div>
          </div>
          <div className="flex items-center gap-1">
            {Array.from({ length: readAhead.finalChapter }, (_, idx) => {
              const num = idx + 1;
              const roman = toRomanNumeral(num);
              const chText = readAhead.chapters.find((c) => c.chapter === num)?.text;
              return (
                <button
                  key={num}
                  type="button"
                  title={chText}
                  onClick={() => onChooseReadAhead(readAhead.cardId, num)}
                  className={cx(
                    'h-7 min-w-[28px] rounded-ui-sm border border-border-subtle bg-bg-base px-2',
                    'text-xs font-bold text-text-primary hover:border-accent hover:bg-bg-elevated',
                    GAME_FOCUS_RING,
                  )}
                >
                  {roman}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={t('SagaBanner.dismiss', { card: readAhead.cardName })}
            onClick={() => onDismissReadAhead(readAhead.cardId)}
            className={cx(
              'flex h-6 w-6 items-center justify-center rounded-ui-sm text-text-muted',
              'hover:bg-bg-elevated hover:text-text-primary',
              GAME_FOCUS_RING,
            )}
          >
            ×
          </button>
        </div>
      )}

      {notices.map((notice) => {
        const roman = notice.triggeredChapters.length > 0
          ? notice.triggeredChapters.map((c) => c.roman).join(', ')
          : toRomanNumeral(notice.currentLore);
        const chapterBody = notice.triggeredChapters.map((c) => c.text).join(' • ');
        const heading = t('SagaBanner.chapterHeading', { card: notice.cardName, roman });
        return (
          <div
            key={notice.cardId}
            data-testid={`saga-notice-${notice.cardId}`}
            className={cx(
              'pointer-events-auto flex max-w-[540px] items-start gap-2.5 rounded-ui-md border px-3 py-2 shadow-glow backdrop-blur-sm',
              notice.isFinalChapter
                ? 'border-status-warning/80 bg-bg-surface/95'
                : 'border-accent/60 bg-bg-surface/95',
            )}
          >
            <BookOpen
              className={cx('mt-0.5 h-4 w-4 shrink-0', notice.isFinalChapter ? 'text-status-warning' : 'text-accent')}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-text-primary">{heading}</div>
              {chapterBody && (
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-text-secondary" title={chapterBody}>
                  {chapterBody}
                </p>
              )}
              {notice.watchers.length > 0 && (
                <div
                  className={cx(
                    'mt-1 inline-flex items-center gap-1 rounded bg-status-warning/15',
                    'px-1.5 py-0.5 text-[11px] font-semibold text-status-warning',
                  )}
                >
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
                  <span>{t('SagaBanner.triggers', { names: notice.watchers.join(', ') })}</span>
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {notice.isFinalChapter && (
                notice.transformTarget ? (
                  <button
                    type="button"
                    onClick={() => onTransform(notice)}
                    className={cx(
                      'h-7 rounded-ui-sm bg-accent px-2.5 text-xs font-bold text-text-on-accent',
                      'hover:bg-accent-hover',
                      GAME_FOCUS_RING,
                    )}
                  >
                    {t('SagaBanner.transform', { name: notice.transformTarget.name })}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSacrifice(notice.cardId)}
                    className={cx(
                      'h-7 rounded-ui-sm bg-status-warning px-2.5 text-xs font-bold text-black',
                      'hover:opacity-90',
                      GAME_FOCUS_RING,
                    )}
                  >
                    {t('SagaBanner.sacrifice')}
                  </button>
                )
              )}
              <button
                type="button"
                aria-label={t('SagaBanner.dismiss', { card: notice.cardName })}
                onClick={() => onDismissNotice(notice.cardId)}
                className={cx(
                  'flex h-7 w-7 items-center justify-center rounded-ui-sm text-text-muted',
                  'hover:bg-bg-elevated hover:text-text-primary',
                  GAME_FOCUS_RING,
                )}
              >
                ×
              </button>
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
