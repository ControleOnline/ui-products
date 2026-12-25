import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@store';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import StateStore from '@controleonline/ui-common/src/react/components/StateStore';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import MovementCard from '@controleonline/ui-products/src/react/components/stock/MovementCard';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import useMovementOrders from '@controleonline/ui-products/src/react/components/stock/useMovementOrders';
import useCompanyInventories from '@controleonline/ui-products/src/react/components/stock/useCompanyInventories';
import { StockEmptyState, StockErrorAlert, StockPageHeader, formatCountLabel, useLoadedOnce } from '@controleonline/ui-products/src/react/components/stock/StockUi';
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
const DIRECTION_LABELS = { in: 'Entrada', out: 'Saída', both: 'Transferência', none: '' };
const HELP = 'Cada linha é um item de pedido que entrou ou saiu de um local de estoque. O tipo vem do pedido '
  + '(venda, compra, compra estimada, transferência ou perda). Com um local escolhido, + é entrada nele e − é saída dele.';

/**
 * Stock movement history (ui-products#76): DefaultTable in autoMode over GET /order_products with the
 * inventory filters of api-platform-orders#77 — one paginated request, totalItems from the API.
 */
export default function InventoryMovementsPage({ route }) {
  const palette = useStockPalette();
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
      directionLabel: DIRECTION_LABELS[direction],
      quantityText: formatQuantity(row?.quantity),
      signedQuantity: formatSignedQuantity(row?.quantity, direction),
    };
  }, [filters.inventoryId, names, orders]);

  // Columns read the latest lookups through a ref, so the column list itself stays stable.
  const describeRef = useRef(describe);
  describeRef.current = describe;
  const columns = useMemo(() => [
    { name: 'orderDate', label: 'Data', align: 'left', sortable: false, filter: false, editable: false, format: (_v, _c, row) => describeRef.current(row).date },
    { name: 'product', label: 'Produto', align: 'left', sortable: false, filter: false, editable: false, format: (_v, _c, row) => describeRef.current(row).productName },
    { name: 'movementType', label: 'Tipo', align: 'left', sortable: false, filter: false, editable: false, format: (_v, _c, row) => describeRef.current(row).type.label },
    { name: 'location', label: 'Local', align: 'left', sortable: false, filter: false, editable: false, format: (_v, _c, row) => describeRef.current(row).location },
    { name: 'quantity', label: 'Quantidade', align: 'right', sortable: false, filter: false, editable: false, format: (_v, _c, row) => describeRef.current(row).signedQuantity },
  ], []);

  const companyInventoryIds = useMemo(() => inventories.map(inv => inv.id).filter(Boolean), [inventories]);
  const requestParams = useMemo(
    () => buildMovementParams(filters, companyInventoryIds),
    [companyInventoryIds, filters],
  );

  const inventoryOptions = useMemo(
    () => [{ value: '', label: 'Todos os locais' }, ...inventories.map(inv => ({ value: String(inv.id), label: inv.inventory }))],
    [inventories],
  );

  const renderCard = useCallback(
    ({ item }) => <MovementCard movement={describe(item)} palette={palette} />,
    [describe, palette],
  );

  const locationName = filters.inventoryId ? names[filters.inventoryId] || route?.params?.inventoryName : null;
  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: 'movimentação', plural: 'movimentações' });

  if (!companyId || !loaded) return <StateStore mode="display" loading="Carregando…" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader
        context={[locationName, count].filter(Boolean).join(' · ')}
        help={HELP}
        palette={palette}
      />
      <StockFilterBar
        palette={palette}
        selects={[
          { key: 'inventoryId', label: 'Local', value: filters.inventoryId, defaultValue: '', options: inventoryOptions, onChange: setFilter('inventoryId') },
          { key: 'orderType', label: 'Tipo', value: filters.orderType, defaultValue: '', options: MOVEMENT_TYPE_FILTER_OPTIONS, onChange: setFilter('orderType') },
          { key: 'direction', label: 'Entrada/saída', value: filters.direction, defaultValue: '', options: MOVEMENT_DIRECTION_OPTIONS, onChange: setFilter('direction') },
          { key: 'period', label: 'Período', value: filters.period, defaultValue: '', options: MOVEMENT_PERIOD_OPTIONS, onChange: setFilter('period') },
        ]}
      />
      {!!error && !isLoading && (
        <StockErrorAlert
          title="Não foi possível carregar o histórico"
          message="Confira a conexão e tente de novo. Se continuar, envie os detalhes técnicos ao suporte."
          details={String(error)}
          onRetry={() => store.actions.setReload?.(true)}
          palette={palette}
        />
      )}
      {loadedOnce && !error && !isLoading && Number(totalItems) === 0 && (
        <StockEmptyState
          icon="history"
          title="Nenhuma movimentação com estes filtros"
          message="Compras, vendas, transferências e perdas com local de estoque aparecem aqui. Limpe os filtros para ver todo o histórico."
          actionLabel={hasFilters ? 'Limpar filtros' : null}
          onAction={clearFilters}
          palette={palette}
        />
      )}
      <View style={{ flex: 1 }}>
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
          showTotalItemsInFooter
          summary={false}
          accentColor={palette.primary}
          visibleColumnsPreferenceKey="inventory-movements:v2"
        />
      </View>
    </SafeAreaView>
  );
}
