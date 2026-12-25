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
import usePurchaseSuggestions from '@controleonline/ui-products/src/react/components/stock/usePurchaseSuggestions';
import {
  StockEmptyState,
  StockErrorAlert,
  StockPageHeader,
  StockPrimaryButton,
  StockSecondaryButton,
  StockToast,
  formatCountLabel,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import uiStyles from '@controleonline/ui-products/src/react/components/stock/stockUi.styles';
import { buildPurchaseItems, toIsoDate } from '@controleonline/ui-products/src/react/domain/autoManage';
import {
  flattenSuggestionGroups,
  formatMoney,
  formatQuantity,
  resolveSuggestionActionLabel,
  summarizeSelection,
} from '@controleonline/ui-products/src/react/domain/inventoryStock';

const STORE = 'purchase_suggestions';
const PERIOD_OPTIONS = [
  { value: 'week', label: 'Última semana' },
  { value: 'month', label: 'Último mês' },
  { value: 'custom', label: 'Personalizado' },
];
const HELP = 'Produtos para comprar pelas vendas do período, ordenados pelo lucro e agrupados por fornecedor. A quantidade '
  + 'cobre o máximo do estoque próprio e o próximo envio ao Full, menos o saldo e as compras em aberto. '
  + 'O pedido gerado fica como rascunho, um por fornecedor.';
const readOnly = { sortable: false, filter: false, editable: false };

/** Purchase suggestions (ui-products#76): DefaultTable over the suggestion rows, grouped by supplier. */
export default function PurchaseSuggestionsPage() {
  const navigation = useNavigation();
  const palette = useStockPalette();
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
            onSuccess={() => setToast('Impressão solicitada.')}
            onError={request => setToast(request?.error || 'Não foi possível imprimir.')}
          />
        </View>
      ),
    });
  }, [navigation, palette.textSecondary]);

  const allRows = useMemo(() => flattenSuggestionGroups(groups), [groups]);
  const rows = useMemo(() => (supplier ? allRows.filter(row => row.supplierKey === supplier) : allRows), [allRows, supplier]);
  const selection = useMemo(() => summarizeSelection(allRows, selected), [allRows, selected]);
  const supplierOptions = useMemo(
    () => [{ value: '', label: 'Todos os fornecedores' }, ...groups.map(group => ({ value: group.key, label: group.supplierName }))],
    [groups],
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
      setToast(created
        ? `${created} pedido(s) de compra em rascunho${missing ? `; ${missing} produto(s) sem fornecedor` : ''}.`
        : `Nada a comprar agora${missing ? `; ${missing} produto(s) sem fornecedor` : ''}.`);
      reload();
    } catch (exception) {
      setToast(exception?.message || 'Não foi possível gerar o pedido de compra.');
    } finally {
      setGenerating(false);
    }
  };

  const buySelected = () => {
    const items = buildPurchaseItems(selection.rows);
    if (items.length) navigation.navigate('PurchaseFormPage', { items });
  };

  const columns = useMemo(() => [
    { name: 'supplierLabel', label: 'Fornecedor', align: 'left', ...readOnly },
    { name: 'productName', label: 'Produto', align: 'left', ...readOnly },
    { name: 'stock', label: 'Estoque', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'minimum', label: 'Mínimo', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'sold', label: 'Vendidos', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'totalProfit', label: 'Lucro', align: 'right', ...readOnly, format: value => formatMoney(value) },
    { name: 'needed', label: 'Comprar', align: 'right', ...readOnly, format: value => (value > 0 ? `+${formatQuantity(value)}` : 'Em dia') },
  ], []);

  const renderCard = useCallback(
    ({ item }) => <SuggestionCard row={item} selected={selected.has(item.productId)} palette={palette} />,
    [palette, selected],
  );
  const renderRowActions = useCallback(({ row }) => (row.needed > 0 ? (
    <StockSecondaryButton
      icon={selected.has(row.productId) ? 'checkbox-marked' : 'checkbox-blank-outline'}
      label={selected.has(row.productId) ? 'Desmarcar' : 'Marcar'}
      onPress={() => toggleRow(row)}
      palette={palette}
    />
  ) : null), [palette, selected, toggleRow]);

  const count = formatCountLabel({ loading: loading || !loaded, error, total: rows.length, singular: 'produto', plural: 'produtos' });
  const context = [count, meta?.from ? `vendas de ${meta.from} a ${meta.to}` : null].filter(Boolean).join(' · ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader context={context} help={HELP} palette={palette} />
      <StockFilterBar
        palette={palette}
        selects={[
          { key: 'period', label: 'Período', value: query.period, defaultValue: 'month', clearable: false, options: PERIOD_OPTIONS, onChange: value => changeQuery({ period: value }) },
          { key: 'supplier', label: 'Fornecedor', value: supplier, defaultValue: '', options: supplierOptions, onChange: setSupplier },
        ]}
        toggles={[
          { key: 'onlyNeeded', label: 'Só o que precisa comprar', active: query.onlyNeeded, onToggle: () => changeQuery({ onlyNeeded: !query.onlyNeeded }) },
        ]}
      />
      {query.period === 'custom' && (
        <View style={[uiStyles.filterBar, uiStyles.filterRow, { backgroundColor: palette.surface, alignItems: 'center' }]}>
          <Text style={[uiStyles.selectLabel, { color: palette.textSecondary }]}>De</Text>
          <TextInput style={[uiStyles.selectButton, { borderColor: palette.border, color: palette.text, minWidth: 120 }]} value={query.from}
            onChangeText={from => setQuery(q => ({ ...q, from }))} placeholder="AAAA-MM-DD" maxLength={10} accessibilityLabel="Data inicial" />
          <Text style={[uiStyles.selectLabel, { color: palette.textSecondary }]}>até</Text>
          <TextInput style={[uiStyles.selectButton, { borderColor: palette.border, color: palette.text, minWidth: 120 }]} value={query.to}
            onChangeText={to => setQuery(q => ({ ...q, to }))} placeholder="AAAA-MM-DD" maxLength={10} accessibilityLabel="Data final" />
          <StockSecondaryButton label="Aplicar" onPress={() => reload()} palette={palette} />
        </View>
      )}
      {!!error && !loading && (
        <StockErrorAlert title="Não foi possível mostrar as sugestões" message={error.message} details={error.details} onRetry={() => reload()} palette={palette} />
      )}
      {loaded && !error && !loading && rows.length === 0 && (
        <StockEmptyState
          icon="check-circle-outline"
          title={query.onlyNeeded ? 'Nada para comprar agora' : 'Nenhuma venda no período'}
          message={query.onlyNeeded ? 'Nenhum produto ficou abaixo do necessário. Desligue "Só o que precisa comprar" para ver todos os vendidos.' : 'Escolha um período maior.'}
          actionLabel={query.onlyNeeded ? 'Ver todos os vendidos' : 'Último mês'}
          onAction={() => changeQuery(query.onlyNeeded ? { onlyNeeded: false } : { period: 'month' })}
          palette={palette}
        />
      )}
      <View style={{ flex: 1 }}>
        {!error && (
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
            showTotalItemsInFooter
            summary={false}
            accentColor={palette.primary}
            visibleColumnsPreferenceKey="purchase-suggestions:v2"
          />
        )}
      </View>
      <View style={[uiStyles.selectionFooter, { borderTopColor: palette.border, backgroundColor: palette.surface }]}>
        <View style={uiStyles.selectionFooterRow}>
          <Text style={[uiStyles.selectionSummary, { color: palette.text }]}>
            {selection.count} {selection.count === 1 ? 'produto marcado' : 'produtos marcados'} · {formatQuantity(selection.units)} un · {formatMoney(selection.cost)}
          </Text>
          <StockSecondaryButton icon="cart-outline" label="Comprar marcados" onPress={buySelected} palette={palette} />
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
