'use strict';

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((c) => clampByte(c).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function normalizeColor(input) {
  if (Array.isArray(input) && input.length >= 3) {
    const [r, g, b, a] = input;
    if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number'
      || !Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return undefined;
    }
    if (a !== undefined && (typeof a !== 'number' || !Number.isFinite(a) || a <= 0)) {
      return undefined;
    }
    return rgbToHex(r, g, b);
  }

  if (typeof input !== 'string') {
    return undefined;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return undefined;
  }

  const shortHex = /^#?([0-9a-f]{3})$/i.exec(trimmed);
  if (shortHex) {
    const [r, g, b] = [...shortHex[1]].map((c) => parseInt(c + c, 16));
    return rgbToHex(r, g, b);
  }

  const fullHex = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(trimmed);
  if (fullHex) {
    if (fullHex[2] && parseInt(fullHex[2], 16) === 0) {
      return undefined;
    }
    return '#' + fullHex[1].toUpperCase();
  }

  const rgbMatch = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[\s,]\s*(\d+(?:\.\d+)?)\s*[\s,]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?%?))?\s*\)$/i.exec(trimmed);
  if (rgbMatch) {
    const alphaRaw = rgbMatch[4];
    if (alphaRaw !== undefined) {
      const alpha = alphaRaw.endsWith('%') ? parseFloat(alphaRaw) / 100 : parseFloat(alphaRaw);
      if (!Number.isFinite(alpha) || alpha <= 0) {
        return undefined;
      }
    }
    return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  }

  return undefined;
}

function colorSaturation(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) {
    return 0;
  }
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

function firstColor(candidates) {
  for (const candidate of candidates) {
    const normalized = normalizeColor(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return undefined;
}

function pickAccents(rawColors, excluded) {
  const accentKeys = [
    rawColors.tab_line,
    rawColors.icons_attention,
    rawColors.toolbar_field_border_focus,
    rawColors.popup_highlight,
    rawColors.toolbar_field_highlight,
    rawColors.tab_loading,
    rawColors.sidebar_highlight,
    rawColors.button_background_active,
  ];

  const unique = [];
  for (const candidate of accentKeys) {
    const hex = normalizeColor(candidate);
    if (hex && !unique.includes(hex)) {
      unique.push(hex);
    }
  }

  const distinct = unique.filter((hex) => !excluded.has(hex));
  const pool = distinct.length > 0 ? distinct : unique;
  if (pool.length === 0) {
    return {};
  }

  const chromatic = pool.filter((hex) => colorSaturation(hex) >= 0.2);
  const ordered = chromatic.length > 0 ? chromatic : pool;
  const accent = ordered[0];
  const accentSecondary = ordered.find((hex) => hex !== accent) ?? pool.find((hex) => hex !== accent);

  return {
    accent,
    ...(accentSecondary ? { accentSecondary } : {}),
  };
}

function extractThemeSnapshot(theme) {
  if (!theme || typeof theme !== 'object' || !theme.colors || typeof theme.colors !== 'object') {
    return null;
  }

  const c = theme.colors;
  const colors = {};

  const assign = (key, value) => {
    if (value) {
      colors[key] = value;
    }
  };

  assign('ntpBackground', firstColor([c.ntp_background]));
  assign('frame', firstColor([c.frame, c.accentcolor]));
  assign('toolbar', firstColor([c.toolbar]));
  assign('toolbarField', firstColor([c.toolbar_field]));
  assign('popup', firstColor([c.popup]));
  assign('sidebar', firstColor([c.sidebar]));
  assign('tabSelected', firstColor([c.tab_selected]));
  assign('text', firstColor([c.ntp_text, c.toolbar_text, c.popup_text, c.tab_background_text, c.textcolor]));
  assign('toolbarText', firstColor([c.toolbar_text, c.bookmark_text]));
  assign('popupText', firstColor([c.popup_text]));
  assign('border', firstColor([c.popup_border, c.toolbar_bottom_separator, c.toolbar_field_border, c.sidebar_border]));
  assign('accentText', firstColor([c.popup_highlight_text, c.toolbar_field_highlight_text]));

  const surfaceSet = new Set(
    [colors.ntpBackground, colors.frame, colors.toolbar, colors.popup, colors.sidebar].filter(Boolean),
  );
  const { accent, accentSecondary } = pickAccents(c, surfaceSet);
  assign('accent', accent);
  assign('accentSecondary', accentSecondary);

  if (Object.keys(colors).length === 0) {
    return null;
  }

  const rawScheme = theme.properties && theme.properties.color_scheme;
  const colorScheme = rawScheme === 'light' || rawScheme === 'dark' ? rawScheme : undefined;

  return colorScheme ? { colors, colorScheme } : { colors };
}

async function readCurrentTheme(windowId) {
  const theme = typeof windowId === 'number'
    ? await browser.theme.getCurrent(windowId)
    : await browser.theme.getCurrent();
  return extractThemeSnapshot(theme);
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== 'webatrice:get-theme') {
    return undefined;
  }
  const windowId = sender && sender.tab ? sender.tab.windowId : undefined;
  return readCurrentTheme(windowId).then((theme) => ({
    connected: true,
    theme,
  }));
});

browser.theme.onUpdated.addListener(async (updateInfo) => {
  const windowId = updateInfo && typeof updateInfo.windowId === 'number' ? updateInfo.windowId : undefined;
  const theme = updateInfo && updateInfo.theme
    ? extractThemeSnapshot(updateInfo.theme)
    : await readCurrentTheme(windowId);

  const query = typeof windowId === 'number' ? { windowId } : {};
  const tabs = await browser.tabs.query(query);
  for (const tab of tabs) {
    if (typeof tab.id !== 'number') {
      continue;
    }
    browser.tabs.sendMessage(tab.id, {
      type: 'webatrice:theme-updated',
      connected: true,
      theme,
    }).catch(() => {
      // Ignore tabs without the content script (e.g. about:* or privileged pages).
    });
  }
});
