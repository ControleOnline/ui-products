import React, { useState, useCallback, useMemo, useRef, useLayoutEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, useWindowDimensions, ActivityIndicator } from 'react-native';
import { useStore } from '@store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';
import { api } from '@controleonline/ui-common/src/api';
import PrintButton from '@controleonline/ui-orders/src/react/components/PrintButton';
import styles, { suggestionStyles as ss } from './PurchaseSuggestions.styles';
import {
  buildPurchaseItems,
  buildSuggestionParams,
  isValidIsoDate,
  normalizeSuggestionGroups,
  toIsoDate,
} from '@controleonline/ui-products/src/react/domain/autoManage';

import {
  inlineStyle_125_14,
  inlineStyle_284_14,
  inlineStyle_384_20,
  inlineStyle_410_28,
} from './PurchaseSuggestions.styles';

/* ─── helpers ──────────────────────────────────────────────────────── */

const fmtMoney = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const PERIODS = [
  { key: 'week', label: 'Semana' },
  { key: 'month', label: 'Mês' },
  { key: 'custom', label: 'Personalizado' },
];

const fmtN = v => {
  const n = parseFloat(String(v ?? 0).replace(',', '.'));
  return isNaN(n) ? '0' : n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
};

const PRODUCT_TYPE_LABELS = {
  product: 'Produto', service: 'Serviço', component: 'Componente',
  feedstock: 'Matéria Prima', package: 'Embalagem',
  custom: 'Custom', manufactured: 'Fabricado', recipe: 'Preparo',
};

const PRODUCT_TYPE_COLORS = {
  product: '#3B82F6', service: '#8B5CF6', component: '#F97316',
  feedstock: '#16A34A', package: '#0891B2', custom: '#DB2777', manufactured: '#D97706', recipe: '#6B7280',
};

/* classifica criticidade: 'critical' (vermelho) ou 'low' (laranja) */
const getCriticality = (available, minimum) => {
  if (available < 0) return 'critical';
  if (available === 0) return 'critical';
  if (minimum <= 0) return 'low';
  return available / minimum < 0.3 ? 'critical' : 'low';
};

/* ─── SubComponentes ────────────────────────────────────────────────── */

const CriticalBadge = ({ level, count }) => (
  <View style={[
    styles.badge,
    level === 'critical' ? styles.badgeCritical : styles.badgeLow,
  ]}>
    <MaterialCommunityIcons
      name={level === 'critical' ? 'alert-circle' : 'alert'}
      size={11}
      color={level === 'critical' ? '#DC2626' : '#D97706'}
    />
    <Text style={[styles.badgeText, { color: level === 'critical' ? '#DC2626' : '#D97706' }]}>
      {count}
    </Text>
  </View>
);

const StockBar = ({ available, minimum }) => {
  const pct = minimum > 0 ? Math.min(1, Math.max(0, available / minimum)) : 0;
  const crit = getCriticality(available, minimum);
  return (
    <View style={styles.barTrack}>
      <View style={[
        styles.barFill,
        { width: `${Math.round(pct * 100)}%` },
        crit === 'critical' ? styles.barFillCritical : styles.barFillLow,
      ]} />
    </View>
  );
};

/* ─── Página ────────────────────────────────────────────────────────── */

/**
 * Sugestão de compra (api-platform-products#27, ui-products#42): vendas do período escolhido, itens
 * ordenados pelo lucro total no período (lucro unitário × quantidade vendida) e agrupados por fornecedor.
 * A quantidade a comprar cobre o máximo do galpão + o próximo envio ao Full − saldo − compras em aberto.
 */
const PurchaseSuggestionsPage = () => {
  const navigation = useNavigation();
  const { width }  = useWindowDimensions();
  const maxW = Math.min(width, 960);

  const peopleStore       = useStore('people');
  const themeStore        = useStore('theme');

  const { currentCompany }      = peopleStore.getters;
  const { colors: themeColors } = themeStore.getters;

  const brandColors = useMemo(
    () => resolveThemePalette({ ...themeColors, ...(currentCompany?.theme?.colors || {}) }, baseColors),
    [themeColors, currentCompany?.id],
  );

  const today = useMemo(() => new Date(), []);
  const [period, setPeriod]         = useState('month');
  const [fromDate, setFromDate]     = useState(() => toIsoDate(new Date(Date.now() - 29 * 86400000)));
  const [toDate, setToDate]         = useState(() => toIsoDate(today));
  const [onlyNeeded, setOnlyNeeded] = useState(true);
  const [groups, setGroups]         = useState([]);
  const [meta, setMeta]             = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback]     = useState(null); /* { ok, msg } */
  const [selected, setSelected]     = useState(new Set()); /* productId */
  const [collapsed, setCollapsed]   = useState(new Set()); /* fornecedores recolhidos */
  const runningRef = useRef(false);

  const showFeedback = useCallback((ok, msg) => {
    setFeedback({ ok, msg });
    setTimeout(() => setFeedback(null), 6000);
  }, []);

  /* botão de impressão no header (lista legada de itens abaixo do mínimo) */
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={inlineStyle_125_14}>
          <PrintButton
            job={{type: 'purchasing-suggestion'}}
            store="products"
            compact
            iconColor="#64748B"
            printerSelection={{enabled: true}}
            onSuccess={() => showFeedback(true, 'Impressão solicitada com sucesso.')}
            onError={req => showFeedback(false, req?.error || 'Erro ao imprimir')}
          />
        </View>
      ),
    });
  }, [navigation, showFeedback]);

  /* ── carregamento ──────────────────────────────────────────────── */
  const loadData = useCallback(async (overrides = {}) => {
    if (!currentCompany?.id || runningRef.current) return;
    const query = { period, from: fromDate, to: toDate, onlyNeeded, ...overrides };
    if (query.period === 'custom' && (!isValidIsoDate(query.from) || !isValidIsoDate(query.to))) {
      setError('Informe as datas no formato AAAA-MM-DD.');
      return;
    }
    runningRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await api.fetch('/products/auto-manage/purchasing-suggestion', {
        params: buildSuggestionParams({ companyId: currentCompany.id, ...query }),
      });
      const normalized = normalizeSuggestionGroups(response);
      setGroups(normalized);
      setMeta({ from: response?.from, to: response?.to, settings: response?.settings || {} });
      setSelected(new Set(normalized.flatMap(g => g.rows.filter(r => r.needed > 0).map(r => r.productId))));
    } catch (e) {
      setGroups([]);
      setError(e?.message || 'Não foi possível carregar a sugestão de compra.');
    } finally {
      runningRef.current = false;
      setLoading(false);
    }
  }, [currentCompany?.id, period, fromDate, toDate, onlyNeeded]);

  useFocusEffect(useCallback(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany?.id]));

  const choosePeriod = key => {
    setPeriod(key);
    if (key !== 'custom') loadData({ period: key });
  };

  const toggleOnlyNeeded = () => {
    const next = !onlyNeeded;
    setOnlyNeeded(next);
    loadData({ onlyNeeded: next });
  };

  const generateNow = async () => {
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
      showFeedback(true, created
        ? `${created} pedido(s) de compra criado(s) como rascunho${missing ? `; ${missing} produto(s) sem fornecedor` : ''}.`
        : `Nada a comprar agora${missing ? `; ${missing} produto(s) sem fornecedor` : ''}.`);
      loadData();
    } catch (e) {
      showFeedback(false, e?.message || 'Erro ao gerar os pedidos de compra.');
    } finally {
      setGenerating(false);
    }
  };

  const allRows = useMemo(() => groups.flatMap(g => g.rows), [groups]);
  const selectedRows = useMemo(() => allRows.filter(r => selected.has(r.productId) && r.needed > 0), [allRows, selected]);
  const totalProfit = useMemo(() => groups.reduce((sum, g) => sum + g.totalProfit, 0), [groups]);
  const neededCount = useMemo(() => allRows.filter(r => r.needed > 0).length, [allRows]);

  const toggleItem = id => setSelected(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const toggleGroup = rows => {
    const buyable = rows.filter(r => r.needed > 0);
    const allSel = buyable.length > 0 && buyable.every(r => selected.has(r.productId));
    setSelected(prev => {
      const next = new Set(prev);
      buyable.forEach(r => allSel ? next.delete(r.productId) : next.add(r.productId));
      return next;
    });
  };

  const toggleCollapse = key => setCollapsed(prev => {
    const next = new Set(prev);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const goToPurchase = rows => {
    const items = buildPurchaseItems(rows);
    if (items.length) navigation.navigate('PurchaseFormPage', { items });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 }]}>
        <View style={inlineStyle_284_14({ maxW })}>

          {/* ── Filtros ───────────────────────────────────────────── */}
          <View style={ss.toolbar}>
            <View style={ss.segmentRow}>
              {PERIODS.map(p => {
                const active = period === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[ss.segment, active && { backgroundColor: brandColors.primary, borderColor: brandColors.primary }]}
                    onPress={() => choosePeriod(p.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[ss.segmentText, active && { color: '#fff' }]}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {period === 'custom' && (
              <View style={ss.dateRow}>
                <Text style={ss.dateLabel}>De</Text>
                <TextInput style={ss.dateInput} value={fromDate} onChangeText={setFromDate} placeholder="AAAA-MM-DD" maxLength={10} />
                <Text style={ss.dateLabel}>até</Text>
                <TextInput style={ss.dateInput} value={toDate} onChangeText={setToDate} placeholder="AAAA-MM-DD" maxLength={10} />
                <TouchableOpacity style={[ss.applyBtn, { backgroundColor: brandColors.primary }]} onPress={() => loadData()}>
                  <Text style={ss.applyBtnText}>Aplicar</Text>
                </TouchableOpacity>
              </View>
            )}
            <View style={ss.filterRow}>
              <TouchableOpacity style={ss.filterToggle} onPress={toggleOnlyNeeded} accessibilityRole="checkbox" accessibilityState={{ checked: onlyNeeded }}>
                <MaterialCommunityIcons name={onlyNeeded ? 'checkbox-marked' : 'checkbox-blank-outline'} size={18} color={brandColors.primary} />
                <Text style={ss.filterText}>Só o que precisa comprar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[ss.generateBtn, { borderColor: brandColors.primary }]}
                onPress={generateNow}
                disabled={generating}
              >
                {generating
                  ? <ActivityIndicator size="small" color={brandColors.primary} />
                  : <MaterialCommunityIcons name="file-document-edit-outline" size={16} color={brandColors.primary} />}
                <Text style={[ss.generateText, { color: brandColors.primary }]}>Gerar pedidos agora</Text>
              </TouchableOpacity>
            </View>
            {!!meta?.from && (
              <Text style={ss.hint}>
                Vendas de {meta.from} a {meta.to}. Ordenado pelo lucro total no período. Pedidos gerados ficam como rascunho, um por fornecedor.
              </Text>
            )}
          </View>

          {!!feedback && (
            <View style={[ss.feedback, { backgroundColor: feedback.ok ? '#DCFCE7' : '#FEE2E2' }]}>
              <Text style={[ss.feedbackText, { color: feedback.ok ? '#166534' : '#B91C1C' }]}>{feedback.msg}</Text>
            </View>
          )}

          {/* ── Resumo ────────────────────────────────────────────── */}
          {!loading && allRows.length > 0 && (
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryNum, { color: '#166534' }]}>{fmtMoney(totalProfit)}</Text>
                  <Text style={styles.summaryLabel}>Lucro no período</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryNum, { color: '#DC2626' }]}>{neededCount}</Text>
                  <Text style={styles.summaryLabel}>A comprar</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryNum, { color: '#0F172A' }]}>{groups.length}</Text>
                  <Text style={styles.summaryLabel}>Fornecedores</Text>
                </View>
              </View>
            </View>
          )}

          {loading && (
            <View style={styles.empty}>
              <ActivityIndicator size="large" color={brandColors.primary} />
              <Text style={[styles.emptySubtitle, { marginTop: 16 }]}>Analisando vendas e estoque...</Text>
            </View>
          )}

          {!loading && !!error && (
            <View style={styles.empty}>
              <MaterialCommunityIcons name="alert-circle-outline" size={44} color="#F87171" />
              <Text style={[styles.emptySubtitle, { marginTop: 12 }]}>{error}</Text>
            </View>
          )}

          {!loading && !error && allRows.length === 0 && (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <MaterialCommunityIcons name="check-circle-outline" size={52} color="#86EFAC" />
              </View>
              <Text style={styles.emptyTitle}>Estoque em dia!</Text>
              <Text style={styles.emptySubtitle}>
                {onlyNeeded ? 'Nenhum produto precisa de compra agora.' : 'Nenhuma venda no período.'}
              </Text>
            </View>
          )}

          {/* ── Grupos por fornecedor ─────────────────────────────── */}
          {!loading && !error && groups.map(group => {
            const isCollapsed = collapsed.has(group.key);
            const buyable = group.rows.filter(r => r.needed > 0);
            const allSel = buyable.length > 0 && buyable.every(r => selected.has(r.productId));
            const someSel = buyable.some(r => selected.has(r.productId));
            const groupSelected = buyable.filter(r => selected.has(r.productId));

            return (
              <View key={group.key} style={styles.groupCard}>
                <TouchableOpacity style={styles.groupHeader} onPress={() => toggleCollapse(group.key)} activeOpacity={0.75}>
                  <TouchableOpacity
                    style={[styles.groupCheckbox, allSel && styles.groupCheckboxActive]}
                    onPress={() => toggleGroup(group.rows)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {(allSel || someSel) && <MaterialCommunityIcons name={allSel ? 'check' : 'minus'} size={13} color="#fff" />}
                  </TouchableOpacity>
                  <View style={styles.groupCategoryIcon}>
                    <MaterialCommunityIcons name={group.supplierId ? 'truck-outline' : 'help-circle-outline'} size={14} color="#64748B" />
                  </View>
                  <Text style={styles.groupName} numberOfLines={1}>{group.supplierName}</Text>
                  <View style={ss.groupTotals}>
                    <Text style={ss.groupProfit}>{fmtMoney(group.totalProfit)}</Text>
                    <Text style={ss.groupCount}>{group.neededCount} a comprar</Text>
                  </View>
                  <MaterialCommunityIcons name={isCollapsed ? 'chevron-down' : 'chevron-up'} size={18} color="#94A3B8" style={inlineStyle_384_20} />
                </TouchableOpacity>

                {!isCollapsed && group.rows.map((item, idx) => {
                  const isSel = selected.has(item.productId) && item.needed > 0;
                  const level = getCriticality(item.stock, item.minimum);
                  const typeColor = PRODUCT_TYPE_COLORS[item.productType] || '#64748B';
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.productRow,
                        idx === group.rows.length - 1 && styles.productRowLast,
                        isSel && level === 'critical' && styles.productRowCriticalSel,
                        isSel && level === 'low' && styles.productRowLowSel,
                      ]}
                      onPress={() => item.needed > 0 && toggleItem(item.productId)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.checkbox, isSel && { backgroundColor: brandColors.primary, borderColor: brandColors.primary }]}>
                        {isSel && <MaterialCommunityIcons name="check" size={12} color="#fff" />}
                      </View>
                      <View style={inlineStyle_410_28}>
                        <View style={styles.productRowTop}>
                          <Text style={styles.productName} numberOfLines={1}>{item.productName}</Text>
                        </View>
                        <View style={styles.productMeta}>
                          {item.productType && (
                            <View style={[styles.typeChip, { backgroundColor: typeColor + '18' }]}>
                              <Text style={[styles.typeChipText, { color: typeColor }]}>
                                {PRODUCT_TYPE_LABELS[item.productType] || item.productType}
                              </Text>
                            </View>
                          )}
                          {!!item.sku && (
                            <View style={styles.invChip}>
                              <MaterialCommunityIcons name="barcode" size={10} color="#64748B" />
                              <Text style={styles.invChipText} numberOfLines={1}>{item.sku}</Text>
                            </View>
                          )}
                        </View>
                        <View style={ss.metricsRow}>
                          <Text style={ss.profitText}>Lucro {fmtMoney(item.totalProfit)}</Text>
                          <Text style={ss.metric}>Vendidos <Text style={ss.metricStrong}>{fmtN(item.sold)}</Text></Text>
                          {item.marginPct !== null && (
                            <Text style={ss.metric}>Margem <Text style={ss.metricStrong}>{fmtN(item.marginPct)}%</Text></Text>
                          )}
                          {item.unitCost !== null && <Text style={ss.metric}>Custo {fmtMoney(item.unitCost)}{item.costEstimated ? ' (est.)' : ''}</Text>}
                        </View>
                        <StockBar available={item.stock} minimum={item.minimum} />
                        <View style={styles.stockNumbers}>
                          <Text style={[styles.stockAvail, level === 'critical' && item.needed > 0 && { color: '#DC2626' }]}>
                            {fmtN(item.stock)} no galpão
                          </Text>
                          <Text style={styles.stockMin}>mín {fmtN(item.minimum)} · máx {fmtN(item.maximum)}</Text>
                        </View>
                        {(item.fullCommitment > 0 || item.fullStock !== null) && (
                          <Text style={ss.fullText}>
                            Full: {item.fullStock !== null ? `${fmtN(item.fullStock)} no Full` : 'sem saldo informado'}
                            {item.fullCommitment > 0 ? ` · enviar ${fmtN(item.fullCommitment)}` : ''}
                          </Text>
                        )}
                      </View>
                      {item.needed > 0 ? (
                        <View style={[styles.deficitBadge, level === 'critical' ? styles.deficitBadgeCritical : styles.deficitBadgeLow]}>
                          <Text style={[styles.deficitText, { color: level === 'critical' ? '#DC2626' : '#D97706' }]}>
                            +{fmtN(item.needed)}
                          </Text>
                        </View>
                      ) : (
                        <View style={ss.okBadge}><Text style={ss.okBadgeText}>ok</Text></View>
                      )}
                    </TouchableOpacity>
                  );
                })}

                {!isCollapsed && buyable.length > 0 && (
                  <TouchableOpacity
                    style={[styles.buyCatBtn, { borderColor: brandColors.primary + '50' }]}
                    onPress={() => goToPurchase(groupSelected.length ? groupSelected : buyable)}
                    activeOpacity={0.75}
                  >
                    <MaterialCommunityIcons name="cart-plus" size={15} color={brandColors.primary} />
                    <Text style={[styles.buyCatBtnText, { color: brandColors.primary }]}>
                      Comprar de {group.supplierName}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {selectedRows.length > 0 && (
        <View style={styles.fab}>
          <TouchableOpacity
            style={[styles.fabBtn, { backgroundColor: brandColors.primary }]}
            onPress={() => goToPurchase(selectedRows)}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="cart-check" size={20} color="#fff" />
            <Text style={styles.fabBtnText}>
              Comprar {selectedRows.length} {selectedRows.length === 1 ? 'produto' : 'produtos'}
            </Text>
            <View style={styles.fabCount}>
              <Text style={styles.fabCountText}>{selectedRows.length}</Text>
            </View>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
};

/* ─── estilos ───────────────────────────────────────────────────────── */

export default PurchaseSuggestionsPage;
// TODO(store-first): quando este arquivo for mexido, mover a leitura para stores, remover api.fetch e evitar repassar dados em objetos quando o store ja resolver isso.
