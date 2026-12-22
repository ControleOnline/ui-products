import { useStore } from '@store';

// Texts of the "Concorrência" screen come from translations (store `products`, type `competition`), seeded
// by the api-platform-integration migration of ui-products#55. The palette is the one of the auto pricing screen.
export const tt = key => global.t?.t('products', 'competition', key);

// Re-render when the translations arrive (they resolve after the first render).
export const useTranslationsRefresh = () => {
  useStore('translate');
};

export { resolveScreenPalette } from '../MercadoLivreAutoPricingPage/palette';
