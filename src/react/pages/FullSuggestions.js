import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useStore } from '@store';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import FullSuggestionCard, { MissingNotice } from '@controleonline/ui-products/src/react/components/stock/FullSuggestionCard';
import FullSuggestionSummary from '@controleonline/ui-products/src/react/components/stock/FullSuggestionSummary';
import FullShipmentSheet from '@controleonline/ui-products/src/react/components/stock/FullShipmentSheet';
import useFullSuggestion from '@controleonline/ui-products/src/react/components/stock/useFullSuggestion';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import { copyShipment, printShipment } from '@controleonline/ui-products/src/react/components/stock/fullShipmentExport';
import {
  StockEmptyState,
  StockErrorAlert,
  StockPageHeader,
  StockPrimaryButton,
  StockSecondaryButton,
  StockToast,
  formatCountLabel,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { formatQuantity } from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { FULL_SORT_OPTIONS, filterFullSuggestionRows } from '@controleonline/ui-products/src/react/domain/fullSuggestion';

const STORE = 'full_suggestions';
const HELP = 'O que levar do estoque da loja para o Full. ML sugere: reposição que o Mercado Livre pede (atualizada às 05:30). '
  + 'Permitido: parte da sugestão que a regra comercial libera (limite % e teto por produto). '
  + 'A enviar: o permitido, sem passar do que existe na loja. Falta na loja: a diferença entra na Sugestão de compra. '
  + 'No Full: saldo do ERP e, abaixo, o saldo informado pelo Mercado Livre.';
const readOnly = { sortable: false, filter: false, editable: false };

/** Sugestão do Full (ui-products#77): what to send from the own stock to the Full, in DefaultTable. */
export default function FullSuggestionsPage() {
  const navigation = useNavigation();
  const palette = useStockPalette();
  const { currentCompany } = useStore('people').getters;
  const { load, loading, loaded, error, rows: allRows, totals, settings } = useFullSuggestion(currentCompany?.id);

  const [onlyToSend, setOnlyToSend] = useState(true);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('toSend');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState('');
  const hideToast = useCallback(() => setToast(''), []);

  const reload = useCallback((next = onlyToSend) => load({ onlyToSend: next }), [load, onlyToSend]);
  useFocusEffect(useCallback(() => { reload(); }, [currentCompany?.id])); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleOnlyToSend = () => {
    const next = !onlyToSend;
    setOnlyToSend(next);
    reload(next);
  };

  const rows = useMemo(() => filterFullSuggestionRows(allRows, { search, urgentOnly, sort }), [allRows, search, urgentOnly, sort]);
  const openPurchase = useCallback(() => navigation.navigate('PurchaseSuggestionsPage'), [navigation]);
  const exportOptions = { companyName: currentCompany?.alias || currentCompany?.name || '' };

  const runExport = async action => {
    try {
      const message = await action(rows, exportOptions);
      if (message) setToast(message);
    } catch (exception) {
      setToast(exception?.message || 'Não foi possível exportar a lista.');
    }
  };

  const columns = useMemo(() => [
    { name: 'productLabel', label: 'Produto', align: 'left', ...readOnly },
    { name: 'toSend', label: 'A enviar', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'fullAvailable', label: 'No Full', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'fullExternalStock', label: 'ML no Full', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'rangeLabel', label: 'Mín / máx', align: 'right', ...readOnly },
    { name: 'fullUnitsSold', label: 'Vendas 30 d', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'mlSuggestion', label: 'ML sugere', align: 'right', ...readOnly, format: value => formatQuantity(value) },
    { name: 'allowedLabel', label: 'Permitido', align: 'right', ...readOnly },
    { name: 'ownAvailable', label: 'Na loja', align: 'right', ...readOnly, format: value => formatQuantity(value) },
  ], []);

  const renderCard = useCallback(
    ({ item }) => <FullSuggestionCard row={item} palette={palette} onOpenPurchase={openPurchase} />,
    [palette, openPurchase],
  );
  // Desktop grid: urgency and the store gap stay visible next to the row, not only in the phone card.
  const renderRowActions = useCallback(({ row }) => (row.missing > 0 || row.urgent ? (
    <MissingNotice missing={row.missing} palette={palette} onOpenPurchase={openPurchase} />
  ) : null), [palette, openPurchase]);

  const count = formatCountLabel({ loading: loading || !loaded, error, total: rows.length, singular: 'produto', plural: 'produtos' });
  const context = [
    count,
    settings?.fullRestockPct != null ? `limite padrão ${formatQuantity(settings.fullRestockPct)}%` : null,
    settings?.referenceDays ? `vendas de ${settings.referenceDays} dias` : null,
  ].filter(Boolean).join(' · ');

  const headerActions = (
    <>
      <StockSecondaryButton icon="printer-outline" label="Imprimir lista" onPress={() => runExport(printShipment)} palette={palette} />
      <StockPrimaryButton icon="truck-fast-outline" label="Gerar envio ao Full" onPress={() => setSheetOpen(true)} disabled={!loaded || !!error} palette={palette} />
    </>
  );

  const filtered = !!search || urgentOnly;
  const clearFilters = () => {
    setSearch('');
    setUrgentOnly(false);
  };
  let emptyMessage = 'Nenhum produto tem estoque no Full cadastrado para esta empresa.';
  if (filtered) emptyMessage = 'Limpe a busca ou desligue "Urgência" para ver a lista inteira.';
  else if (onlyToSend) emptyMessage = 'O Mercado Livre não pediu reposição que a regra libere. Desligue "Só com envio" para ver todos os produtos do Full.';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader context={context} help={HELP} palette={palette} actions={headerActions} />
      {!error && <FullSuggestionSummary totals={totals} palette={palette} />}
      <StockFilterBar
        palette={palette}
        search={{ label: 'Buscar', value: search, onChange: setSearch, placeholder: 'Produto ou SKU' }}
        selects={[
          { key: 'sort', label: 'Ordenar por', value: sort, defaultValue: 'toSend', clearable: false, options: FULL_SORT_OPTIONS, onChange: setSort },
        ]}
        toggles={[
          { key: 'onlyToSend', label: 'Só com envio', active: onlyToSend, onToggle: toggleOnlyToSend },
          { key: 'urgent', label: 'Urgência (abaixo do mínimo no Full)', active: urgentOnly, onToggle: () => setUrgentOnly(value => !value) },
        ]}
      />
      {!!error && !loading && (
        <StockErrorAlert title="Não foi possível mostrar a sugestão do Full" message={error.message} details={error.details} onRetry={() => reload()} palette={palette} />
      )}
      {loaded && !error && !loading && rows.length === 0 && (
        <StockEmptyState
          icon="check-circle-outline"
          title={filtered ? 'Nenhum produto com esses filtros' : 'Nada para levar ao Full agora'}
          message={emptyMessage}
          actionLabel={filtered ? 'Limpar filtros' : (onlyToSend ? 'Ver todos do Full' : null)}
          onAction={filtered ? clearFilters : toggleOnlyToSend}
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
            rowActionsComponent={renderRowActions}
            pinRowActions={false}
            rowActionsWidth={260}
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
            visibleColumnsPreferenceKey="full-suggestions:v1"
          />
        )}
      </View>
      <FullShipmentSheet
        visible={sheetOpen}
        rows={rows}
        palette={palette}
        onClose={() => setSheetOpen(false)}
        onPrint={() => runExport(printShipment)}
        onCopy={() => runExport(copyShipment)}
      />
      <StockToast message={toast} palette={palette} onHide={hideToast} />
    </SafeAreaView>
  );
}
