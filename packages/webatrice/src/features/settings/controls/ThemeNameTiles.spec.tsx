import { act, fireEvent, render, screen } from '@testing-library/react';

import { makeSettingsHook } from '../../../hooks/__mocks__/useSettings';
import { usePreferences, useSettings } from '../../../hooks/useSettings';
import {
  BROWSER_THEME_PROTOCOL_VERSION,
  BROWSER_THEME_REQUEST_TYPE,
  BROWSER_THEME_UPDATE_TYPE,
  resetBrowserThemeForTesting,
} from '@app/services';
import { PREFERENCE_DEFAULTS, ThemeName } from '@app/types';
import ThemeNameTiles from './ThemeNameTiles';

vi.mock('../../../hooks/useSettings');

const props = {
  id: 'theme-name',
  labelId: 'theme-name-label',
  describedBy: 'theme-name-desc',
  disabled: false,
};

describe('ThemeNameTiles', () => {
  beforeEach(() => {
    vi.mocked(useSettings).mockReturnValue(makeSettingsHook());
    vi.mocked(usePreferences).mockReturnValue({ ...PREFERENCE_DEFAULTS, themeName: ThemeName.Graphite });
  });

  afterEach(() => {
    resetBrowserThemeForTesting();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('offers Browser alongside the built-in themes and requests sync when selected', () => {
    const update = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useSettings).mockReturnValue(makeSettingsHook({ update }));
    const postMessageSpy = vi.spyOn(window, 'postMessage');

    render(<ThemeNameTiles {...props} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const browserRadio = screen.getByRole('radio', { name: 'SettingsAppearance.themeName.browser' });
    fireEvent.click(browserRadio);

    expect(update).toHaveBeenCalledWith({ themeName: ThemeName.Browser });
    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: BROWSER_THEME_REQUEST_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION },
      expect.any(String),
    );
  });

  it('shows live connection status and refresh control when Browser is active', () => {
    vi.mocked(usePreferences).mockReturnValue({ ...PREFERENCE_DEFAULTS, themeName: ThemeName.Browser });
    const postMessageSpy = vi.spyOn(window, 'postMessage');

    render(<ThemeNameTiles {...props} />);

    expect(screen.getByRole('status')).toHaveTextContent('SettingsAppearance.browserTheme.unavailable');

    act(() => {
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        data: {
          type: BROWSER_THEME_UPDATE_TYPE,
          version: BROWSER_THEME_PROTOCOL_VERSION,
          connected: true,
          theme: {
            colors: { ntpBackground: '#091B34', accent: '#679AE5', text: '#F2F2F3' },
            colorScheme: 'dark',
          },
        },
      }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('SettingsAppearance.browserTheme.synced');

    act(() => {
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        data: {
          type: BROWSER_THEME_UPDATE_TYPE,
          version: BROWSER_THEME_PROTOCOL_VERSION,
          connected: true,
          theme: null,
        },
      }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('SettingsAppearance.browserTheme.defaultTheme');

    postMessageSpy.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'SettingsAppearance.browserTheme.refresh' }));
    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: BROWSER_THEME_REQUEST_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION },
      expect.any(String),
    );
  });
});
