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
  useLoadedOnce,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import {
  buildBalanceParams,
  formatQuantity,
  isFulfillmentInventory,
  resolveInventoryType,
  resolveProductName,
} from '@controleonline/ui-products/src/react/domain/inventoryStock';

const HELP = 'Saldo de cada produto neste local. Vendas = vendido e ainda não entregue; Pedidos = compras em aberto; '
  + 'Trânsito = transferências a caminho. No Full, "No Mercado Livre" é o saldo informado pelo marketplace. '
  + 'Valor que a API não informou aparece como "—".';

const readOnly = { sortable: false, filter: false, editable: false };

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
  const store = useStore(storeName);
  const { isLoading, totalItems, error } = store.getters;
  const loadedOnce = useLoadedOnce(isLoading);
  const { inventories, companyId } = useCompanyInventories();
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
            accessibilityLabel="Histórico de movimentações deste local"
            onPress={() => navigation.navigate('InventoryMovements', { inventoryId: inventory.id, inventoryName: inventory.inventory })}
            palette={palette}
          />
        </View>
      ),
    });
  }, [inventory?.id, inventory?.inventory, isNoInventory, navigation, palette]);

  const requestParams = useMemo(() => (isNoInventory
    ? { company: companyId, 'defaultOutInventory[exists]': false, 'defaultInInventory[exists]': false, active: 1, 'order[product]': 'ASC' }
    : buildBalanceParams({ inventoryId: inventory.id, ...toggles })), [companyId, inventory?.id, isNoInventory, toggles]);

  const columns = useMemo(() => {
    if (isNoInventory) {
      return [
        { name: 'product', label: 'Produto', align: 'left', ...readOnly, format: (_v, _c, row) => resolveProductName(row) },
        { name: 'sku', label: 'SKU', align: 'left', ...readOnly, format: value => value || '—' },
      ];
    }
    const number = (name, label) => ({ name, label, align: 'right', ...readOnly, format: value => formatQuantity(value) });
    return [
      { name: 'product', label: 'Produto', align: 'left', ...readOnly, format: value => resolveProductName(value) },
      number('available', 'Disponível'),
      ...(showExternal ? [number('externalStock', 'No Mercado Livre')] : []),
      number('sales', 'Vendas'),
      number('purchases', 'Pedidos'),
      number('transit', 'Trânsito'),
      number('minimum', 'Mínimo'),
      number('maximum', 'Máximo'),
    ];
  }, [isNoInventory, showExternal]);

  const withInventory = useCallback(row => ({ ...row, _inventoryIRI: `/inventories/${inventory.id}` }), [inventory?.id]);

  const renderCard = useCallback(
    ({ item }) => <BalanceCard row={item} palette={palette} showExternal={showExternal} noInventory={isNoInventory} />,
    [isNoInventory, palette, showExternal],
  );

  const renderRowActions = useCallback(({ row }) => (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <StockSecondaryButton icon="swap-vertical" label="Movimentar" onPress={() => setMovRow(withInventory(row))} palette={palette} />
      <StockSecondaryButton icon="pencil-outline" accessibilityLabel="Editar saldo" onPress={() => setEditRow(withInventory(row))} palette={palette} />
    </View>
  ), [palette, withInventory]);

  const typeLabel = isNoInventory ? null : resolveInventoryType(inventory.type).shortLabel;
  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: 'produto', plural: 'produtos' });
  const anyToggle = Object.values(toggles).some(Boolean);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader
        context={[typeLabel, count].filter(Boolean).join(' · ')}
        help={HELP}
        palette={palette}
      />
      {!isNoInventory && (
        <StockFilterBar
          palette={palette}
          toggles={[
            { key: 'belowMinimum', label: 'Abaixo do mínimo', active: toggles.belowMinimum, onToggle: flip('belowMinimum') },
            { key: 'openSales', label: 'Com vendas em aberto', active: toggles.openSales, onToggle: flip('openSales') },
            { key: 'autoManage', label: 'Auto gestão', active: toggles.autoManage, onToggle: flip('autoManage') },
          ]}
        />
      )}
      {!!error && !isLoading && (
        <StockErrorAlert
          title="Não foi possível carregar os saldos"
          message="Confira a conexão e tente de novo. Se continuar, envie os detalhes técnicos ao suporte."
          details={String(error)}
          onRetry={reload}
          palette={palette}
        />
      )}
      {loadedOnce && !error && !isLoading && Number(totalItems) === 0 && (
        <StockEmptyState
          icon={isNoInventory ? 'check-circle-outline' : 'archive-outline'}
          title={isNoInventory ? 'Todos os produtos têm local' : anyToggle ? 'Nenhum produto com estes filtros' : 'Nenhum produto neste local'}
          message={isNoInventory
            ? 'Todos os produtos ativos já estão vinculados a um local de estoque.'
            : anyToggle ? 'Desligue os filtros para ver todos os saldos.' : 'Os saldos aparecem quando um produto entra neste local por compra ou transferência.'}
          actionLabel={anyToggle ? 'Limpar filtros' : null}
          onAction={() => setToggles({ belowMinimum: false, openSales: false, autoManage: false })}
          palette={palette}
        />
      )}
      <View style={{ flex: 1 }}>
        {(!isNoInventory || companyId) && (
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
            showTotalItemsInFooter
            summary={false}
            accentColor={palette.primary}
            visibleColumnsPreferenceKey={isNoInventory ? 'inventory-balances:no-inventory' : `inventory-balances:${showExternal ? 'full' : 'own'}`}
          />
        )}
      </View>
      <MovementModal
        visible={!!movRow}
        row={movRow}
        inventories={inventories.filter(inv => inv.id !== inventory.id)}
        brandColors={palette}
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
        brandColors={palette}
        productInvStore={store}
        onClose={() => setEditRow(null)}
        onSaved={() => { setEditRow(null); reload(); }}
      />
    </SafeAreaView>
  );
}
