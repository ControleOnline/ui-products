import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '@store';
import { api } from '@controleonline/ui-common/src/api';
import {
  buildCostComposition,
  computeBurnFloor,
  computeBurnTarget,
  computeMinimumPrice,
  resolveFullBand,
  toNumber,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import {
  COMPETITION_ENDPOINT,
  findForProduct,
  normalizeReport,
} from '@controleonline/ui-products/src/react/domain/mercadoLivreCompetition';

// Product data for the summary: listings and cost lines come from the existing costs endpoint
// (api-platform-integration#251). Full entry date / age, price_to_win and pilot movements are read from the
// listing when the integration provides them (api-platform-integration#413, api-platform-products#72);
// without them the screen shows the "no data" states instead of inventing values.
const pickListing = listings => {
  const linked = (listings || []).filter(listing => listing?.item);
  return linked.find(listing => listing.logistic_type === 'fulfillment') || linked[0] || null;
};

export default function useProductPricingInsights({ productId, draft }) {
  const peopleStore = useStore('people');
  const { currentCompany } = peopleStore.getters;
  const productsStore = useStore('products');
  const [product, setProduct] = useState(null);
  const [costs, setCosts] = useState(null);
  const [competition, setCompetition] = useState(null);
  const [status, setStatus] = useState(productId ? 'loading' : 'idle');

  const load = useCallback(async () => {
    if (!productId || !currentCompany?.id) return;
    setStatus('loading');
    try {
      const [productData, costData] = await Promise.all([
        productsStore.actions.get(productId),
        api.fetch(`/marketplace/integrations/mercadolivre/products/${productId}/costs`, {
          params: { provider_id: currentCompany.id },
        }),
      ]);
      // Competition reading of the product (api-platform-integration#413); a failure only hides the notice.
      const competitionData = await api
        .fetch(COMPETITION_ENDPOINT, { params: { provider_id: currentCompany.id } })
        .catch(() => null);
      setCompetition(findForProduct(normalizeReport(competitionData).items, productId));
      setProduct(productData || null);
      setCosts(costData || null);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [productId, currentCompany?.id, productsStore.actions]);

  useEffect(() => {
    load();
  }, [load]);

  const insights = useMemo(() => {
    if (!productId || !costs) return null;
    const picked = pickListing(costs.listings);
    const listing = picked && competition ? { ...picked, price_to_win: competition } : picked;
    const composition = buildCostComposition(listing || costs.listings?.[0]);
    const minimumPrice = computeMinimumPrice(composition?.total, draft?.minMarginPct);
    const currentPrice = toNumber(listing?.price ?? costs.product_price);
    const isFull = listing?.logistic_type === 'fulfillment';
    const band = isFull
      ? resolveFullBand(draft?.fullBurn, { entryDate: listing?.full_entry_date, ageDays: listing?.full_age_days })
      : null;
    const burnFloor = computeBurnFloor({
      totalCost: composition?.total,
      costProven: composition?.proven,
      ceilingBelowCostPct: draft?.fullBurn?.ceilingBelowCostPct,
      minimumPrice,
    });
    return {
      listing,
      hasListing: Boolean(listing),
      composition,
      minimumPrice,
      currentPrice,
      isFull,
      band,
      burnFloor,
      burnTarget: computeBurnTarget({ referencePrice: currentPrice, band, floor: burnFloor }),
    };
  }, [productId, costs, competition, draft?.minMarginPct, draft?.fullBurn]);

  return { status, reload: load, product, insights };
}
