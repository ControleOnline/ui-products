import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useStore } from '@store';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import BalanceCard from '@controleonline/ui-products/src/react/components/stock/BalanceCard';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import useCompanyInventories from '@controleonline/ui-products/src/react/components/stock/useCompanyInventories';
import { EditStockModal, MovementModal } from '@controleonline/ui-products/src/react/components/stock/InventoryBalanceModals';
import {
  StockEmptyState,
  StockErrorAlert,
  StockPageHeader,
  StockSecondaryButton,
  formatCountLabel,
  StockGridArea,
  useLoadedOnce,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { StockColumnsProvider, stockColumn } from '@controleonline/ui-products/src/react/components/stock/StockTableCell';
import {
  buildBalanceParams,
  formatQuantity,
  isFulfillmentInventory,
  resolveInventoryType,
  resolveProductName,
} from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { tt, useStockTranslations } from '@controleonline/ui-products/src/react/components/stock/i18n';


/**
 * Balances of one location (ui-products#76): DefaultTable in autoMode over product_inventories?inventory=,
 * filters in one bar (server side) and real pagination. "Sem local" lists the products without a
 * default location from the products endpoint.
 */
export default function InventoryDetailPage({ route }) {
  const { inventory } = route.params;
  const isNoInventory = inventory?._isNoInventory === true;
  const storeName = isNoInventory ? 'products' : 'product_inventories';
  const navigation = useNavigation();
  const palette = useStockPalette();
  const translations = useStockTranslations();
  const store = useStore(storeName);
  const { isLoading, totalItems, error } = store.getters;
  const loadedOnce = useLoadedOnce(isLoading);
  const { companyId } = useCompanyInventories();
  const showExternal = isFulfillmentInventory(inventory);

  const [toggles, setToggles] = useState({ belowMinimum: false, openSales: false, autoManage: false });
  const [movRow, setMovRow] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const flip = key => () => setToggles(previous => ({ ...previous, [key]: !previous[key] }));
  const reload = useCallback(() => store.actions.setReload?.(true), [store.actions]);

  useLayoutEffect(() => {
    if (isNoInventory) return;
    navigation.setOptions({
      headerRight: () => (
        <View style={{ marginRight: 12 }}>
          <StockSecondaryButton
            icon="history"
            accessibilityLabel={tt('locationHistory')}
            onPress={() => navigation.navigate('InventoryMovements', { inventoryId: inventory.id, inventoryName: inventory.inventory })}
            palette={palette}
          />
        </View>
      ),
    });
  }, [inventory?.id, inventory?.inventory, isNoInventory, translations, navigation, palette]);

  const requestParams = useMemo(() => (isNoInventory
    ? { company: companyId, 'defaultOutInventory[exists]': false, 'defaultInInventory[exists]': false, active: 1, 'order[product]': 'ASC' }
    : buildBalanceParams({ inventoryId: inventory.id, ...toggles })), [companyId, inventory?.id, isNoInventory, toggles]);

  // Cells drawn from these presentation columns (see domain/stockColumns); "externalStock" is "external"
  // because DefaultTable turned the camelCase name into the header "External Stock".
  const columns = useMemo(() => {
    if (isNoInventory) {
      return [
        stockColumn('product', tt('colProduct'), row => resolveProductName(row), { palette }),
        stockColumn('sku', tt('colSku'), row => row?.sku, { palette }),
      ];
    }
    const number = (name, label, field) => stockColumn(name, label, row => formatQuantity(row?.[field]), { align: 'right', palette });
    return [
      stockColumn('product', tt('colProduct'), row => resolveProductName(row?.product), { palette }),
      number('available', tt('colAvailable'), 'available'),
      ...(showExternal ? [number('external', tt('colExternalStock'), 'externalStock')] : []),
      number('sales', tt('colSales'), 'sales'),
      number('purchases', tt('colPurchases'), 'purchases'),
      number('transit', tt('colTransit'), 'transit'),
      number('minimum', tt('colMinimum'), 'minimum'),
      number('maximum', tt('colMaximum'), 'maximum'),
    ];
  }, [isNoInventory, palette, showExternal, translations]); // eslint-disable-line react-hooks/exhaustive-deps

  const withInventory = useCallback(row => ({ ...row, _inventoryIRI: `/inventories/${inventory.id}` }), [inventory?.id]);

  const renderCard = useCallback(
    ({ item }) => <BalanceCard row={item} palette={palette} showExternal={showExternal} noInventory={isNoInventory} />,
    [isNoInventory, palette, showExternal],
  );

  const renderRowActions = useCallback(({ row }) => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <StockSecondaryButton icon="swap-vertical" label={tt('move')} onPress={() => setMovRow(withInventory(row))} palette={palette} />
      <StockSecondaryButton icon="pencil-outline" accessibilityLabel={tt('editBalance')} onPress={() => setEditRow(withInventory(row))} palette={palette} />
    </View>
  ), [palette, withInventory]);

  const typeLabel = isNoInventory ? null : resolveInventoryType(inventory.type).shortLabel;
  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: tt('unitProduct'), plural: tt('unitProducts') });
  const anyToggle = Object.values(toggles).some(Boolean);
  const showEmpty = loadedOnce && !error && !isLoading && Number(totalItems) === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      {/* The location *name* is in the title ("Saldos de estoque · Loja"), so the user knows which balances
          are on screen; the context line keeps the type and the count (Design/UX on ui-products#76). */}
      <StockPageHeader
        title={isNoInventory
          ? tt('linkProductsWithoutLocation')
          : tt('titleBalances', { name: inventory?.inventory || tt('locationFallback', { id: inventory?.id }) })}
        context={[typeLabel, count].filter(Boolean).join(' · ')}
        help={tt('balancesHelp')}
        palette={palette}
      />
      {!isNoInventory && (
        <StockFilterBar
          palette={palette}
          toggles={[
            { key: 'belowMinimum', label: tt('belowMinimum'), active: toggles.belowMinimum, onToggle: flip('belowMinimum') },
            { key: 'openSales', label: tt('openSales'), active: toggles.openSales, onToggle: flip('openSales') },
            { key: 'autoManage', label: tt('autoManage'), active: toggles.autoManage, onToggle: flip('autoManage') },
          ]}
        />
      )}
      {!!error && !isLoading && (
        <StockErrorAlert
          title={tt('balancesLoadError')}
          message={tt('loadErrorHint')}
          details={String(error)}
          onRetry={reload}
          palette={palette}
        />
      )}
      {showEmpty && (
        <StockEmptyState
          icon={isNoInventory ? 'check-circle-outline' : 'archive-outline'}
          title={tt(isNoInventory ? 'noInventoryEmpty' : anyToggle ? 'balancesEmptyFiltered' : 'balancesEmpty')}
          message={tt(isNoInventory ? 'noInventoryEmptyHint' : anyToggle ? 'balancesEmptyFilteredHint' : 'balancesEmptyHint')}
          actionLabel={anyToggle ? tt('clearFilters') : null}
          onAction={() => setToggles({ belowMinimum: false, openSales: false, autoManage: false })}
          palette={palette}
        />
      )}
      <StockGridArea hidden={showEmpty || (!!error && !isLoading)}>
        {(!isNoInventory || companyId) && (
          <StockColumnsProvider columns={columns}>
            <DefaultTable
              storeName={storeName}
              presentationColumns={columns}
              requestParams={requestParams}
              renderCard={renderCard}
              rowActionsComponent={isNoInventory ? null : renderRowActions}
              showRowActions={!isNoInventory}
              pinRowActions={false}
              rowActionsWidth={190}
              initialViewMode="table"
              paginationMode="pages"
              pageSize={20}
              add={false}
              showSearch={false}
              showColumnFiltersButton={false}
              showAdministrativeTools={false}
              showTotalItemsInFooter={false}
              summary={false}
              accentColor={palette.primary}
              visibleColumnsPreferenceKey={isNoInventory ? 'inventory-balances:no-inventory:v2' : `inventory-balances:${showExternal ? 'full' : 'own'}:v2`}
            />
          </StockColumnsProvider>
        )}
      </StockGridArea>
      <MovementModal
        visible={!!movRow}
        row={movRow}
        productInvStore={store}
        currentInventory={inventory}
        onOpenPurchase={params => navigation.navigate('PurchaseFormPage', params)}
        onOpenTransfer={params => navigation.navigate('PurchaseFormPage', params)}
        onClose={() => setMovRow(null)}
        onMoved={() => { setMovRow(null); reload(); }}
      />
      <EditStockModal
        visible={!!editRow}
        row={editRow}
        productInvStore={store}
        onClose={() => setEditRow(null)}
        onSaved={() => { setEditRow(null); reload(); }}
      />
    </SafeAreaView>
  );
}
