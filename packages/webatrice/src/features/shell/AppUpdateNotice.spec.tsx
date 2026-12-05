import { act, fireEvent, render, screen } from '@testing-library/react';

import { ToastProvider } from '@app/components';
import { applyAppUpdate, getAppUpdateAvailable, subscribeAppUpdate } from '@app/services';

import AppUpdateNotice from './AppUpdateNotice';

vi.mock('@app/services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@app/services')>()),
  applyAppUpdate: vi.fn(),
  getAppUpdateAvailable: vi.fn(),
  subscribeAppUpdate: vi.fn(() => () => undefined),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe('AppUpdateNotice', () => {
  it('stays silent until an app update is available, then prompts to reload', () => {
    let available = false;
    let notify: (() => void) | undefined;
    vi.mocked(getAppUpdateAvailable).mockImplementation(() => available);
    vi.mocked(subscribeAppUpdate).mockImplementation((listener) => {
      notify = listener;
      return () => undefined;
    });

    render(
      <ToastProvider>
        <AppUpdateNotice />
      </ToastProvider>,
    );
    expect(screen.queryByText('AppUpdateNotice.message')).toBeNull();

    available = true;
    act(() => notify?.());

    expect(screen.getByText('AppUpdateNotice.message')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AppUpdateNotice.reload' }));
    expect(applyAppUpdate).toHaveBeenCalledOnce();
  });
});
