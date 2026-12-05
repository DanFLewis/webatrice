import { useTranslation } from 'react-i18next';

import type { ServerInfo_Prompt } from '@cockatrice/sockatrice/generated';

import { usePromptSelection } from './promptSelection';
import { PROMPT_PRIMARY_BUTTON } from './promptStyles';

/** PICK_PLAYER, PICK_MODE and PICK_TEXT: a labelled list of options with min/max selection. */
export default function OptionListBody({ prompt, onAnswer }: {
  prompt: ServerInfo_Prompt;
  onAnswer: (option: number[]) => void;
}) {
  const { t } = useTranslation();
  const { selected, toggle, valid, limits } = usePromptSelection(prompt.min, prompt.max);
  const single = limits.max === 1;

  return (
    <div className="flex flex-col gap-3" data-testid="server-prompt-options">
      {!single && (
        <p className="text-xs text-text-muted">
          {t('ServerPromptDialog.chooseRange', { min: limits.min, max: limits.max, count: selected.length })}
        </p>
      )}
      <ul className="flex flex-col gap-1" role={single ? 'radiogroup' : 'group'}>
        {prompt.options.map((option, index) => (
          <li key={index}>
            <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-bg-elevated">
              <input
                type={single ? 'radio' : 'checkbox'}
                name="server-prompt-option"
                checked={selected.includes(index)}
                onChange={() => toggle(index)}
              />
              <span className="text-sm text-text-primary">{option.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <button type="button" className={PROMPT_PRIMARY_BUTTON} disabled={!valid} onClick={() => onAnswer([...selected])}>
          {t('ServerPromptDialog.submit')}
        </button>
      </div>
    </div>
  );
}
