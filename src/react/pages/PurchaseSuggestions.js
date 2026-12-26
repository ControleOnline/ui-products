import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useStore } from '@store';
import { api } from '@controleonline/ui-common/src/api';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import PrintButton from '@controleonline/ui-orders/src/react/components/PrintButton';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import SuggestionCard from '@controleonline/ui-products/src/react/components/stock/SuggestionCard';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import { StockColumnsProvider, stockColumn } from '@controleonline/ui-products/src/react/components/stock/StockTableCell';
import usePurchaseSuggestions from '@controleonline/ui-products/src/react/components/stock/usePurchaseSuggestions';
import {
  StockEmptyState,
  StockErrorAlert,
  StockPageHeader,
  StockPrimaryButton,
  StockSecondaryButton,
  StockToast,
  formatCountLabel,
  StockGridArea,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import uiStyles from '@controleonline/ui-products/src/react/components/stock/stockUi.styles';
import { buildPurchaseItems, toIsoDate } from '@controleonline/ui-products/src/react/domain/autoManage';
import {
  flattenSuggestionGroups,
  formatDate,
  formatMoney,
  formatQuantity,
  resolveSuggestionActionLabel,
  summarizeSelection,
} from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { withStockText } from '@controleonline/ui-products/src/react/domain/stockText';
import { tt, useStockTranslations } from '@controleonline/ui-products/src/react/components/stock/i18n';

const STORE = 'purchase_suggestions';
// The translate column holds 255 characters, so the help text comes in parts.
const HELP_KEYS = ['suggestionsHelp', 'suggestionsHelpMore'];
const PERIOD_OPTIONS = [
  withStockText({ value: 'week' }, { label: 'periodLastWeek' }),
  withStockText({ value: 'month' }, { label: 'periodLastMonth' }),
  withStockText({ value: 'custom' }, { label: 'periodCustom' }),
];

/** Purchase suggestions (ui-products#76): DefaultTable over the suggestion rows, grouped by supplier. */
export default function PurchaseSuggestionsPage() {
  const navigation = useNavigation();
  const palette = useStockPalette();
  const translations = useStockTranslations();
  const { currentCompany } = useStore('people').getters;
  const suggestions = usePurchaseSuggestions(currentCompany?.id);
  const { load, loading, loaded, error, groups, meta, drafts } = suggestions;

  const [query, setQuery] = useState(() => ({
    period: 'month',
    from: toIsoDate(new Date(Date.now() - 29 * 86400000)),
    to: toIsoDate(new Date()),
    onlyNeeded: true,
  }));
  const [supplier, setSupplier] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState('');
  const hideToast = useCallback(() => setToast(''), []);

  const reload = useCallback((next = query) => load(next), [load, query]);
  useFocusEffect(useCallback(() => { reload(); }, [currentCompany?.id])); // eslint-disable-line react-hooks/exhaustive-deps

  const changeQuery = patch => {
    const next = { ...query, ...patch };
    setQuery(next);
    if (next.period !== 'custom') reload(next);
  };

  useEffect(() => {
    setSelected(new Set(groups.flatMap(group => group.rows.filter(row => row.needed > 0).map(row => row.productId))));
  }, [groups]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ marginRight: 12 }}>
          <PrintButton
            job={{ type: 'purchasing-suggestion' }}
            store="products"
            compact
            iconColor={palette.textSecondary}
            printerSelection={{ enabled: true }}
            onSuccess={() => setToast(tt('printRequested'))}
            onError={request => setToast(request?.error || tt('printError'))}
          />
        </View>
      ),
    });
  }, [navigation, palette.textSecondary]);

  const allRows = useMemo(() => flattenSuggestionGroups(groups), [groups]);
  const rows = useMemo(() => (supplier ? allRows.filter(row => row.supplierKey === supplier) : allRows), [allRows, supplier]);
  const selection = useMemo(() => summarizeSelection(allRows, selected), [allRows, selected]);
  const supplierOptions = useMemo(
    () => [{ value: '', label: tt('allSuppliers') }, ...groups.map(group => ({ value: group.key, label: group.supplierName }))],
    [groups, translations], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const toggleRow = useCallback(row => {
    if (!(row.needed > 0)) return;
    setSelected(previous => {
      const next = new Set(previous);
      if (next.has(row.productId)) next.delete(row.productId); else next.add(row.productId);
      return next;
    });
  }, []);

  const generateDrafts = async () => {
    if (!currentCompany?.id || generating) return;
    setGenerating(true);
    try {
      const result = await api.fetch('/products/auto-manage/purchase-orders', {
        method: 'POST',
        params: { company: currentCompany.id },
        body: { company: currentCompany.id },
      });
      const created = Array.isArray(result?.orders) ? result.orders.length : 0;
      const missing = Array.isArray(result?.without_supplier) ? result.without_supplier.length : 0;
      const withoutSupplier = missing ? tt('draftsWithoutSupplier', { count: missing }) : '';
      setToast(created
        ? tt('draftsCreated', { count: created, missing: withoutSupplier })
        : tt('draftsNothing', { missing: withoutSupplier }));
      reload();
    } catch (exception) {
      setToast(exception?.message || tt('draftsError'));
    } finally {
      setGenerating(false);
    }
  };

  const buySelected = () => {
    const items = buildPurchaseItems(selection.rows);
    if (items.length) navigation.navigate('PurchaseFormPage', { items });
  };

  // Single lowercase names (see domain/stockColumns): "supplierLabel"/"productName"/"totalProfit" showed
  // as "Supplier Label"/"Product Name"/"Total Profit" in the header.
  const columns = useMemo(() => {
    const right = { align: 'right', palette };
    return [
      stockColumn('supplier', tt('colSupplier'), row => row?.supplierLabel, { palette }),
      stockColumn('product', tt('colProduct'), row => row?.productName, { palette }),
      stockColumn('stock', tt('colStock'), row => formatQuantity(row?.stock), right),
      stockColumn('minimum', tt('colMinimum'), row => formatQuantity(row?.minimum), right),
      stockColumn('sold', tt('colSold'), row => formatQuantity(row?.sold), right),
      stockColumn('profit', tt('colProfit'), row => formatMoney(row?.totalProfit), right),
      stockColumn('needed', tt('colBuy'), row => (row?.needed > 0 ? `+${formatQuantity(row.needed)}` : tt('upToDate')), right),
    ];
  }, [palette, translations]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderCard = useCallback(
    ({ item }) => <SuggestionCard row={item} selected={selected.has(item.productId)} palette={palette} />,
    [palette, selected],
  );
  const renderRowActions = useCallback(({ row }) => (row.needed > 0 ? (
    <StockSecondaryButton
      icon={selected.has(row.productId) ? 'checkbox-marked' : 'checkbox-blank-outline'}
      label={selected.has(row.productId) ? tt('unmark') : tt('mark')}
      onPress={() => toggleRow(row)}
      palette={palette}
    />
  ) : null), [palette, selected, toggleRow]);

  const showEmpty = loaded && !error && !loading && rows.length === 0;
  const count = formatCountLabel({ loading: loading || !loaded, error, total: rows.length, singular: tt('unitProduct'), plural: tt('unitProducts') });
  const context = [count, meta?.from ? tt('salesPeriod', { from: formatDate(meta.from), to: formatDate(meta.to) }) : null].filter(Boolean).join(' · ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader title={tt('linkPurchaseSuggestions')} context={context} help={HELP_KEYS.map(key => tt(key)).join(' ')} palette={palette} />
      <StockFilterBar
        palette={palette}
        selects={[
          { key: 'period', label: tt('filterPeriod'), value: query.period, defaultValue: 'month', clearable: false, options: PERIOD_OPTIONS, onChange: value => changeQuery({ period: value }) },
          { key: 'supplier', label: tt('filterSupplier'), value: supplier, defaultValue: '', options: supplierOptions, onChange: setSupplier },
        ]}
        toggles={[
          { key: 'onlyNeeded', label: tt('onlyNeeded'), active: query.onlyNeeded, onToggle: () => changeQuery({ onlyNeeded: !query.onlyNeeded }) },
        ]}
      />
      {query.period === 'custom' && (
        <View style={[uiStyles.filterBar, uiStyles.filterRow, { backgroundColor: palette.surface, alignItems: 'center' }]}>
          <Text style={[uiStyles.selectLabel, { color: palette.textSecondary }]}>{tt('dateFrom')}</Text>
          <TextInput style={[uiStyles.selectButton, { borderColor: palette.border, color: palette.text, minWidth: 120 }]} value={query.from}
            onChangeText={from => setQuery(q => ({ ...q, from }))} placeholder={tt('datePlaceholder')} placeholderTextColor={palette.textSecondary} maxLength={10} accessibilityLabel={tt('dateStart')} />
          <Text style={[uiStyles.selectLabel, { color: palette.textSecondary }]}>{tt('dateTo')}</Text>
          <TextInput style={[uiStyles.selectButton, { borderColor: palette.border, color: palette.text, minWidth: 120 }]} value={query.to}
            onChangeText={to => setQuery(q => ({ ...q, to }))} placeholder={tt('datePlaceholder')} placeholderTextColor={palette.textSecondary} maxLength={10} accessibilityLabel={tt('dateEnd')} />
          <StockSecondaryButton label={tt('apply')} onPress={() => reload()} palette={palette} />
        </View>
      )}
      {!!error && !loading && (
        <StockErrorAlert title={tt('suggestionsLoadError')} message={error.message} details={error.details} onRetry={() => reload()} palette={palette} />
      )}
      {showEmpty && (
        <StockEmptyState
          icon="check-circle-outline"
          title={tt(query.onlyNeeded ? 'suggestionsEmpty' : 'suggestionsNoSales')}
          message={tt(query.onlyNeeded ? 'suggestionsEmptyHint' : 'suggestionsNoSalesHint')}
          actionLabel={tt(query.onlyNeeded ? 'showAllSold' : 'periodLastMonth')}
          onAction={() => changeQuery(query.onlyNeeded ? { onlyNeeded: false } : { period: 'month' })}
          palette={palette}
        />
      )}
      <StockGridArea hidden={showEmpty}>
        {!error && (
          <StockColumnsProvider columns={columns}>
            <DefaultTable
              storeName={STORE}
              data={rows}
              isLoading={loading}
              onRefresh={() => reload()}
              presentationColumns={columns}
              renderCard={renderCard}
              onRowPress={toggleRow}
              rowActionsComponent={renderRowActions}
              pinRowActions={false}
              rowActionsWidth={150}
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
              visibleColumnsPreferenceKey="purchase-suggestions:v3"
            />
          </StockColumnsProvider>
        )}
      </StockGridArea>
      <View style={[uiStyles.selectionFooter, { borderTopColor: palette.border, backgroundColor: palette.surface }]}>
        <View style={uiStyles.selectionFooterRow}>
          <Text style={[uiStyles.selectionSummary, { color: palette.text }]}>
            {tt(selection.count === 1 ? 'selectionSummaryOne' : 'selectionSummaryMany', {
              count: selection.count, units: formatQuantity(selection.units), cost: formatMoney(selection.cost),
            })}
          </Text>
          <StockSecondaryButton icon="cart-outline" label={tt('buySelected')} onPress={buySelected} disabled={selection.count === 0} palette={palette} />
          <StockPrimaryButton
            icon="file-document-edit-outline"
            label={resolveSuggestionActionLabel(drafts)}
            onPress={generateDrafts}
            disabled={selection.count === 0}
            loading={generating}
            palette={palette}
          />
        </View>
      </View>
      <StockToast message={toast} palette={palette} onHide={hideToast} />
    </SafeAreaView>
  );
}
