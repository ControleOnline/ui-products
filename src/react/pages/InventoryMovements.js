import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@store';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import StateStore from '@controleonline/ui-common/src/react/components/StateStore';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import MovementCard from '@controleonline/ui-products/src/react/components/stock/MovementCard';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import { StockColumnsProvider, stockColumn } from '@controleonline/ui-products/src/react/components/stock/StockTableCell';
import useMovementOrders from '@controleonline/ui-products/src/react/components/stock/useMovementOrders';
import useCompanyInventories from '@controleonline/ui-products/src/react/components/stock/useCompanyInventories';
import { StockEmptyState, StockErrorAlert, StockPageHeader, formatCountLabel, StockGridArea, useLoadedOnce } from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { tt, useStockTranslations } from '@controleonline/ui-products/src/react/components/stock/i18n';
import {
  MOVEMENT_DIRECTION_OPTIONS,
  MOVEMENT_PERIOD_OPTIONS,
  MOVEMENT_TYPES,
  MOVEMENT_TYPE_FILTER_OPTIONS,
  buildMovementParams,
  formatDateTime,
  formatQuantity,
  formatSignedQuantity,
  iriToId,
  resolveMovementDirection,
  resolveMovementLocation,
  resolveMovementType,
  resolveProductName,
} from '@controleonline/ui-products/src/react/domain/inventoryStock';

const STORE = 'inventory_movements';
const DIRECTION_KEYS = { in: 'directionEntry', out: 'directionExit', both: 'movementTransfer' };

/**
 * Stock movement history (ui-products#76): DefaultTable in autoMode over GET /order_products with the
 * inventory filters of api-platform-orders#77 — one paginated request, totalItems from the API.
 */
export default function InventoryMovementsPage({ route }) {
  const palette = useStockPalette();
  const translations = useStockTranslations();
  const store = useStore(STORE);
  const { isLoading, totalItems, error, items } = store.getters;
  const { inventories, names, loaded, companyId } = useCompanyInventories();
  const orders = useMovementOrders(items);
  const loadedOnce = useLoadedOnce(isLoading);

  const [filters, setFilters] = useState(() => ({
    inventoryId: route?.params?.inventoryId ? String(route.params.inventoryId) : '',
    direction: '',
    orderType: '',
    period: '',
  }));
  const setFilter = key => value => setFilters(previous => ({ ...previous, [key]: value ?? '' }));
  const hasFilters = Object.values(filters).some(Boolean);
  const clearFilters = () => setFilters({ inventoryId: '', direction: '', orderType: '', period: '' });

  const describe = useCallback(row => {
    const orderId = iriToId(row?.order);
    const order = orderId ? orders[orderId] : null;
    const direction = resolveMovementDirection(row, filters.inventoryId || null);
    return {
      orderId,
      productName: resolveProductName(row?.product),
      type: MOVEMENT_TYPES[resolveMovementType(order)],
      location: resolveMovementLocation(row, names),
      date: order ? formatDateTime(order.orderDate) : '—',
      direction,
      directionLabel: DIRECTION_KEYS[direction] ? tt(DIRECTION_KEYS[direction]) : '',
      quantityText: formatQuantity(row?.quantity),
      signedQuantity: formatSignedQuantity(row?.quantity, direction),
    };
  }, [filters.inventoryId, names, orders]);

  // Depends on `describe`, so the grid re-renders when the orders (date/type) and location names arrive.
  const columns = useMemo(() => [
    stockColumn('date', tt('colDate'), row => describe(row).date, { palette }),
    stockColumn('product', tt('colProduct'), row => describe(row).productName, { palette }),
    stockColumn('movement', tt('colType'), row => describe(row).type?.label, { palette }),
    stockColumn('location', tt('colLocation'), row => describe(row).location, { palette }),
    stockColumn('quantity', tt('colQuantity'), row => describe(row).signedQuantity, { align: 'right', palette }),
  ], [describe, palette, translations]); // eslint-disable-line react-hooks/exhaustive-deps

  const companyInventoryIds = useMemo(() => inventories.map(inv => inv.id).filter(Boolean), [inventories]);
  const requestParams = useMemo(
    () => buildMovementParams(filters, companyInventoryIds),
    [companyInventoryIds, filters],
  );

  const inventoryOptions = useMemo(
    () => [{ value: '', label: tt('allLocations') }, ...inventories.map(inv => ({ value: String(inv.id), label: inv.inventory }))],
    [inventories, translations], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const renderCard = useCallback(
    ({ item }) => <MovementCard movement={describe(item)} palette={palette} />,
    [describe, palette],
  );

  const locationName = filters.inventoryId ? names[filters.inventoryId] || route?.params?.inventoryName : null;
  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: tt('unitMovement'), plural: tt('unitMovements') });

  const showEmpty = loadedOnce && !error && !isLoading && Number(totalItems) === 0;
  const hideGrid = showEmpty || (!!error && !isLoading);

  if (!companyId || !loaded) return <StateStore mode="display" loading={tt('loading')} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader
        title={tt('linkMovementHistory')}
        context={[locationName, count].filter(Boolean).join(' · ')}
        help={tt('movementsHelp')}
        palette={palette}
      />
      <StockFilterBar
        palette={palette}
        selects={[
          { key: 'inventoryId', label: tt('filterLocation'), value: filters.inventoryId, defaultValue: '', options: inventoryOptions, onChange: setFilter('inventoryId') },
          { key: 'orderType', label: tt('filterType'), value: filters.orderType, defaultValue: '', options: MOVEMENT_TYPE_FILTER_OPTIONS, onChange: setFilter('orderType') },
          { key: 'direction', label: tt('filterDirection'), value: filters.direction, defaultValue: '', options: MOVEMENT_DIRECTION_OPTIONS, onChange: setFilter('direction') },
          { key: 'period', label: tt('filterPeriod'), value: filters.period, defaultValue: '', options: MOVEMENT_PERIOD_OPTIONS, onChange: setFilter('period') },
        ]}
      />
      {!!error && !isLoading && (
        <StockErrorAlert
          title={tt('movementsLoadError')}
          message={tt('loadErrorHint')}
          details={String(error)}
          onRetry={() => store.actions.setReload?.(true)}
          palette={palette}
        />
      )}
      {showEmpty && (
        <StockEmptyState
          icon="history"
          title={tt('movementsEmpty')}
          message={tt('movementsEmptyHint')}
          actionLabel={hasFilters ? tt('clearFilters') : null}
          onAction={clearFilters}
          palette={palette}
        />
      )}
      <StockGridArea hidden={hideGrid}>
        <StockColumnsProvider columns={columns}>
          <DefaultTable
            storeName={STORE}
            presentationColumns={columns}
            requestParams={requestParams}
            renderCard={renderCard}
            initialViewMode="table"
            paginationMode="pages"
            pageSize={20}
            add={false}
            showSearch={false}
            showColumnFiltersButton={false}
            showRowActions={false}
            showAdministrativeTools={false}
            showTotalItemsInFooter={false}
            summary={false}
            accentColor={palette.primary}
            visibleColumnsPreferenceKey="inventory-movements:v3"
          />
        </StockColumnsProvider>
      </StockGridArea>
    </SafeAreaView>
  );
}
