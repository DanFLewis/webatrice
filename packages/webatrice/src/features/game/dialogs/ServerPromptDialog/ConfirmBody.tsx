import type { ServerInfo_Prompt } from '@cockatrice/sockatrice/generated';

import { PROMPT_BUTTON, PROMPT_PRIMARY_BUTTON } from './promptStyles';

/** CONFIRM: one button per server-listed option (typically yes / no). */
export default function ConfirmBody({ prompt, onAnswer }: {
  prompt: ServerInfo_Prompt;
  onAnswer: (option: number[]) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2" data-testid="server-prompt-confirm">
      {prompt.options.map((option, index) => (
        <button
          key={index}
          type="button"
          className={index === 0 ? PROMPT_PRIMARY_BUTTON : PROMPT_BUTTON}
          onClick={() => onAnswer([index])}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
