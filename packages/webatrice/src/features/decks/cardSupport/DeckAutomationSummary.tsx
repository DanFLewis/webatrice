import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Bot } from 'lucide-react';

import { Chip } from '@app/components';

import { DeckCardSupportContext } from './useDeckCardSupport';

/** How many of the deck's cards the server automates fully, partly or not at all (cockatrice-commander#656). */
export function DeckAutomationSummary({ names }: { names: readonly string[] }) {
  const { t } = useTranslation();
  const verdicts = useContext(DeckCardSupportContext);
  if (!verdicts) {
    return null;
  }
  let automated = 0;
  let partial = 0;
  let manual = 0;
  for (const name of new Set(names)) {
    const status = verdicts.get(name)?.status;
    if (status === 'automated') {
      automated++;
    } else if (status === 'partial') {
      partial++;
    } else if (status) {
      manual++;
    }
  }
  if (automated + partial + manual === 0) {
    return null;
  }
  return (
    <Chip
      tone={manual + partial === 0 ? 'success' : 'neutral'}
      icon={<Bot size={12} />}
      title={t('DeckCardSupport.summaryHint')}
    >
      <span data-testid="deck-automation-summary">
        {t('DeckCardSupport.summary', { automated, partial, manual })}
      </span>
    </Chip>
  );
}
