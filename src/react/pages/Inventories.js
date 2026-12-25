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
  StockGridArea,
  useLoadedOnce,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { StockColumnsProvider, stockColumn } from '@controleonline/ui-products/src/react/components/stock/StockTableCell';
import { INVENTORY_TYPE_FILTER_OPTIONS, resolveInventoryDefaultMarks } from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { tt, useStockTranslations } from '@controleonline/ui-products/src/react/components/stock/i18n';
import { styles, inlineStyle_223_8 } from './Inventories.styles';

/* Sentinel para produtos sem local de estoque */
export const NO_INVENTORY_SENTINEL = {
  id: '__no_inventory__',
  '@id': '__no_inventory__',
  // Display name only; the balances screen reads `_isNoInventory`, never this text.
  get inventory() { return tt('noLocation'); },
  type: null,
  _isNoInventory: true,
};

const STORE = 'inventories';
// The translate column holds 255 characters, so the help text comes in parts.
const HELP_KEYS = ['locationsHelp', 'locationsHelpMore'];
const COMPACT_BREAKPOINT = 768;
const readOnly = { sortable: false, filter: false, editable: false };

// Table cells only receive {row, column}; palette and default marks come through this context so the
// cells re-render when the marks finish loading without rebuilding the column list (ui-products#79).
const LocationCellsContext = createContext({ palette: null, marks: {} });

const TypeCell = ({ row }) => {
  const { palette } = useContext(LocationCellsContext);
  return palette ? <InventoryTypeBadge type={row?.type} palette={palette} /> : null;
};

// The location name carries the same accessible name as the phone card ("Abrir saldos de …"); the press
// bubbles to the row, whose onRowPress opens the balances.
const LocationNameCell = ({ row }) => {
  const { palette } = useContext(LocationCellsContext);
  return (
    <Text
      numberOfLines={1}
      accessibilityRole="button"
      accessibilityLabel={tt('openBalancesOf', { name: row?.inventory })}
      style={{ width: '100%', minWidth: 0, fontSize: 13, fontWeight: '600', color: palette?.text }}
    >
      {row?.inventory || '—'}
    </Text>
  );
};

const DefaultMarksCell = ({ row }) => {
  const { palette, marks } = useContext(LocationCellsContext);
  if (!palette) return null;
  const counts = marks[String(row?.id)];
  return resolveInventoryDefaultMarks(counts).length > 0
    ? <InventoryDefaultMarks counts={counts} palette={palette} />
    : <Text style={{ color: palette.textSecondary }}>—</Text>;
};


/** Locations (ui-products#76): DefaultTable over inventories, real type badge and product totals. */
export default function InventoriesPage() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const compact = width <= COMPACT_BREAKPOINT;
  const palette = useStockPalette();
  const translations = useStockTranslations();
  const store = useStore(STORE);
  const { isLoading, totalItems, error, items } = store.getters;
  const loadedOnce = useLoadedOnce(isLoading);
  const { currentCompany } = useStore('people').getters;

  const [modalVisible, setModalVisible] = useState(false);
  const [selected, setSelected] = useState(null);
  // Mirrors InventoryForm's in-flight save: the footer Salvar turns into a disabled "Salvando…" (ui-products#78 prototype).
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const hideToast = useCallback(() => setToast(''), []);
  const [totalsVersion, setTotalsVersion] = useState(0);
  const formRef = useRef(null);
  const totals = useInventoryTotals(items, totalsVersion);
  const defaultMarks = useInventoryDefaultMarks(items, currentCompany?.id, totalsVersion);
  const [typeFilter, setTypeFilter] = useState('');

  const openCreate = () => { setSelected(null); setModalVisible(true); };
  const openEdit = useCallback(inv => { setSelected(inv); setModalVisible(true); }, []);
  const closeModal = () => { setModalVisible(false); setSelected(null); setSaving(false); };
  const handleSaved = () => {
    closeModal();
    setToast(tt('locationSaved'));
    setTotalsVersion(v => v + 1);
    store.actions.setReload?.(true);
  };
  const openDetail = useCallback(inv => navigation.navigate('InventoryDetail', { inventory: inv }), [navigation]);

  const requestParams = useMemo(
    () => ({ people: currentCompany?.id, 'order[inventory]': 'ASC', ...(typeFilter ? { type: typeFilter } : {}) }),
    [currentCompany?.id, typeFilter],
  );

  // Depends on `totals`, so the product count of each row appears when the totals finish loading. Names are
  // single lowercase words (see domain/stockColumns): "defaultMarks" showed as "Default Marks".
  const columns = useMemo(() => [
    { name: 'inventory', label: tt('colLocation'), align: 'left', ...readOnly, cellComponent: LocationNameCell },
    { name: 'type', label: tt('colType'), align: 'left', ...readOnly, cellComponent: TypeCell },
    // Left like its header: DefaultTable does not align headers, so a right-aligned "0 produtos" sat under
    // the next column (Design/UX on ui-products#76).
    stockColumn('products', tt('colProducts'), row => formatProductTotal(totals[String(row?.id)]), { palette }),
    { name: 'marks', label: tt('colDefault'), align: 'left', ...readOnly, cellComponent: DefaultMarksCell },
  ], [palette, totals, translations]); // eslint-disable-line react-hooks/exhaustive-deps
  // Translations in the deps: the name cell's accessible label is translated on render.
  const cellsContext = useMemo(() => ({ palette, marks: defaultMarks }), [palette, defaultMarks, translations]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderCard = useCallback(({ item }) => (
    <InventoryCard
      inventory={item}
      total={totals[String(item?.id)]}
      defaultCounts={defaultMarks[String(item?.id)]}
      palette={palette}
      onOpen={() => openDetail(item)}
    />
  ), [defaultMarks, openDetail, palette, totals, translations]); // eslint-disable-line react-hooks/exhaustive-deps
  // Translations in the deps: a late text (the default marks, ui-products#79) re-renders the phone cards.

  const renderRowActions = useCallback(({ row }) => (
    <StockSecondaryButton icon="pencil-outline" label={tt('edit')} onPress={() => openEdit(row)} palette={palette} />
  ), [openEdit, palette]);

  // Own stock texts: the orders `tab_loss`/`tab_transfer` labels showed internal codes ("Aba perda - 1164").
  const lossTitle = tt('losses');
  const transferTitle = tt('transfers');
  const links = [
    { key: 'suggestions', icon: 'cart-arrow-down', label: tt('linkPurchaseSuggestions'), onPress: () => navigation.navigate('PurchaseSuggestionsPage') },
    { key: 'full', icon: 'truck-fast-outline', label: tt('linkFullSuggestion'), onPress: () => navigation.navigate('FullSuggestionsPage') },
    { key: 'history', icon: 'history', label: tt('linkMovementHistory'), onPress: () => navigation.navigate('InventoryMovements') },
    { key: 'loss', icon: 'alert-circle-outline', label: lossTitle, onPress: () => navigation.navigate('OrderHistoryPage', { orderTypeFilter: 'loss', historyTitle: lossTitle }) },
    { key: 'transfer', icon: 'swap-horizontal', label: transferTitle, onPress: () => navigation.navigate('OrderHistoryPage', { orderTypeFilter: 'transfer', historyTitle: transferTitle }) },
    { key: 'none', icon: 'archive-off-outline', label: tt('linkProductsWithoutLocation'), onPress: () => openDetail(NO_INVENTORY_SENTINEL) },
  ];

  const showEmpty = loadedOnce && !error && !isLoading && Number(totalItems) === 0;
  const count = formatCountLabel({ loading: isLoading || !loadedOnce, error, total: totalItems, singular: tt('unitLocation'), plural: tt('unitLocations') });
  const saveButton = (
    <TouchableOpacity
      key="save"
      style={[styles.modalSaveButton, { backgroundColor: palette.buttonBackground }, compact && styles.modalFooterButtonCompact, saving && { opacity: 0.6 }]}
      onPress={() => formRef.current?.submit()}
      disabled={saving}
      accessibilityRole="button"
      accessibilityState={{ disabled: saving, busy: saving }}
    >
      <Text style={[styles.modalSaveButtonText, { color: palette.buttonText }]} accessibilityLiveRegion="polite">
        {tt(saving ? 'saving' : 'save')}
      </Text>
    </TouchableOpacity>
  );
  const cancelButton = (
    <TouchableOpacity key="cancel" style={[styles.modalCancelButton, { borderColor: palette.border }, compact && styles.modalFooterButtonCompact]} onPress={closeModal} accessibilityRole="button">
      <Text style={[styles.modalCancelButtonText, { color: palette.textSecondary }]}>{tt('cancel')}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader
        title={tt('titleLocations')}
        context={count}
        help={HELP_KEYS.map(key => tt(key)).join(' ')}
        palette={palette}
        actions={!compact ? <StockPrimaryButton icon="plus" label={tt('newLocation')} onPress={openCreate} palette={palette} /> : null}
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
          { key: 'type', label: tt('filterType'), value: typeFilter, defaultValue: '', options: INVENTORY_TYPE_FILTER_OPTIONS, onChange: setTypeFilter },
        ]}
      />
      {!!error && !isLoading && (
        <StockErrorAlert
          title={tt('locationsLoadError')}
          message={tt('loadErrorHint')}
          details={String(error)}
          onRetry={() => store.actions.setReload?.(true)}
          palette={palette}
        />
      )}
      {showEmpty && !!typeFilter && (
        <StockEmptyState
          icon="filter-off-outline"
          title={tt('locationsEmptyType')}
          message={tt('locationsEmptyTypeHint')}
          actionLabel={tt('showAllTypes')}
          onAction={() => setTypeFilter('')}
          palette={palette}
        />
      )}
      {showEmpty && !typeFilter && (
        <StockEmptyState
          icon="warehouse"
          title={tt('locationsEmpty')}
          message={tt('locationsEmptyHint')}
          actionLabel={tt('newLocation')}
          onAction={openCreate}
          palette={palette}
        />
      )}
      <StockGridArea hidden={showEmpty || (!!error && !isLoading)}>
        {!!currentCompany?.id && (
          <LocationCellsContext.Provider value={cellsContext}>
          <StockColumnsProvider columns={columns}>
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
            showTotalItemsInFooter={false}
            summary={false}
            accentColor={palette.primary}
            visibleColumnsPreferenceKey="inventories:v4"
          />
          </StockColumnsProvider>
          </LocationCellsContext.Provider>
        )}
      </StockGridArea>
      {compact && (
        <View style={{ padding: 16, backgroundColor: palette.surface }}>
          <StockPrimaryButton icon="plus" label={tt('newLocation')} onPress={openCreate} palette={palette} />
        </View>
      )}
      <AnimatedModal visible={modalVisible} onRequestClose={closeModal} style={inlineStyle_223_8}>
        <View style={[styles.modalContainer, { backgroundColor: palette.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: palette.border }]}>
            <Text style={[styles.modalTitle, { color: palette.text }]}>{tt(selected ? 'editLocation' : 'newLocation')}</Text>
            <TouchableOpacity onPress={closeModal} style={[styles.headerCloseButton, { backgroundColor: palette.background }]} accessibilityRole="button" accessibilityLabel={tt('close')}>
              <MaterialCommunityIcons name="close" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalBody}>
              <InventoryForm ref={formRef} inventory={selected} onSaved={handleSaved} onSavingChange={setSaving} />
            </View>
          </ScrollView>
          {/* Phone: Salvar on top, full width; desktop: Cancelar on the left, Salvar on the right. */}
          <View style={[styles.modalFooter, { borderTopColor: palette.border }, compact && { flexDirection: 'column' }]}>
            {compact ? [saveButton, cancelButton] : [cancelButton, saveButton]}
          </View>
        </View>
      </AnimatedModal>
      <StockToast message={toast} palette={palette} onHide={hideToast} />
    </SafeAreaView>
  );
}
