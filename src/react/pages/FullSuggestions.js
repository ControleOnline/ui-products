import React, { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useStore } from '@store';
import DefaultTable from '@controleonline/ui-default/src/react/components/table/DefaultTable';
import StockFilterBar from '@controleonline/ui-products/src/react/components/stock/StockFilterBar';
import FullSuggestionCard from '@controleonline/ui-products/src/react/components/stock/FullSuggestionCard';
import { buildFullGridColumns } from '@controleonline/ui-products/src/react/components/stock/FullGridColumns';
import { StockColumnsProvider } from '@controleonline/ui-products/src/react/components/stock/StockTableCell';
import FullSuggestionSummary from '@controleonline/ui-products/src/react/components/stock/FullSuggestionSummary';
import FullShipmentSheet from '@controleonline/ui-products/src/react/components/stock/FullShipmentSheet';
import useFullSuggestion from '@controleonline/ui-products/src/react/components/stock/useFullSuggestion';
import useStockPalette from '@controleonline/ui-products/src/react/components/stock/useStockPalette';
import { copyShipment, printShipment } from '@controleonline/ui-products/src/react/components/stock/fullShipmentExport';
import {
  StockEmptyState,
  StockErrorAlert,
  StockGridArea,
  StockPageHeader,
  StockPrimaryButton,
  StockSecondaryButton,
  StockToast,
} from '@controleonline/ui-products/src/react/components/stock/StockUi';
import { tt, stockCountText, useStockTranslations } from '@controleonline/ui-products/src/react/components/stock/i18n';
import { formatQuantity } from '@controleonline/ui-products/src/react/domain/inventoryStock';
import { FULL_SORT_OPTIONS, filterFullSuggestionRows, hasShipment } from '@controleonline/ui-products/src/react/domain/fullSuggestion';

const STORE = 'full_suggestions';
// The translate column holds 255 characters, so the help text comes in parts.
const HELP_KEYS = ['fullHelp', 'fullHelpAllowed', 'fullHelpStock'];

/** Sugestão do Full (ui-products#77): what to send from the own stock to the Full, in DefaultTable. */
export default function FullSuggestionsPage() {
  const navigation = useNavigation();
  const translations = useStockTranslations(); // re-render when translations arrive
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
      setToast(exception?.message || tt('fullExportError'));
    }
  };

  // Keyed on the translate store snapshot (see useStockTranslations); cells read these columns live through
  // StockColumnsProvider, as on the #76 grids.
  const columns = useMemo(() => buildFullGridColumns(palette), [palette, translations]); // eslint-disable-line react-hooks/exhaustive-deps

  const renderCard = useCallback(
    ({ item }) => <FullSuggestionCard row={item} palette={palette} onOpenPurchase={openPurchase} />,
    [palette, openPurchase],
  );

  let count = '';
  if (!error) count = loading || !loaded ? tt('loading') : stockCountText(rows.length, 'fullProductOne', 'fullProductMany');
  const context = [
    count,
    settings?.fullRestockPct != null ? tt('fullDefaultLimit', { pct: formatQuantity(settings.fullRestockPct) }) : null,
    settings?.referenceDays ? tt('fullSalesDays', { days: settings.referenceDays }) : null,
  ].filter(Boolean).join(' · ');

  // Nothing to print or send while loading, on error or with no product to send (Design/UX on #77).
  const canShip = loaded && !loading && !error && hasShipment(rows);
  const headerActions = (
    <>
      <StockSecondaryButton icon="printer-outline" label={tt('fullPrintList')} onPress={() => runExport(printShipment)} disabled={!canShip} palette={palette} />
      <StockPrimaryButton icon="truck-fast-outline" label={tt('fullGenerateShipment')} onPress={() => setSheetOpen(true)} disabled={!canShip} palette={palette} />
    </>
  );

  const filtered = !!search || urgentOnly;
  const showEmpty = loaded && !error && !loading && rows.length === 0;
  const clearFilters = () => {
    setSearch('');
    setUrgentOnly(false);
  };
  let emptyMessage = tt('fullEmptyNoFull');
  if (filtered) emptyMessage = tt('fullEmptyFiltered');
  else if (onlyToSend) emptyMessage = tt('fullEmptyOnlyToSend');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={['bottom']}>
      <StockPageHeader title={tt('linkFullSuggestion')} context={context} help={HELP_KEYS.map(key => tt(key)).join(' ')} palette={palette} actions={headerActions} />
      {!error && <FullSuggestionSummary totals={totals} palette={palette} onOpenPurchase={openPurchase} />}
      <StockFilterBar
        palette={palette}
        search={{ label: tt('fullSearch'), value: search, onChange: setSearch, placeholder: tt('fullSearchPlaceholder') }}
        selects={[
          { key: 'sort', label: tt('fullSortBy'), value: sort, defaultValue: 'toSend', clearable: false, options: FULL_SORT_OPTIONS, onChange: setSort },
        ]}
        toggles={[
          { key: 'onlyToSend', label: tt('fullOnlyToSend'), active: onlyToSend, onToggle: toggleOnlyToSend },
          { key: 'urgent', label: tt('fullUrgentFilter'), active: urgentOnly, onToggle: () => setUrgentOnly(value => !value) },
        ]}
      />
      {!!error && !loading && (
        <StockErrorAlert
          title={tt('fullErrorTitle')}
          message={error.messageKey ? tt(error.messageKey) : error.message}
          details={error.detailsKey ? tt(error.detailsKey) : error.details}
          onRetry={() => reload()}
          palette={palette}
        />
      )}
      {showEmpty && (
        <StockEmptyState
          icon="check-circle-outline"
          title={filtered ? tt('fullEmptyFilteredTitle') : tt('fullEmptyTitle')}
          message={emptyMessage}
          actionLabel={filtered ? tt('fullClearFilters') : (onlyToSend ? tt('fullShowAll') : null)}
          onAction={filtered ? clearFilters : toggleOnlyToSend}
          palette={palette}
        />
      )}
      {/* One empty state only: the card above replaces the table's own "Empty" row (QA on ui-products#76). */}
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
              visibleColumnsPreferenceKey="full-suggestions:v2"
            />
          </StockColumnsProvider>
        )}
      </StockGridArea>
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
