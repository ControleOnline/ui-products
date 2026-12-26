import { useEffect } from 'react';
import { useStore } from '@store';
import { prefetchStockTexts } from '../../domain/stockText';

export { stockText as tt, stockCountText } from '../../domain/stockText';

/**
 * Re-render the stock screens when translations change and return a value that changes with them, so
 * memoized column lists and options can depend on it. `global.t` resolves missing keys asynchronously
 * (after the first render). Returns the translate store snapshot, not `getters.messages`: ui-common's
 * Translate hands the same mutated object to `setMessages` on every update, so `messages` keeps its
 * identity and a memo keyed on it never recomputes (raw keys stayed on screen — QA on ui-products#76).
 * The store snapshot is a new object on every translate commit.
 * On mount it also fetches every stock text still missing, so texts read only later (empty states,
 * counts) are already loaded instead of depending on ui-common's per-miss queue.
 */
export const useStockTranslations = () => {
  useEffect(() => {
    prefetchStockTexts();
  }, []);
  return useStore('translate');
};
