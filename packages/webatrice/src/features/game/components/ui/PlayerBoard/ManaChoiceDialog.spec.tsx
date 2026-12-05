import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ManaChoiceDialog from './ManaChoiceDialog';

describe('ManaChoiceDialog', () => {
  it('renders available mana color buttons and calls onChoose on click or keyboard shortcut', () => {
    const onChoose = vi.fn();
    const onDismiss = vi.fn();
    const onDismissAll = vi.fn();

    render(
      <ManaChoiceDialog
        choice={{ cardId: '10', cardName: 'Hallowed Fountain', options: ['W', 'U'], amount: 1 }}
        remainingCount={2}
        onChoose={onChoose}
        onDismiss={onDismiss}
        onDismissAll={onDismissAll}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'PlayerInfoPanel.mana.U' }));
    expect(onChoose).toHaveBeenCalledWith('U');

    fireEvent.keyDown(window, { key: 'w' });
    expect(onChoose).toHaveBeenCalledWith('W');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'ManaChoiceDialog.skipAll' }));
    expect(onDismissAll).toHaveBeenCalledTimes(1);
  });
});
