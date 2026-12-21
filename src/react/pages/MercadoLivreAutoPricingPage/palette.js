// Pure resolution of the screen palette from the raw theme tokens (store `getters.colors` merged with the
// current company theme) and the palette from `resolveThemePalette`. A token set to `transparent` (or empty)
// counts as missing, so a selected item, the Mercado Livre badge, the switch track and the card surface never
// render invisible when the company theme leaves a token transparent (ui-products#57 QA re-review).

export const isUsableColor = value =>
  typeof value === 'string' && value.trim() !== '' && value.trim().toLowerCase() !== 'transparent';

export const pickColor = (...values) => values.find(isUsableColor);

const sameColor = (a, b) =>
  isUsableColor(a) && isUsableColor(b) && a.trim().toLowerCase() === b.trim().toLowerCase();

// On web the theme store hands out CSS variables (`var(--co-theme-primary)`) instead of literal colors, with
// the values set on :root. Contrast needs the literal value, so variables are read from the document.
const readDocumentVariable = name => {
  const root = globalThis.document?.documentElement;
  if (!root || typeof globalThis.getComputedStyle !== 'function') return '';
  return globalThis.getComputedStyle(root).getPropertyValue(name).trim();
};

let readVariable = readDocumentVariable;

// Test hook: swap the CSS variable lookup (no DOM under node --test). Pass nothing to restore the default.
export const setCssVariableReader = reader => {
  readVariable = typeof reader === 'function' ? reader : readDocumentVariable;
};

const MAX_VARIABLE_DEPTH = 5;

// Resolves `var(--name)` / `var(--name, fallback)` (nested up to MAX_VARIABLE_DEPTH) to a literal color.
export const resolveCssColor = (value, depth = 0) => {
  if (!isUsableColor(value)) return value;
  const variable = value.trim().match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
  if (!variable || depth >= MAX_VARIABLE_DEPTH) return value;
  const resolved = readVariable(variable[1]);
  const next = isUsableColor(resolved) ? resolved : variable[2];
  return next ? resolveCssColor(next, depth + 1) : value;
};

// Parses `#rgb`, `#rrggbb` (alpha ignored), `rgb()/rgba()` and CSS variables holding those into [r, g, b];
// anything else returns null.
export const parseColor = input => {
  const value = resolveCssColor(input);
  if (!isUsableColor(value)) return null;
  const color = value.trim();
  const hex = color.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    const digits = hex[1].length < 6 ? hex[1].split('').map(c => c + c).join('') : hex[1];
    return [0, 2, 4].map(i => parseInt(digits.slice(i, i + 2), 16));
  }
  const rgb = color.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  return rgb ? rgb.slice(1, 4).map(Number) : null;
};

const luminance = ([r, g, b]) => {
  const channel = c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

// WCAG contrast ratio; 0 when a color cannot be parsed, so unparsable tokens never win on contrast.
export const contrastRatio = (a, b) => {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return 0;
  const [hi, lo] = [luminance(ca), luminance(cb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const READABLE_CONTRAST = 4.5;

/**
 * First theme token readable on `background` (WCAG AA 4.5:1). When none reaches it, the candidate with the
 * highest contrast wins. A tenant theme can set `onPrimary`/`buttonText` to a shade of its own primary
 * (dev: text 0,109,104 on primary 0,186,177 = 2.6:1), which made the selected item hard to read.
 */
export const pickReadableOn = (background, ...candidates) => {
  const usable = candidates.filter(isUsableColor);
  if (!parseColor(background)) return usable[0];
  const readable = usable.find(color => contrastRatio(color, background) >= READABLE_CONTRAST);
  if (readable) return readable;
  return usable.reduce(
    (best, color) => (contrastRatio(color, background) > contrastRatio(best, background) ? color : best),
    usable[0],
  );
};

export const resolveScreenPalette = (themeColors = {}, palette = {}) => {
  const raw = themeColors || {};
  const base = palette || {};

  const background = pickColor(base.background, raw.background, base.pageBackground, raw.pageBackground);
  const text = pickColor(base.text, raw.text, base.textPrimary, raw.textPrimary);
  const textSecondary = pickColor(base.textSecondary, raw.textSecondary, text);

  const primary = pickColor(
    raw.primary,
    raw['q-primary'],
    raw.btnPrimary,
    base.primary,
    raw.buttonBackground,
    base.buttonBackground,
    raw.switchOnTrack,
    base.switchOnTrack,
    base.secondary,
    text,
  );

  let surface = pickColor(
    raw.surface,
    raw.cardBackground,
    raw.panelBackground,
    raw.sectionBackground,
    base.surface,
    raw.inputBackground,
    base.inputBackground,
    base.white,
    raw.white,
  );
  if (!surface || sameColor(surface, background)) {
    surface = pickColor(base.white, raw.white, base.surface, background);
  }

  const border = pickColor(
    raw.inputBorder,
    raw.selectBorder,
    raw.cardBorder,
    raw.panelBorder,
    raw.dividerBorder,
    base.border,
    raw.border,
    base.dividerBorder,
  );

  const onPrimary = pickReadableOn(
    primary,
    raw.onPrimary,
    base.onPrimary,
    raw.buttonText,
    base.buttonText,
    raw.textInverse,
    base.textInverse,
    base.white,
    raw.white,
    text,
  );

  const badge = pickColor(raw.mercadoLivre, raw.warning, base.warning, raw.textWarning, base.textWarning, base.warning);
  const onBadge = pickReadableOn(badge, raw.onMercadoLivre, base.onMercadoLivre, text, base.white, raw.white);

  const switchOnTrack = pickColor(raw.switchOnTrack, base.switchOnTrack, primary);
  const switchOffTrack = pickColor(raw.switchOffTrack, base.switchOffTrack, raw.inputBorder, border, base.textSecondary);
  const switchOnThumb = pickColor(raw.switchOnThumb, base.switchOnThumb, base.white, raw.white);
  const switchOffThumb = pickColor(raw.switchOffThumb, base.switchOffThumb, base.white, raw.white);

  return {
    ...base,
    background: background || base.background,
    text: text || base.text,
    textSecondary: textSecondary || base.textSecondary,
    primary,
    surface,
    border,
    onPrimary,
    badge,
    onBadge,
    switchOnTrack,
    switchOffTrack,
    switchOnThumb,
    switchOffThumb,
    success: pickColor(base.success, raw.success, raw.textSuccess, base.textSuccess) || base.success,
    warning: pickColor(raw.warning, base.warning, raw.textWarning, base.textWarning) || base.warning,
    error: pickColor(base.error, raw.error, raw.textDanger, base.textDanger) || base.error,
    info: pickColor(base.info, raw.info, raw.textInfo, base.textInfo, base.info) || base.info,
    white: pickColor(base.white, raw.white),
  };
};
