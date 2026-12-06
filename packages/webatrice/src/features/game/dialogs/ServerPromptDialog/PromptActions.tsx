import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The pinned footer element of the prompt panel; null outside a panel (bodies then render actions inline). */
export const PromptFooterContext = createContext<HTMLElement | null>(null);

/**
 * Action buttons of a prompt body. Rendered into the panel's pinned footer (next to Cancel) so they stay
 * visible while the body scrolls; falls back to inline when there is no footer.
 */
export default function PromptActions({ children, testId }: { children: ReactNode; testId?: string }) {
  const footer = useContext(PromptFooterContext);
  const row = (
    <div className="flex flex-wrap items-center justify-end gap-2" data-testid={testId}>
      {children}
    </div>
  );
  return footer ? createPortal(row, footer) : row;
}
