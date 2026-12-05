import { deriveBrowserPalette, PALETTES, type BrowserThemeSnapshot } from '@app/services';
import { PREFERENCE_DEFAULTS, STATIC_THEME_NAMES, ThemeName } from '@app/types';

import { hexToTriplet, previewVars } from './themePreview';

describe('themePreview', () => {
  it('turns a hex colour into the space-separated RGB triplet the tokens use', () => {
    expect(hexToTriplet('#14101F')).toBe('20 16 31');
    expect(hexToTriplet('fff')).toBe('255 255 255');
  });

  it.each(STATIC_THEME_NAMES)('scopes the real %s palettes as token custom properties', (name) => {
    const dark = previewVars(name, 'dark') as Record<string, string>;
    const light = previewVars(name, 'light') as Record<string, string>;
    expect(dark['--bg-base']).toBe(hexToTriplet(PALETTES[name].dark['bg-base']));
    expect(light['--bg-base']).toBe(hexToTriplet(PALETTES[name].light['bg-base']));
    expect(light['--accent-primary']).toBe(hexToTriplet(PALETTES[name].light['accent-primary']));
    expect(Object.keys(dark)).toEqual(expect.arrayContaining(['--bg-surface', '--border-subtle', '--text-muted']));
  });

  it('scopes the derived browser palette when synced, and falls back to default otherwise', () => {
    const fallback = previewVars(ThemeName.Browser, 'dark', null) as Record<string, string>;
    expect(fallback['--bg-base']).toBe(hexToTriplet(PALETTES[PREFERENCE_DEFAULTS.themeName].dark['bg-base']));

    const snapshot: BrowserThemeSnapshot = {
      colors: {
        ntpBackground: '#091B34',
        toolbar: '#123568',
        accent: '#679AE5',
        accentSecondary: '#A751E1',
        text: '#F2F2F3',
      },
      colorScheme: 'dark',
    };
    const derived = deriveBrowserPalette(snapshot, 'dark');
    const synced = previewVars(ThemeName.Browser, 'dark', snapshot) as Record<string, string>;
    expect(synced['--bg-base']).toBe(hexToTriplet(derived['bg-base']));
    expect(synced['--accent-primary']).toBe(hexToTriplet(derived['accent-primary']));
  });
});
