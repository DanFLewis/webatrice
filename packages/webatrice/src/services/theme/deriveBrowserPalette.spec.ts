import { PREFERENCE_DEFAULTS, ThemeName } from '@app/types';

import type { BrowserThemeSnapshot } from './browserTheme';
import { deriveBrowserPalette, resolvePalette } from './deriveBrowserPalette';
import { PALETTES, type Palette, type PaletteToken } from './palettes';

type Hex = string;

const channels = (hex: Hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: Hex): number {
  const [r, g, b] = channels(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Hex, b: Hex): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function composite(color: Hex, alpha: number, under: Hex): Hex {
  const top = channels(color);
  const bottom = channels(under);
  return `#${top.map((c, i) => Math.round(alpha * c + (1 - alpha) * bottom[i]).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function lightness(hex: Hex): number {
  const y = luminance(hex);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

const SURFACES: PaletteToken[] = ['bg-sunken', 'bg-base', 'bg-surface', 'bg-elevated'];
const TEXT: PaletteToken[] = [
  'text-primary', 'text-secondary', 'text-muted', 'text-link', 'accent-primary',
  'accent-primary-hover', 'status-danger', 'status-success', 'status-warning', 'status-info',
];
const CONTROLS: PaletteToken[] = [
  'border-control', 'accent-primary', 'status-danger', 'status-success', 'status-warning', 'status-info',
];
const RINGS: PaletteToken[] = ['seat-select', 'seat-attach', 'seat-doesnt-untap', 'accent-primary'];
const WHITE = '#FFFFFF';

function auditPairs(p: Palette) {
  const pairs: { name: string; fg: Hex; bg: Hex; min: number }[] = [];
  const add = (fgName: string, fg: Hex, bgName: string, bg: Hex, min: number) =>
    pairs.push({ name: `${fgName} on ${bgName}`, fg, bg, min });
  const tint = (alpha: number, surface: PaletteToken) => composite(p['accent-primary'], alpha, p[surface]);

  for (const text of TEXT) {
    for (const surface of SURFACES) {
      add(text, p[text], surface, p[surface], 4.5);
    }
  }
  for (const text of ['text-primary', 'text-secondary', 'text-muted'] as PaletteToken[]) {
    add(text, p[text], 'table-felt', p['table-felt'], 4.5);
  }
  for (const text of ['text-primary', 'accent-primary', 'text-link', 'text-muted'] as PaletteToken[]) {
    add(text, p[text], 'accent-soft', p['accent-soft'], 4.5);
  }
  for (const surface of ['bg-base', 'bg-surface', 'bg-elevated'] as PaletteToken[]) {
    add('accent-primary', p['accent-primary'], `accent/15 on ${surface}`, tint(0.15, surface), 4.5);
  }
  for (const surface of ['bg-surface', 'bg-elevated'] as PaletteToken[]) {
    add('text-primary', p['text-primary'], `accent/25 on ${surface}`, tint(0.25, surface), 4.5);
  }
  add('text-muted', p['text-muted'], 'accent/20 on bg-surface', tint(0.2, 'bg-surface'), 4.5);
  for (const status of ['status-danger', 'status-warning', 'status-success', 'status-info'] as PaletteToken[]) {
    const banner = composite(p[status], 0.1, p['bg-surface']);
    add(status, p[status], `${status}/10 on bg-surface`, banner, 4.5);
    add('text-primary', p['text-primary'], `${status}/10 on bg-surface`, banner, 4.5);
  }
  add('text-on-accent', p['text-on-accent'], 'accent-primary', p['accent-primary'], 4.5);
  add('text-on-accent', p['text-on-accent'], 'accent-primary-hover', p['accent-primary-hover'], 4.5);
  add('white', WHITE, 'accent-secondary', p['accent-secondary'], 4.5);
  add('text-on-accent', p['text-on-accent'], 'status-danger', p['status-danger'], 4.5);
  add('text-on-accent', p['text-on-accent'], 'status-success', p['status-success'], 4.5);
  add('over-art-text', p['over-art-text'], 'over-art-backdrop', p['over-art-backdrop'], 4.5);
  for (const surface of SURFACES) {
    add('text-disabled', p['text-disabled'], surface, p[surface], 3);
  }
  for (const control of CONTROLS) {
    for (const surface of SURFACES) {
      add(control, p[control], surface, p[surface], 3);
    }
  }
  add('border-control', p['border-control'], 'bg-sunken', p['bg-sunken'], 3);
  for (const ring of RINGS) {
    for (const surface of ['table-felt', 'bg-surface'] as PaletteToken[]) {
      add(ring, p[ring], surface, p[surface], 3);
    }
  }
  return pairs;
}

const SNAPSHOTS: readonly (readonly [string, BrowserThemeSnapshot])[] = [
  ['pywalfox dark navy', {
    colors: {
      ntpBackground: '#091B34',
      frame: '#091B34',
      toolbar: '#123568',
      popup: '#123568',
      accent: '#679AE5',
      accentSecondary: '#A751E1',
      text: '#F2F2F3',
    },
    colorScheme: 'dark',
  }],
  ['warm light wallpaper', {
    colors: {
      ntpBackground: '#F7F1E5',
      frame: '#EFE6D5',
      toolbar: '#FBF7EF',
      accent: '#C45B24',
      accentSecondary: '#2F7D57',
      text: '#221C16',
    },
    colorScheme: 'light',
  }],
  ['monochrome grey', {
    colors: {
      frame: '#181818',
      toolbar: '#262626',
      accent: '#808080',
      text: '#E6E6E6',
    },
  }],
  ['harsh neon yellow & dark red', {
    colors: {
      ntpBackground: '#2D0404',
      toolbar: '#500A0A',
      accent: '#FFFF00',
      accentSecondary: '#FFEA00',
      text: '#FFE0E0',
    },
    colorScheme: 'dark',
  }],
  ['partial frame-only snapshot', {
    colors: {
      frame: '#132A13',
      text: '#E8F5E9',
    },
  }],
];

const CASES = SNAPSHOTS.flatMap(([label, snapshot]) =>
  (['dark', 'light'] as const).map((scheme) => [label, scheme, snapshot] as const),
);

describe.each(CASES)('deriveBrowserPalette (%s -> %s)', (_label, scheme, snapshot) => {
  const palette = deriveBrowserPalette(snapshot, scheme);

  test('passes all 104 WCAG AA UI contrast pairs', () => {
    const pairs = auditPairs(palette);
    expect(pairs).toHaveLength(104);
    for (const pair of pairs) {
      expect(contrast(pair.fg, pair.bg), `${pair.name} (${pair.fg} on ${pair.bg})`).toBeGreaterThanOrEqual(pair.min);
    }
  });

  test('keeps dimmed text-on-accent at AA and disabled text quieter than muted text', () => {
    for (const fill of ['accent-primary', 'accent-primary-hover'] as PaletteToken[]) {
      const dimmed = composite(palette['text-on-accent'], 0.8, palette[fill]);
      expect(contrast(dimmed, palette[fill]), fill).toBeGreaterThanOrEqual(4.5);
    }
    for (const surface of SURFACES) {
      expect(contrast(palette['text-disabled'], palette[surface]), surface)
        .toBeLessThan(contrast(palette['text-muted'], palette[surface]));
    }
  });

  test('steps surfaces far enough apart and preserves shared game tokens', () => {
    const step = (a: PaletteToken, b: PaletteToken) => Math.abs(lightness(palette[a]) - lightness(palette[b]));
    expect(step('bg-sunken', 'bg-base')).toBeGreaterThanOrEqual(3);
    expect(step('bg-base', 'bg-surface')).toBeGreaterThanOrEqual(5);
    expect(step('bg-surface', 'bg-elevated')).toBeGreaterThanOrEqual(4);
    expect(step('bg-base', 'table-felt')).toBeGreaterThanOrEqual(4);
    expect(contrast(palette['border-subtle'], palette['bg-surface'])).toBeGreaterThanOrEqual(1.4);

    const reference = PALETTES[ThemeName.Midnight].dark;
    const shared: PaletteToken[] = [
      'mana-w', 'mana-u', 'mana-b', 'mana-r', 'mana-g', 'mana-c', 'mana-o',
      'over-art-life', 'seat-flash-gain', 'seat-flash-loss',
    ];
    for (const token of shared) {
      expect(palette[token], token).toBe(reference[token]);
    }
  });
});

describe('resolvePalette', () => {
  test('returns static palettes directly and falls back cleanly for unsynced Browser theme', () => {
    expect(resolvePalette(ThemeName.Carbon, 'dark')).toBe(PALETTES[ThemeName.Carbon].dark);
    expect(resolvePalette(ThemeName.Browser, 'dark', null)).toBe(PALETTES[PREFERENCE_DEFAULTS.themeName].dark);

    const snapshot = SNAPSHOTS[0][1];
    const derived = resolvePalette(ThemeName.Browser, 'dark', snapshot);
    expect(derived['bg-base']).toBe('#091B34');
  });
});
