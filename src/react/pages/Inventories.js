import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@store';
import AnimatedModal from '@controleonline/ui-common/src/react/components/AnimatedModal';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import InventoryForm from '@controleonline/ui-products/src/react/components/InventoryForm';
import InventoryCard, {
  InventoryDefaultMarks,
  InventoryTypeBadge,
  formatProductTotal,
} from '@controleonline/ui-products/src/react/components/stock/InventoryCard';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import useInventoryTotals from '@controleonline/ui-products/src/react/components/stock/useInventoryTotals';
import useInventoryDefaultMarks from '@controleonline/ui-products/src/react/components/stock/useInventoryDefaultMarks';
import {
  StockEmptyState,
  StockErrorAlert,
  StockPageHeader,
  StockPrimaryButton,
  StockSecondaryButton,
  StockToast,
  formatCountLabel,
  useLoadedOnce,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { INVENTORY_TYPE_FILTER_OPTIONS, resolveInventoryDefaultMarks } from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { styles, inlineStyle_223_8 } from './Inventories.styles';

/* Sentinel para produtos sem local de estoque */
export const NO_INVENTORY_SENTINEL = {
  id: '__no_inventory__',
  '@id': '__no_inventory__',
  inventory: 'Sem Local',
  type: null,
  _isNoInventory: true,
};

const STORE = 'inventories';
const COMPACT_BREAKPOINT = 768;
const HELP = 'Locais onde o estoque fica guardado. O tipo define o uso: Vendas e Interno contam como estoque próprio, '
  + 'Consignação e Avariado ficam separados, e Full (marketplace) é o depósito do Mercado Livre, só informativo. '
  + '"Padrão de entrada" e "Padrão de saída" não são tipos: marcam o local que algum produto usa como padrão.';
const readOnly = { sortable: false, filter: false, editable: false };

// Table cells only receive {row, column}; palette and default marks come through this context so the
// cells re-render when the marks finish loading without rebuilding the column list (ui-products#79).
const LocationCellsContext = createContext({ palette: null, marks: {} });

const TypeCell = ({ row }) => {
  const { palette } = useContext(LocationCellsContext);
  return palette ? <InventoryTypeBadge type={row?.type} palette={palette} /> : null;
};

const DefaultMarksCell = ({ row }) => {
  const { palette, marks } = useContext(LocationCellsContext);
  if (!palette) return null;
  const counts = marks[String(row?.id)];
  return resolveInventoryDefaultMarks(counts).length > 0
    ? <InventoryDefaultMarks counts={counts} palette={palette} />
    : <Text style={{ color: palette.textSecondary }}>—</Text>;
};

const historyTitle = (key, fallback) =>
  String(global.t?.t('orders', 'label', key) || '').replace(/^Tab\s+/i, '').trim() || fallback;

/** Locations (ui-products#76): DefaultTable over inventories, real type badge and product totals. */
export default function InventoriesPage() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const compact = width <= COMPACT_BREAKPOINT;
  const palette = useStockPalette();
  const store = useStore(STORE);
  const { isLoading, totalItems, error, items } = store.getters;
  const loadedOnce = useLoadedOnce(isLoading);
  const { currentCompany } = useStore('people').getters;

  const [modalVisible, setModalVisible] = useState(false);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState('');
  const hideToast = useCallback(() => setToast(''), []);
  const [totalsVersion, setTotalsVersion] = useState(0);
  const formRef = useRef(null);
  const totals = useInventoryTotals(items, totalsVersion);
  const defaultMarks = useInventoryDefaultMarks(items, currentCompany?.id, totalsVersion);
  const [typeFilter, setTypeFilter] = useState('');

  const openCreate = () => { setSelected(null); setModalVisible(true); };
  const openEdit = useCallback(inv => { setSelected(inv); setModalVisible(true); }, []);
  const closeModal = () => { setModalVisible(false); setSelected(null); };
  const handleSaved = () => {
    closeModal();
    setToast('Local salvo.');
    setTotalsVersion(v => v + 1);
    store.actions.setReload?.(true);
  };
  const openDetail = useCallback(inv => navigation.navigate('InventoryDetail', { inventory: inv }), [navigation]);

  const requestParams = useMemo(
    () => ({ people: currentCompany?.id, 'order[inventory]': 'ASC', ...(typeFilter ? { type: typeFilter } : {}) }),
    [currentCompany?.id, typeFilter],
  );

  // Columns read totals through a ref so the list of columns stays stable.
  const totalsRef = useRef(totals);
  totalsRef.current = totals;
  const columns = useMemo(() => [
    { name: 'inventory', label: 'Local', align: 'left', ...readOnly },
    { name: 'type', label: 'Tipo', align: 'left', ...readOnly, cellComponent: TypeCell },
    { name: 'products', label: 'Produtos', align: 'right', ...readOnly, format: (_v, _c, row) => formatProductTotal(totalsRef.current[String(row?.id)]) },
    { name: 'defaultMarks', label: 'Padrão', align: 'left', ...readOnly, cellComponent: DefaultMarksCell },
  ], []);
  const cellsContext = useMemo(() => ({ palette, marks: defaultMarks }), [palette, defaultMarks]);

  const renderCard = useCallback(({ item }) => (
    <InventoryCard
      inventory={item}
      total={totals[String(item?.id)]}
      defaultCounts={defaultMarks[String(item?.id)]}
      palette={palette}
      onOpen={() => openDetail(item)}
    />
  ), [defaultMarks, openDetail, palette, totals]);

  const renderRowActions = useCallback(({ row }) => (
    <StockSecondaryButton icon="pencil-outline" label="Editar" onPress={() => openEdit(row)} palette={palette} />
  ), [openEdit, palette]);

  const lossTitle = historyTitle('tab_loss', 'Perdas');
  const transferTitle = historyTitle('tab_transfer', 'Transferências');
  const links = [
    { key: 'suggestions', icon: 'cart-arrow-down', label: 'Sugestões de compra', onPress: () => navigation.navigate('PurchaseSuggestionsPage') },
    { key: 'full', icon: 'truck-fast-outline', label: 'Sugestão do Full', onPress: () => navigation.navigate('FullSuggestionsPage') },
    { key: 'history', icon: 'history', label: 'Histórico de movimentações', onPress: () => navigation.navigate('InventoryMovements') },
    { key: 'loss', icon: 'alert-circle-outline', label: lossTitle, onPress: () => navigation.navigate('OrderHistoryPage', { orderTypeFilter: 'loss', historyTitle: lossTitle }) },
    { key: 'transfer', icon: 'swap-horizontal', label: transferTitle, onPress: () => navigation.navigate('OrderHistoryPage', { orderTypeFilter: 'transfer', historyTitle: transferTitle }) },
    { key: 'none', icon: 'archive-off-outline', label: 'Produtos sem local', onPress: () => openDetail(NO_INVENTORY_SENTINEL) },
  ];

  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: 'local', plural: 'locais' });
  const saveButton = (
    <TouchableOpacity
      key="save"
      style={[styles.modalSaveButton, { backgroundColor: palette.buttonBackground }, compact && { flex: 0, width: '100%' }]}
      onPress={() => formRef.current?.submit()}
      accessibilityRole="button"
    >
      <Text style={[styles.modalSaveButtonText, { color: palette.buttonText }]}>Salvar</Text>
    </TouchableOpacity>
  );
  const cancelButton = (
    <TouchableOpacity key="cancel" style={[styles.modalCancelButton, compact && { flex: 0, width: '100%' }]} onPress={closeModal} accessibilityRole="button">
      <Text style={styles.modalCancelButtonText}>Cancelar</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader
        context={count}
        help={HELP}
        palette={palette}
        actions={!compact ? <StockPrimaryButton icon="plus" label="Novo local" onPress={openCreate} palette={palette} /> : null}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, backgroundColor: palette.surface }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}
      >
        {links.map(link => <StockSecondaryButton key={link.key} icon={link.icon} label={link.label} onPress={link.onPress} palette={palette} />)}
      </ScrollView>
      <StockFilterBar
        palette={palette}
        selects={[
          { key: 'type', label: 'Tipo', value: typeFilter, defaultValue: '', options: INVENTORY_TYPE_FILTER_OPTIONS, onChange: setTypeFilter },
        ]}
      />
      {!!error && !isLoading && (
        <StockErrorAlert
          title="Não foi possível carregar os locais"
          message="Confira a conexão e tente de novo. Se continuar, envie os detalhes técnicos ao suporte."
          details={String(error)}
          onRetry={() => store.actions.setReload?.(true)}
          palette={palette}
        />
      )}
      {loadedOnce && !error && !isLoading && Number(totalItems) === 0 && !!typeFilter && (
        <StockEmptyState
          icon="filter-off-outline"
          title="Nenhum local deste tipo"
          message="Troque o tipo no filtro ou veja todos os locais."
          actionLabel="Ver todos os tipos"
          onAction={() => setTypeFilter('')}
          palette={palette}
        />
      )}
      {loadedOnce && !error && !isLoading && Number(totalItems) === 0 && !typeFilter && (
        <StockEmptyState
          icon="warehouse"
          title="Nenhum local de estoque"
          message="Crie o primeiro local para controlar os saldos."
          actionLabel="Novo local"
          onAction={openCreate}
          palette={palette}
        />
      )}
      <View style={{ flex: 1 }}>
        {!!currentCompany?.id && (
          <LocationCellsContext.Provider value={cellsContext}>
          <DefaultTable
            storeName={STORE}
            presentationColumns={columns}
            requestParams={requestParams}
            renderCard={renderCard}
            onRowPress={openDetail}
            rowActionsComponent={renderRowActions}
            pinRowActions={false}
            rowActionsWidth={120}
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
            visibleColumnsPreferenceKey="inventories:v3"
          />
          </LocationCellsContext.Provider>
        )}
      </View>
      {compact && (
        <View style={{ padding: 16, backgroundColor: palette.surface }}>
          <StockPrimaryButton icon="plus" label="Novo local" onPress={openCreate} palette={palette} />
        </View>
      )}
      <AnimatedModal visible={modalVisible} onRequestClose={closeModal} style={inlineStyle_223_8}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{selected ? 'Editar local' : 'Novo local'}</Text>
            <TouchableOpacity onPress={closeModal} style={styles.headerCloseButton} accessibilityRole="button" accessibilityLabel="Fechar">
              <MaterialCommunityIcons name="close" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalBody}>
              <InventoryForm ref={formRef} inventory={selected} onSaved={handleSaved} />
            </View>
          </ScrollView>
          {/* Phone: Salvar on top, full width; desktop: Cancelar on the left, Salvar on the right. */}
          <View style={[styles.modalFooter, compact && { flexDirection: 'column' }]}>
            {compact ? [saveButton, cancelButton] : [cancelButton, saveButton]}
          </View>
        </View>
      </AnimatedModal>
      <StockToast message={toast} palette={palette} onHide={hideToast} />
    </SafeAreaView>
  );
}
