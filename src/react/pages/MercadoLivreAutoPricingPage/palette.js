// Pure resolution of the screen palette from the raw theme tokens (store `getters.colors` merged with the
// current company theme) and the palette from `resolveThemePalette`. A token set to `transparent` (or empty)
// counts as missing, so a selected item, the Mercado Livre badge, the switch track and the card surface never
// render invisible when the company theme leaves a token transparent (ui-products#57 QA re-review).

export const isUsableColor = value =>
  typeof value === 'string' && value.trim() !== '' && value.trim().toLowerCase() !== 'transparent';

export const pickColor = (...values) => values.find(isUsableColor);

const sameColor = (a, b) =>
  isUsableColor(a) && isUsableColor(b) && a.trim().toLowerCase() === b.trim().toLowerCase();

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

  const onPrimary = pickColor(raw.onPrimary, base.onPrimary, raw.buttonText, base.buttonText, raw.textInverse, base.textInverse, base.white);

  const badge = pickColor(raw.mercadoLivre, raw.warning, base.warning, raw.textWarning, base.textWarning, base.warning);
  const onBadge = pickColor(raw.onMercadoLivre, base.onMercadoLivre, text);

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
