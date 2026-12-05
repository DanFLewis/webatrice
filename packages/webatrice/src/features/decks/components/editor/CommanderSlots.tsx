import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown, Plus } from 'lucide-react';

import { useQuickAddSuggestions } from '../../hooks/useQuickAddSuggestions';
import type { DeckCard } from '../../types';

export const MAX_COMMANDER_SLOTS = 2;

export interface CommanderSlotsProps {
  cards: readonly DeckCard[];
  /** Marks `name` as a commander (adding it to the main deck when absent); `replaceIndex` is unmarked in the same edit. */
  onAssign: (name: string, replaceIndex?: number) => void;
  onUnmark: (index: number) => void;
  onShowDetails?: (card: DeckCard) => void;
}

interface Target {
  /** Row being swapped out, or undefined when filling an empty slot. */
  replaceIndex?: number;
}

function isLegendary(card: DeckCard): boolean {
  return /legendary/i.test(card.typeLine ?? '');
}

function CommanderPicker({ cards, target, onPick, onClose }: {
  cards: readonly DeckCard[];
  target: Target;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const [query, setQuery] = useState('');
  const { suggestions } = useQuickAddSuggestions(query);
  const candidates = useMemo(
    () => cards.filter((c) => c.category === 'main' && !c.isCommander && isLegendary(c)).slice(0, 8),
    [cards],
  );
  return (
    <div role="dialog" aria-label={t('CommanderSlots.picker.title')} className="mt-2 rounded-ui-sm border border-border p-3">
      <label htmlFor={inputId} className="text-xs text-text-muted">{t('CommanderSlots.picker.search')}</label>
      <input
        id={inputId}
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onClose();
          } else if (e.key === 'Enter' && suggestions[0]) {
            onPick(suggestions[0].name);
          }
        }}
        className="mt-1 w-full rounded-ui-sm border border-border bg-bg-elevated px-2 py-1 text-sm"
      />
      {suggestions.length > 0 && (
        <ul aria-label={t('CommanderSlots.picker.results')} className="mt-2">
          {suggestions.map((s) => (
            <li key={s.name}>
              <button
                type="button"
                className="w-full px-2 py-1 text-left text-sm hover:bg-bg-elevated"
                onClick={() => onPick(s.name)}
              >
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {candidates.length > 0 && (
        <>
          <p className="mt-2 text-xs text-text-muted">{t('CommanderSlots.picker.fromDeck')}</p>
          <ul aria-label={t('CommanderSlots.picker.deckCandidates')}>
            {candidates.map((c) => (
              <li key={c.name}>
                <button
                  type="button"
                  className="w-full px-2 py-1 text-left text-sm hover:bg-bg-elevated"
                  onClick={() => onPick(c.name)}
                >
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="mt-2 text-xs text-text-muted underline" onClick={onClose}>
        {t(target.replaceIndex === undefined ? 'CommanderSlots.picker.cancel' : 'CommanderSlots.picker.keepCurrent')}
      </button>
    </div>
  );
}

export function CommanderSlots({ cards, onAssign, onUnmark, onShowDetails }: CommanderSlotsProps) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<Target | null>(null);
  const commanders = cards
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => card.isCommander === true)
    .slice(0, MAX_COMMANDER_SLOTS);
  const emptyLabel = commanders.length === 0 ? 'CommanderSlots.choose' : 'CommanderSlots.addPartner';
  return (
    <section aria-label={t('CommanderSlots.title')} className="mb-4 rounded-ui border border-border p-3">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Crown aria-hidden className="size-4" />
        {t('CommanderSlots.title')}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {commanders.map(({ card, index }) => (
          <li key={`${card.name}-${index}`} className="flex items-center gap-2 rounded-ui-sm border border-border px-2 py-1 text-sm">
            <span>{card.name}</span>
            {card.colorIdentity && card.colorIdentity.length > 0 && (
              <span
                aria-label={t('CommanderSlots.colorIdentity', { colors: card.colorIdentity.join('') })}
                className="text-xs text-text-muted"
              >
                {card.colorIdentity.join('')}
              </span>
            )}
            {onShowDetails && (
              <button type="button" className="text-xs underline" onClick={() => onShowDetails(card)}>
                {t('CommanderSlots.details')}
              </button>
            )}
            <button type="button" className="text-xs underline" onClick={() => setTarget({ replaceIndex: index })}>
              {t('CommanderSlots.swap')}
            </button>
            <button type="button" className="text-xs underline" onClick={() => onUnmark(index)}>
              {t('CommanderSlots.unmark')}
            </button>
          </li>
        ))}
        {commanders.length < MAX_COMMANDER_SLOTS && (
          <li>
            <button
              type="button"
              className="flex items-center gap-1 rounded-ui-sm border border-dashed border-border px-2 py-1 text-sm"
              onClick={() => setTarget({})}
            >
              <Plus aria-hidden className="size-4" />
              {t(emptyLabel)}
            </button>
          </li>
        )}
      </ul>
      {target && (
        <CommanderPicker
          cards={cards}
          target={target}
          onClose={() => setTarget(null)}
          onPick={(name) => {
            onAssign(name, target.replaceIndex);
            setTarget(null);
          }}
        />
      )}
    </section>
  );
}
