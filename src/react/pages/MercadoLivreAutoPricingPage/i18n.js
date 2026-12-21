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
 * Theme palette with the semantic tokens used by the screen, resolved in `./palette` (pure, so the domain
 * tests cover it without a renderer): `transparent` tokens count as missing, surfaces fall back to the card
 * tokens and the Mercado Livre badge to the theme `warning` token.
 */
export { resolveScreenPalette } from './palette';
