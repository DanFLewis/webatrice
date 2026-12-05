import {
  BROWSER_THEME_PROTOCOL_VERSION,
  BROWSER_THEME_READY_TYPE,
  BROWSER_THEME_REQUEST_TYPE,
  BROWSER_THEME_STORAGE_KEY,
  BROWSER_THEME_UPDATE_TYPE,
  detectBrowserThemeScheme,
  getBrowserThemeState,
  normalizeHexColor,
  readBootBrowserTheme,
  requestBrowserThemeSync,
  resetBrowserThemeForTesting,
  sanitizeBrowserThemeSnapshot,
  startBrowserThemeBridge,
  subscribeToBrowserTheme,
  writeBootBrowserTheme,
  type BrowserThemeSnapshot,
} from './browserTheme';

const SAMPLE_PYWALFOX: BrowserThemeSnapshot = {
  colors: {
    ntpBackground: '#091B34',
    frame: '#091B34',
    toolbar: '#123568',
    accent: '#679AE5',
    accentSecondary: '#A751E1',
    text: '#F2F2F3',
  },
  colorScheme: 'dark',
};

function dispatchWindowMessage(data: unknown, source: MessageEventSource | null = window) {
  window.dispatchEvent(new MessageEvent('message', { data, source }));
}

describe('browserTheme', () => {
  afterEach(() => {
    resetBrowserThemeForTesting();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test('normalizes hex, rgb/rgba strings, and Firefox RGB arrays while rejecting transparent or invalid colors', () => {
    expect(normalizeHexColor('#abc')).toBe('#AABBCC');
    expect(normalizeHexColor('123568')).toBe('#123568');
    expect(normalizeHexColor('#679ae5ff')).toBe('#679AE5');
    expect(normalizeHexColor('#679ae500')).toBeUndefined();
    expect(normalizeHexColor('rgb(9, 27, 52)')).toBe('#091B34');
    expect(normalizeHexColor('rgba(103, 154, 229, 0.85)')).toBe('#679AE5');
    expect(normalizeHexColor('rgba(103, 154, 229, 0)')).toBeUndefined();
    expect(normalizeHexColor([167, 81, 225])).toBe('#A751E1');
    expect(normalizeHexColor([167, 81, 225, 0])).toBeUndefined();
    expect(normalizeHexColor('')).toBeUndefined();
    expect(normalizeHexColor('transparent')).toBeUndefined();
    expect(normalizeHexColor(null)).toBeUndefined();
  });

  test('sanitizes incoming theme snapshots and drops empty payloads', () => {
    expect(sanitizeBrowserThemeSnapshot(null)).toBeNull();
    expect(sanitizeBrowserThemeSnapshot({ colors: {} })).toBeNull();
    expect(sanitizeBrowserThemeSnapshot({
      colors: { frame: 'rgb(9, 27, 52)', accent: '#679ae5', toolbar: 'invalid' },
      colorScheme: 'dark',
    })).toEqual({
      colors: { frame: '#091B34', accent: '#679AE5' },
      colorScheme: 'dark',
    });
  });

  test('detects dark/light polarity from explicit colorScheme or luminance', () => {
    expect(detectBrowserThemeScheme({ colors: { frame: '#FFFFFF' }, colorScheme: 'dark' })).toBe('dark');
    expect(detectBrowserThemeScheme({ colors: { ntpBackground: '#091B34' } })).toBe('dark');
    expect(detectBrowserThemeScheme({ colors: { ntpBackground: '#F4F5F8' } })).toBe('light');
    expect(detectBrowserThemeScheme({ colors: { text: '#F2F2F3' } })).toBe('dark');
    expect(detectBrowserThemeScheme({ colors: { text: '#111111' } })).toBe('light');
  });

  test('round-trips the cached snapshot in localStorage and ignores corrupt JSON', () => {
    expect(readBootBrowserTheme()).toBeNull();
    writeBootBrowserTheme(SAMPLE_PYWALFOX);
    expect(readBootBrowserTheme()).toEqual(SAMPLE_PYWALFOX);

    writeBootBrowserTheme(null);
    expect(readBootBrowserTheme()).toBeNull();

    localStorage.setItem(BROWSER_THEME_STORAGE_KEY, '{not-json');
    expect(readBootBrowserTheme()).toBeNull();
  });

  test('requests sync on start, receives live updates, and responds to extension ready announcements', () => {
    const postMessageSpy = vi.spyOn(window, 'postMessage');
    const listener = vi.fn();
    const unsubscribe = subscribeToBrowserTheme(listener);

    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: BROWSER_THEME_REQUEST_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION },
      expect.any(String),
    );
    expect(getBrowserThemeState()).toEqual({ status: 'unavailable', snapshot: null });

    dispatchWindowMessage({
      type: BROWSER_THEME_UPDATE_TYPE,
      version: BROWSER_THEME_PROTOCOL_VERSION,
      connected: true,
      theme: SAMPLE_PYWALFOX,
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(getBrowserThemeState()).toEqual({ status: 'synced', snapshot: SAMPLE_PYWALFOX });
    expect(readBootBrowserTheme()).toEqual(SAMPLE_PYWALFOX);

    dispatchWindowMessage({
      type: BROWSER_THEME_UPDATE_TYPE,
      version: BROWSER_THEME_PROTOCOL_VERSION,
      connected: true,
      theme: null,
    });

    expect(getBrowserThemeState()).toEqual({ status: 'default-theme', snapshot: null });
    expect(readBootBrowserTheme()).toBeNull();

    postMessageSpy.mockClear();
    dispatchWindowMessage({ type: BROWSER_THEME_READY_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION });
    expect(postMessageSpy).toHaveBeenCalledWith(
      { type: BROWSER_THEME_REQUEST_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION },
      expect.any(String),
    );

    unsubscribe();
  });

  test('ignores messages from other sources or incompatible protocol versions', () => {
    startBrowserThemeBridge();
    dispatchWindowMessage(
      { type: BROWSER_THEME_UPDATE_TYPE, version: 99, connected: true, theme: SAMPLE_PYWALFOX },
      window,
    );
    dispatchWindowMessage(
      { type: BROWSER_THEME_UPDATE_TYPE, version: BROWSER_THEME_PROTOCOL_VERSION, connected: true, theme: SAMPLE_PYWALFOX },
      null,
    );
    expect(getBrowserThemeState()).toEqual({ status: 'unavailable', snapshot: null });
  });

  test('hydrates cached snapshot on boot and follows cross-window storage updates', () => {
    writeBootBrowserTheme(SAMPLE_PYWALFOX);
    expect(getBrowserThemeState()).toEqual({ status: 'unavailable', snapshot: SAMPLE_PYWALFOX });

    const listener = vi.fn();
    const unsubscribe = subscribeToBrowserTheme(listener);

    const lightTheme: BrowserThemeSnapshot = {
      colors: { ntpBackground: '#F7F5EE', accent: '#3366CC', text: '#1A1A1A' },
      colorScheme: 'light',
    };
    writeBootBrowserTheme(lightTheme);
    window.dispatchEvent(new StorageEvent('storage', { key: BROWSER_THEME_STORAGE_KEY }));

    expect(listener).toHaveBeenCalled();
    expect(getBrowserThemeState()).toEqual({ status: 'synced', snapshot: lightTheme });
    requestBrowserThemeSync();
    unsubscribe();
  });
});
