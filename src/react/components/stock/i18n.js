import { useStore } from '@store';

export { stockText as tt, stockCountText } from '../../domain/stockText';

/**
 * Re-render the stock screens when translations change and return the messages object, so memoized
 * column lists can depend on it. `global.t` resolves missing keys asynchronously (after the first render).
 */
export const useStockTranslations = () => useStore('translate')?.getters?.messages;
