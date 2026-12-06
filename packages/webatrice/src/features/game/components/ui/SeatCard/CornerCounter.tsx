import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { COUNTER_LABEL_KEYS, counterDefinition, normalizeCounterType } from './counterRegistry';

// Printed shapes: loyalty is a pointed-bottom hexagon, defense a shield.
const SHAPE: Readonly<Record<string, string>> = {
  loyalty: 'polygon(50% 0%, 100% 22%, 100% 78%, 50% 100%, 0% 78%, 0% 22%)',
  defense: 'polygon(0% 0%, 100% 0%, 100% 60%, 50% 100%, 0% 60%)',
};

/** Corner badge for a loyalty or defense counter: the value inside the card-frame shape. Keyed on the counter name. */
export const CornerCounter = memo(function CornerCounter({ type, value }: { type: string; value: number }) {
  const { t } = useTranslation();
  const definition = counterDefinition(type);
  const kind = type.trim().toLowerCase();
  const name = definition ? t(COUNTER_LABEL_KEYS[normalizeCounterType(type) as keyof typeof COUNTER_LABEL_KEYS]) : type;
  const label = t('SeatCard.counterTokenLabel', { count: value, type: name });
  return (
    <div
      data-counter-type={type}
      data-counter-corner="true"
      role="img"
      title={label}
      aria-label={label}
      className="flex items-center justify-center font-bold leading-none tabular-nums text-white"
      style={{
        width: 'calc(var(--card-width, 72px) * 0.3)',
        height: 'calc(var(--card-width, 72px) * 0.34)',
        fontSize: 'calc(var(--card-width, 72px) * 0.18)',
        backgroundColor: definition?.colour ?? '#5f5f5f',
        clipPath: SHAPE[kind] ?? SHAPE['loyalty'],
        paddingBottom: kind === 'defense' ? '8%' : undefined,
      }}
    >
      {value}
    </div>
  );
});
