import { useMemo } from 'react';
import { useStore } from '@store';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';

/**
 * Manager theme tokens for the stock screens (ui-products#76). State tones map to theme tokens:
 * info, success, warning, danger (error), brand (primary) and brandSecondary (secondary). Values may be CSS variables on web.
 */
export default function useStockPalette() {
  const themeStore = useStore('theme');
  const peopleStore = useStore('people');
  const themeColors = themeStore.getters.colors;
  const { currentCompany } = peopleStore.getters;

  return useMemo(() => {
    const merged = { ...(themeColors || {}), ...(currentCompany?.theme?.colors || {}) };
    const palette = resolveThemePalette(merged, baseColors);
    const tones = {
      info: palette.info,
      success: palette.success,
      warning: palette.warning,
      danger: palette.error,
      brand: palette.primary,
      brandSecondary: palette.secondary || palette.primary,
      neutral: palette.textSecondary,
    };
    // Surfaces and text on buttons come from theme tokens only; `white` is the theme base token.
    const surface = merged.surface || merged.card || merged.cardBackground || palette.white;
    return {
      ...palette,
      surface,
      tones,
      buttonBackground: merged.buttonBackground || palette.primary,
      buttonText: merged.buttonText || palette.white,
    };
  }, [themeColors, currentCompany?.id]);
}
