import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';

import { FOIL_FINISH_KEYS } from '@app/components';
import { FOIL_FINISHES, type FoilFinish } from '@app/types';
import { isFoilFinish } from '@app/utils';

/** The foil finish of a deck row's copies, or none (webatrice#287). Used by the card details and the inspector. */
export function FoilSelect({
  foil,
  disabled,
  onChange,
  testId,
}: {
  foil: FoilFinish | undefined;
  disabled?: boolean;
  onChange: (foil: FoilFinish | undefined) => void;
  testId?: string;
}) {
  const { t } = useTranslation();
  return (
    <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-bg-elevated border border-border-subtle">
      <span className="flex items-center gap-1.5 text-sm text-text-secondary">
        <Sparkles size={14} aria-hidden /> {t('Foil.label')}
      </span>
      <select
        value={foil ?? ''}
        disabled={disabled}
        onChange={(event) => onChange(isFoilFinish(event.target.value) ? event.target.value : undefined)}
        className="rounded border border-border-subtle bg-bg-base px-2 py-1 text-sm text-text-primary disabled:opacity-50"
        data-testid={testId}
      >
        <option value="">{t('Foil.none')}</option>
        {FOIL_FINISHES.map((finish) => (
          <option key={finish} value={finish}>{t(FOIL_FINISH_KEYS[finish])}</option>
        ))}
      </select>
    </label>
  );
}
