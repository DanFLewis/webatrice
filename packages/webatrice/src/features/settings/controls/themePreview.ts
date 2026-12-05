import type { CSSProperties } from 'react';

import {
  hexToRgbTriplet,
  resolvePalette,
  type BrowserThemeSnapshot,
  type ColorScheme,
  type PaletteToken,
} from '@app/services';
import type { ThemeName } from '@app/types';

const PREVIEW_TOKENS: readonly PaletteToken[] = [
  'bg-base',
  'bg-surface',
  'border-subtle',
  'accent-primary',
  'text-primary',
  'text-secondary',
  'text-muted',
];

export const hexToTriplet = hexToRgbTriplet;

export function previewVars(
  themeName: ThemeName,
  scheme: ColorScheme,
  browserSnapshot?: BrowserThemeSnapshot | null,
): CSSProperties {
  const palette = resolvePalette(themeName, scheme, browserSnapshot);
  return Object.fromEntries(
    PREVIEW_TOKENS.map((token) => [`--${token}`, hexToTriplet(palette[token])]),
  ) as CSSProperties;
}
