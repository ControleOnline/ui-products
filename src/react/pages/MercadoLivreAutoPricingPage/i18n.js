import { useStore } from '@store';

// Texts of the "Preço automático" screen come from translations (store `products`, type `auto_pricing`).
// The pt-BR rows are seeded by the api-platform-integration migration of ui-products#57.
export const tt = key => global.t?.t('products', 'auto_pricing', key);

/**
 * Re-render the caller when translations change. `global.t` resolves missing keys asynchronously (after the
 * first render) and the provider refresh does not reach an already mounted navigator screen, so without this
 * subscription the screen keeps the humanized key fallback ("Section Pricing") until it is remounted.
 */
export const useTranslationsRefresh = () => {
  useStore('translate');
};

/**
 * Theme palette with the semantic tokens used by the screen. Surfaces and text on primary come from the
 * theme (`surface`, `onPrimary`); the Mercado Livre badge uses the theme `mercadoLivre` token when the
 * company theme defines it, otherwise the `warning` token.
 */
export const resolveScreenPalette = colors => ({
  ...colors,
  surface: colors.surface || colors.background,
  onPrimary: colors.onPrimary || colors.white,
  badge: colors.mercadoLivre || colors.warning,
  onBadge: colors.onMercadoLivre || colors.text,
});
