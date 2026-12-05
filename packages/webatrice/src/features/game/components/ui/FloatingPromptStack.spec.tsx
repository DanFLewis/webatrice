import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { FloatingPromptItem, FloatingPromptStackProvider } from './FloatingPromptStack';

describe('FloatingPromptStack', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('hides the tray when empty and stacks multiple concurrent prompts cleanly inside one body', () => {
    const { rerender } = render(
      <FloatingPromptStackProvider>
        <div />
      </FloatingPromptStackProvider>,
    );

    const tray = screen.getByTestId('floating-prompt-stack');
    expect(tray).toHaveClass('hidden');

    rerender(
      <FloatingPromptStackProvider>
        <FloatingPromptItem order={20} role="status" ariaLabel="Trigger B">
          <div data-testid="prompt-b">Trigger B</div>
        </FloatingPromptItem>
        <FloatingPromptItem order={0} role="status" ariaLabel="Urgent A">
          <div data-testid="prompt-a">Urgent A</div>
        </FloatingPromptItem>
      </FloatingPromptStackProvider>,
    );

    expect(tray).not.toHaveClass('hidden');
    const body = screen.getByTestId('floating-prompt-stack-body');
    expect(body).toContainElement(screen.getByTestId('prompt-a'));
    expect(body).toContainElement(screen.getByTestId('prompt-b'));
    expect(screen.getByTestId('floating-prompt-stack-handle')).toHaveTextContent(
      'FloatingPromptStack.multiplePrompts',
    );
  });

  it('supports dragging the tray to a new screen position, persisting it, and resetting', () => {
    render(
      <FloatingPromptStackProvider>
        <FloatingPromptItem role="status" ariaLabel="Draggable">
          <div>Draggable prompt</div>
        </FloatingPromptItem>
      </FloatingPromptStackProvider>,
    );

    const tray = screen.getByTestId('floating-prompt-stack');
    const handle = screen.getByTestId('floating-prompt-stack-handle');

    tray.getBoundingClientRect = () => ({
      left: 200,
      top: 60,
      width: 300,
      height: 100,
      right: 500,
      bottom: 160,
      x: 200,
      y: 60,
      toJSON: () => {},
    });

    fireEvent.pointerDown(handle, { button: 0, clientX: 250, clientY: 70 });
    fireEvent.pointerMove(window, { clientX: 400, clientY: 190 });
    fireEvent.pointerUp(window);

    expect(tray.style.left).toBe('350px');
    expect(tray.style.top).toBe('180px');
    expect(window.localStorage.getItem('webatrice.promptStackPosition')).toBe(JSON.stringify({ x: 350, y: 180 }));

    fireEvent.click(screen.getByTestId('floating-prompt-stack-reset'));
    expect(tray.style.left).toBe('');
    expect(window.localStorage.getItem('webatrice.promptStackPosition')).toBeNull();
  });

  it('minimizes and expands the prompt stack cleanly', () => {
    render(
      <FloatingPromptStackProvider>
        <FloatingPromptItem role="status" ariaLabel="Collapsible">
          <div data-testid="prompt-body">Content</div>
        </FloatingPromptItem>
      </FloatingPromptStackProvider>,
    );

    const body = screen.getByTestId('floating-prompt-stack-body');
    const toggle = screen.getByTestId('floating-prompt-stack-toggle');
    expect(body).not.toHaveClass('hidden');

    fireEvent.click(toggle);
    expect(body).toHaveClass('hidden');

    fireEvent.click(toggle);
    expect(body).not.toHaveClass('hidden');
  });

  it('falls back cleanly to document.body when rendered standalone without provider', () => {
    render(
      <FloatingPromptItem role="status" ariaLabel="Standalone">
        <div data-testid="standalone-prompt">Standalone</div>
      </FloatingPromptItem>,
    );
    expect(screen.getByTestId('standalone-prompt')).toBeInTheDocument();
  });
});
