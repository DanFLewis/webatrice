import { useTranslation } from 'react-i18next';

import type { ServerInfo_Prompt } from '@cockatrice/sockatrice/generated';

import { ZoneCardCell } from '../shared/ZoneCardCell';
import { usePromptSelection } from './promptSelection';
import { PROMPT_PRIMARY_BUTTON } from './promptStyles';

/** PICK_CARDS: the server-listed cards, selected by click, within the prompt's min/max. */
export default function CardPickBody({ prompt, onAnswer }: {
  prompt: ServerInfo_Prompt;
  onAnswer: (option: number[]) => void;
}) {
  const { t } = useTranslation();
  const { selected, toggle, valid, limits } = usePromptSelection(prompt.min, prompt.max);

  return (
    <div className="flex flex-col gap-3" data-testid="server-prompt-cards">
      <p className="text-xs text-text-muted">
        {t('ServerPromptDialog.chooseRange', { min: limits.min, max: limits.max, count: selected.length })}
      </p>
      <div className="flex flex-wrap gap-2">
        {prompt.options.map((option, index) => {
          const name = option.card?.name || option.label;
          const card = { id: String(option.card?.id ?? option.cardId), name, scryfallId: option.card?.providerId ?? '' };
          return (
            <ZoneCardCell
              key={index}
              card={card}
              className="shrink-0"
              selected={selected.includes(index)}
              interaction={{
                role: 'button',
                tabIndex: 0,
                'aria-label': name,
                'aria-pressed': selected.includes(index),
                onClick: () => toggle(index),
                onKeyDown: (e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    toggle(index);
                  }
                },
              }}
            />
          );
        })}
      </div>
      <div className="flex justify-end">
        <button type="button" className={PROMPT_PRIMARY_BUTTON} disabled={!valid} onClick={() => onAnswer([...selected])}>
          {t('ServerPromptDialog.submit')}
        </button>
      </div>
    </div>
  );
}
