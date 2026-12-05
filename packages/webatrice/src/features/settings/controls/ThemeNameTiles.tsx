import { useTranslation } from 'react-i18next';
import { Globe, RefreshCw, type LucideIcon } from 'lucide-react';

import { useBrowserTheme, useSettings, useThemeName } from '@app/hooks';
import { requestBrowserThemeSync, type BrowserThemeStatus } from '@app/services';
import { ThemeName } from '@app/types';
import { cx } from '@app/utils';

import type { CustomControlProps } from '../registry';
import { ThemePreview, ThemeTile } from './ThemeTile';

const THEME_NAME_LABEL_KEYS: Record<ThemeName, string> = {
  [ThemeName.Midnight]: 'SettingsAppearance.themeName.midnight',
  [ThemeName.Graphite]: 'SettingsAppearance.themeName.graphite',
  [ThemeName.Carbon]: 'SettingsAppearance.themeName.carbon',
  [ThemeName.Browser]: 'SettingsAppearance.themeName.browser',
};

const BROWSER_STATUS_KEYS: Record<BrowserThemeStatus, string> = {
  synced: 'SettingsAppearance.browserTheme.synced',
  'default-theme': 'SettingsAppearance.browserTheme.defaultTheme',
  unavailable: 'SettingsAppearance.browserTheme.unavailable',
};

const THEME_TILES: readonly { name: ThemeName; icon?: LucideIcon }[] = [
  { name: ThemeName.Midnight },
  { name: ThemeName.Graphite },
  { name: ThemeName.Carbon },
  { name: ThemeName.Browser, icon: Globe },
];

export default function ThemeNameTiles({ id, labelId, describedBy, disabled }: CustomControlProps) {
  const { t } = useTranslation();
  const settings = useSettings();
  const current = useThemeName();
  const browserTheme = useBrowserTheme();

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-labelledby={labelId} aria-describedby={describedBy} className="flex flex-wrap gap-gap">
        {THEME_TILES.map(({ name, icon }) => (
          <ThemeTile
            key={name}
            id={name === current ? id : undefined}
            name={`${id}-theme-name`}
            value={name}
            checked={current === name}
            disabled={disabled}
            onSelect={() => {
              if (name === ThemeName.Browser) {
                requestBrowserThemeSync();
              }
              void settings.update({ themeName: name });
            }}
            icon={icon}
            label={t(THEME_NAME_LABEL_KEYS[name])}
            preview={
              <ThemePreview
                themeName={name}
                shade="split"
                browserSnapshot={name === ThemeName.Browser ? browserTheme.snapshot : undefined}
              />
            }
          />
        ))}
      </div>
      {current === ThemeName.Browser && (
        <div
          role="status"
          className={cx(
            'flex flex-wrap items-center gap-2 rounded-ui border border-border-subtle',
            'bg-bg-sunken/70 px-3 py-2 text-[12px] text-text-secondary',
          )}
        >
          <span
            aria-hidden
            className={cx(
              'h-2 w-2 shrink-0 rounded-full',
              browserTheme.status === 'synced' ? 'bg-status-success'
                : browserTheme.status === 'default-theme' ? 'bg-status-warning' : 'bg-text-muted',
            )}
          />
          <span className="flex-1">{t(BROWSER_STATUS_KEYS[browserTheme.status])}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => requestBrowserThemeSync()}
            className={cx(
              'inline-flex items-center gap-1 rounded-ui border border-border-control bg-bg-surface',
              'px-2 py-1 text-[11px] font-medium text-text-primary transition-colors',
              'hover:border-border-strong hover:bg-bg-elevated disabled:cursor-not-allowed disabled:opacity-45',
            )}
          >
            <RefreshCw size={12} aria-hidden />
            {t('SettingsAppearance.browserTheme.refresh')}
          </button>
        </div>
      )}
    </div>
  );
}
