import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { games } from '@cockatrice/datatrice';
import { WebClientContext } from '@cockatrice/datatrice/react';
import type { CardSupport, CardSupportStatus } from '@cockatrice/sockatrice';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

/** ServerInfo_Game.rules_capabilities bit 10: the server answers Command_QueryCardSupport. */
export const CARD_SUPPORT_QUERY_BIT = 10n;

export function supportsCardSupportQuery(rulesCapabilities: bigint | undefined): boolean {
  return ((rulesCapabilities ?? 0n) >> CARD_SUPPORT_QUERY_BIT) & 1n ? true : false;
}

const PILL_CLASS: Record<CardSupportStatus, string> = {
  automated: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300',
  partial: 'border-amber-500/50 bg-amber-500/10 text-amber-300',
  manual: 'border-border-subtle bg-bg-elevated text-text-muted',
  no_script: 'border-border-subtle bg-bg-elevated text-text-muted',
};

const LABEL_KEY: Record<CardSupportStatus, string> = {
  automated: 'CardPreviewPane.supportAutomated',
  partial: 'CardPreviewPane.supportPartial',
  manual: 'CardPreviewPane.supportManual',
  no_script: 'CardPreviewPane.supportManual',
};

/** Presentational pill: Automated / Partly automated / Manual, with the server's reasons on hover. */
export function CardSupportPill({ support }: { support: CardSupport }) {
  const { t } = useTranslation();
  const label = t(LABEL_KEY[support.status]);
  const hover = [support.summary, ...support.reasons].filter(Boolean).join('\n')
    || (support.status === 'no_script' ? t('CardPreviewPane.supportNoScript') : '');
  return (
    <span
      data-testid="card-support-pill"
      data-status={support.status}
      title={hover || undefined}
      aria-label={hover ? `${label}: ${hover.replace(/\n/g, ', ')}` : label}
      className={cx(
        'inline-flex shrink-0 cursor-default items-center rounded-full border px-1.5 py-px',
        'text-[10px] font-medium leading-tight',
        PILL_CLASS[support.status],
      )}
    >
      {label}
    </span>
  );
}

/**
 * Asks the server (once per card and face per session) how far it automates the previewed card.
 * Shows nothing outside a live game, in replays, before an answer, on failure, or when the server
 * does not advertise the query (older servers): play is unchanged either way.
 */
export default function CardSupportBadge({ gameId, cardName, faceName }: {
  gameId: number;
  cardName: string;
  faceName?: string;
}) {
  const client = useContext(WebClientContext);
  const game = useAppSelector((state) => games.Selectors.getGame(state, gameId));
  const enabled = !!client && !!game && !game.replay && supportsCardSupportQuery(game.info?.rulesCapabilities);
  const [result, setResult] = useState<{ key: string; support: CardSupport | null } | null>(null);
  const key = `${cardName}\u0000${faceName ?? ''}`;

  useEffect(() => {
    if (!enabled || !client || !cardName) {
      return;
    }
    let live = true;
    void client.request.game.queryCardSupport(gameId, { cardName, faceName }).then((support) => {
      if (live) {
        setResult({ key, support });
      }
    });
    return () => {
      live = false;
    };
  }, [enabled, client, gameId, cardName, faceName, key]);

  if (!enabled || !result || result.key !== key || !result.support) {
    return null;
  }
  return <CardSupportPill support={result.support} />;
}
