import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { api } from '@controleonline/ui-common/src/api';
import { useStore } from '@store';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';
import styles from './ProductStockForm.styles';
import {
  buildInventoryShowcaseMap,
  getShowcaseChannelMeta,
} from './stock/showcaseChannelMeta';
import { INVENTORY_DEFAULT_MARKS } from '../domain/inventoryStock';

import {
  MovementModal,
  EditStockModal,
} from '@controleonline/ui-products/src/react/pages/InventoryDetail';

import {
  inlineStyle_40_8,
  inlineStyle_49_24,
  inlineStyle_242_87,
  inlineStyle_269_89,
} from './ProductStockForm.styles';

import { inlineStyle_57_14 } from './ProductStockForm.styles';

/* ─── helpers ──────────────────────────────────────────────────────── */

// Same "Padrão de entrada/saída" wording as the locations list (ui-products#79).
const DEFAULT_IN_LABEL = INVENTORY_DEFAULT_MARKS.find(mark => mark.key === 'in').label;
const DEFAULT_OUT_LABEL = INVENTORY_DEFAULT_MARKS.find(mark => mark.key === 'out').label;

const fmtN = v => {
  const n = parseFloat(String(v ?? 0).replace(',', '.'));
  return isNaN(n) ? '0' : n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
};

const fmtMoney = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
};

const fmtDateTime = v => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const toIRI = v => (typeof v === 'string' ? v : v?.['@id'] || null);

const iriToId = iri => {
  const s = toIRI(iri);
  if (!s) return null;
  const m = s.match(/\/(\d+)(?:\?.*)?$/);
  return m?.[1] ? m[1] : (s.replace(/\D/g, '') || null);
};

const resolveInvIRI = field => {
  if (!field) return null;
  const iri = toIRI(field);
  if (iri) return iri;
  if (field?.id) return `/inventories/${field.id}`;
  return null;
};

/* ─── skeleton ─────────────────────────────────────────────────────── */

const SkeletonLine = ({ width = '100%', height = 14, mb = 10 }) => (
  <View style={inlineStyle_40_8({
    height: height,
    mb: mb,
    width: width,
  })} />
);

const StockTabSkeleton = () => (
  <ScrollView contentContainerStyle={inlineStyle_57_14} showsVerticalScrollIndicator={false}>
    {[1, 2, 3].map(i => (
      <View key={i} style={styles.card}>
        <SkeletonLine width="40%" height={13} mb={14} />
        {[1, 2, 3].map(j => (
          <View key={j} style={inlineStyle_49_24}>
            <SkeletonLine width="50%" height={13} mb={0} />
            <SkeletonLine width="25%" height={13} mb={0} />
          </View>
        ))}
      </View>
    ))}
  </ScrollView>
);

/* ─── componente ────────────────────────────────────────────────────── */

const ProductStockForm = ({ ProductId, rootNavigation }) => {
  const innerNavigation = useNavigation();
  const navigation      = rootNavigation || innerNavigation;

  const peopleStore      = useStore('people');
  const themeStore       = useStore('theme');
  const productInvStore  = useStore('product_inventories');
  const inventoriesStore = useStore('inventories');
  const productsStore    = useStore('products');
  const productShowcaseStore = useStore('product_showcases');

  const { currentCompany }      = peopleStore.getters;
  const { colors: themeColors } = themeStore.getters;

  const brandColors = useMemo(
    () => resolveThemePalette(
      { ...themeColors, ...(currentCompany?.theme?.colors || {}) },
      baseColors,
    ),
    [themeColors, currentCompany?.id],
  );

  const buttonPalette = useMemo(() => ({
    buttonBackground: themeColors.buttonBackground,
    buttonBorder: themeColors.buttonBorder,
    buttonText: themeColors.buttonText,
    buttonIcon: themeColors.buttonIcon || themeColors.buttonText,
    buttonBackgroundSecondary: themeColors.buttonBackgroundSecondary,
    buttonBorderSecondary: themeColors.buttonBorderSecondary,
    buttonTextSecondary: themeColors.buttonTextSecondary,
    buttonIconSecondary: themeColors.buttonIconSecondary || themeColors.buttonTextSecondary,
  }), [
    themeColors.buttonBackground,
    themeColors.buttonBackgroundSecondary,
    themeColors.buttonBorder,
    themeColors.buttonBorderSecondary,
    themeColors.buttonIcon,
    themeColors.buttonIconSecondary,
    themeColors.buttonText,
    themeColors.buttonTextSecondary,
  ]);

  const [piRows, setPiRows]           = useState(null);
  const [inventories, setInventories] = useState([]);
  const [invMap, setInvMap]           = useState({});
  const [movRow, setMovRow]           = useState(null);
  const [movInv, setMovInv]           = useState(null);
  const [editRow, setEditRow]         = useState(null);
  const [showcaseByInventory, setShowcaseByInventory] = useState({});
  const [recalculating, setRecalculating] = useState(false);
  const [autoFeedback, setAutoFeedback] = useState(null);
  const [savingFlag, setSavingFlag] = useState(null);

  const productItem = productsStore.getters.item;

  /* IDs padrão de entrada e saída do produto */
  const defaultInId = useMemo(() => {
    const v = productItem?.defaultInInventory;
    if (!v) return null;
    const iri = toIRI(v);
    return iri ? String(iriToId(iri) || '') : String(v?.id || '');
  }, [productItem?.defaultInInventory]);

  const defaultOutId = useMemo(() => {
    const v = productItem?.defaultOutInventory;
    if (!v) return null;
    const iri = toIRI(v);
    return iri ? String(iriToId(iri) || '') : String(v?.id || '');
  }, [productItem?.defaultOutInventory]);

  /* ── carregamento ────────────────────────────────────────────────── */

  const loadData = useCallback(async () => {
    if (!ProductId || !currentCompany?.id) return;
    try {
      const [piData, invData, scData] = await Promise.all([
        productInvStore.actions.getItems({ product: `/products/${ProductId}` }).catch(() => []),
        inventoriesStore.actions.getItems({
          people: `/people/${currentCompany.id}`,
        }).catch(() => []),
        productShowcaseStore.actions.getItems({
          company: `/people/${currentCompany.id}`,
          active: true,
        }).catch(() => []),
      ]);
      const map = {};
      (invData || []).forEach(inv => { if (inv.id) map[String(inv.id)] = inv.inventory; });
      setInvMap(map);
      setInventories(invData || []);
      setPiRows(piData || []);
      setShowcaseByInventory(buildInventoryShowcaseMap(scData || []));
    } catch (_) {
      setPiRows([]);
      setShowcaseByInventory({});
    }
  }, [ProductId, currentCompany?.id]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  /* todos os inventários com seu piRow opcional */
  const mergedRows = useMemo(() => {
    const piMap = new Map();
    (piRows || []).forEach(r => {
      const invIRI = resolveInvIRI(r.inventory);
      const invId  = iriToId(invIRI) || String(r.inventory?.id || '');
      if (invId) piMap.set(String(invId), r);
    });
    return inventories.map(inv => ({
      inv,
      piRow: piMap.get(String(inv.id)) || null,
    }));
  }, [inventories, piRows]);

  /* ── callbacks ───────────────────────────────────────────────────── */

  const handleMoved = ({ rowId, delta }) => {
    setPiRows(prev => (prev || []).map(r =>
      r.id === rowId
        ? { ...r, available: Math.max(0, parseFloat(r.available ?? 0) + delta) }
        : r
    ));
  };

  const openMovement = piRow => {
    const invIRI = resolveInvIRI(piRow.inventory);
    const invId  = iriToId(invIRI) || piRow.inventory?.id;
    setMovInv({ id: invId, inventory: invMap[String(invId)] || `Depósito ${invId}` });
    setMovRow({
      id:            piRow.id,
      product:       {
        id:      ProductId,
        product: productItem?.product || null,
        type:    productItem?.type    || null,
        sku:     productItem?.sku     || null,
      },
      available:     piRow.available,
      minimum:       piRow.minimum,
      _inventoryIRI: invIRI,
    });
  };

  const openEdit = ({ inv, piRow }) => {
    if (piRow) {
      setEditRow({ ...piRow, product: productItem });
    } else {
      setEditRow({
        id:             null,
        _inventoryIRI:  `/inventories/${inv.id}`,
        _productIRI:    `/products/${ProductId}`,
        product:        productItem,
        minimum:        0,
        maximum:        0,
      });
    }
  };

  const handleEditSaved = savedRow => {
    if (savedRow?.id) {
      setPiRows(prev => {
        const list   = prev || [];
        const exists = list.some(r => r.id === savedRow.id);
        if (exists) return list.map(r => r.id === savedRow.id ? { ...r, ...savedRow } : r);
        return [...list, savedRow];
      });
    }
    setEditRow(null);
  };

  /* ── auto gestão (api-platform-products#27) ─────────────────────── */

  const toggleAutoFlag = async (piRow, field) => {
    if (!piRow?.id || savingFlag) return;
    const value = piRow[field] === false;
    setSavingFlag(`${piRow.id}-${field}`);
    setPiRows(prev => (prev || []).map(r => r.id === piRow.id ? { ...r, [field]: value } : r));
    try {
      await productInvStore.actions.save({ id: piRow.id, [field]: value });
    } catch (_) {
      setPiRows(prev => (prev || []).map(r => r.id === piRow.id ? { ...r, [field]: !value } : r));
      setAutoFeedback('Não foi possível salvar a opção.');
    } finally {
      setSavingFlag(null);
    }
  };

  const recalculate = async () => {
    if (!currentCompany?.id || recalculating) return;
    setRecalculating(true);
    setAutoFeedback(null);
    try {
      await api.fetch('/products/auto-manage/recalculate', {
        method: 'POST',
        params: { company: currentCompany.id },
        body: { company: currentCompany.id },
      });
      setAutoFeedback('Recalculado pelas vendas.');
      await loadData();
    } catch (e) {
      setAutoFeedback(e?.message || 'Erro ao recalcular.');
    } finally {
      setRecalculating(false);
    }
  };

  const openPurchaseFromStock = useCallback((params) => {
    let navRef = navigation;
    let guard  = 0;
    while (navRef && guard < 10) {
      try {
        const routeNames = navRef?.getState?.()?.routeNames || [];
        if (Array.isArray(routeNames) && routeNames.includes('PurchaseFormPage')) {
          navRef.navigate('PurchaseFormPage', params);
          return true;
        }
      } catch (_) {}
      navRef = navRef?.getParent?.();
      guard += 1;
    }
    try { navigation.navigate('PurchaseFormPage', params); return true; } catch (_) {}
    return false;
  }, [navigation]);

  /* ── guards ──────────────────────────────────────────────────────── */

  if (!ProductId) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Salve o produto para visualizar o estoque.</Text>
      </View>
    );
  }

  if (piRows === null) {
    return <View style={styles.container}><StockTabSkeleton /></View>;
  }

  /* ── render ──────────────────────────────────────────────────────── */

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        <View style={styles.card}>
          <View style={styles.autoHeaderRow}>
            <Text style={styles.sectionHeader}>Estoque por Depósito</Text>
            <TouchableOpacity
              style={[styles.recalcBtn, { borderColor: buttonPalette.buttonBorderSecondary || '#CBD5E1' }]}
              onPress={recalculate}
              disabled={recalculating}
              accessibilityLabel="Recalcular estoque e preço pelas vendas"
            >
              {recalculating
                ? <ActivityIndicator size="small" color="#475569" />
                : <MaterialCommunityIcons name="refresh" size={14} color="#475569" />}
              <Text style={styles.recalcBtnText}>Recalcular</Text>
            </TouchableOpacity>
          </View>
          {!!autoFeedback && <Text style={styles.autoFeedback}>{autoFeedback}</Text>}

          {mergedRows.length === 0 ? (
            <View style={styles.emptyBlock}>
              <MaterialCommunityIcons name="archive-outline" size={32} color="#CBD5E1" style={inlineStyle_242_87} />
              <Text style={styles.emptyCardText}>Nenhum local de estoque cadastrado.</Text>
            </View>
          ) : (
            mergedRows.map(({ inv, piRow }) => {
              const isDefaultIn  = !!defaultInId  && String(inv.id) === defaultInId;
              const isDefaultOut = !!defaultOutId && String(inv.id) === defaultOutId;
              const avail        = parseFloat(piRow?.available ?? 0);
              const min          = parseFloat(piRow?.minimum   ?? 0);
              const hasStock     = !!piRow && avail > 0;
              const hasPi        = !!piRow;
              const isBelowMin   = min > 0 && avail < min;

              const cardBg    = hasStock ? '#F0FDF4' : '#FFFFFF';
              const titleColor = hasStock ? '#166534' : '#475569';
              const iconColor  = hasStock ? '#166534' : '#94A3B8';
              /* disponível: verde se tem, vermelho se zerado */
              const availColor = hasStock ? '#166534' : '#DC2626';
              const availCellBg = hasStock
                ? (isBelowMin ? '#FEF2F2' : undefined)
                : '#FEF2F2';

              return (
                <View key={inv.id} style={[styles.snapshotCard, { backgroundColor: cardBg }]}>
                  {/* cabeçalho */}
                  <View style={styles.snapshotCardHeader}>
                    <MaterialCommunityIcons name="warehouse" size={16} color={iconColor} style={inlineStyle_269_89} />
                    <Text style={[styles.snapshotCardTitle, { color: titleColor }]}>{inv.inventory}</Text>
                  </View>
                  {!!(showcaseByInventory[String(inv.id)] || []).length && (
                    <View style={styles.channelChipsRow}>
                      {(showcaseByInventory[String(inv.id)] || []).map(sc => {
                        const meta = getShowcaseChannelMeta(sc);
                        return (
                          <View
                            key={`${inv.id}-${meta.id || meta.name}`}
                            style={[styles.channelChip, { backgroundColor: meta.color }]}
                            accessibilityLabel={`Canal ${meta.name}`}
                          >
                            <MaterialCommunityIcons name={meta.icon} size={11} color={meta.textColor} />
                            <Text style={[styles.channelChipText, { color: meta.textColor }]} numberOfLines={1}>
                              {meta.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                  {/* badges padrão */}
                  {(isDefaultIn || isDefaultOut) && (
                    <View style={styles.badgesRow}>
                      {isDefaultOut && (
                        <View style={[styles.badge, { backgroundColor: '#FFF7ED' }]}>
                          <MaterialCommunityIcons name="arrow-up-circle-outline" size={10} color="#D97706" />
                          <Text style={[styles.badgeText, { color: '#D97706' }]}>{DEFAULT_OUT_LABEL}</Text>
                        </View>
                      )}
                      {isDefaultIn && (
                        <View style={[styles.badge, { backgroundColor: '#EFF6FF' }]}>
                          <MaterialCommunityIcons name="arrow-down-circle-outline" size={10} color="#2563EB" />
                          <Text style={[styles.badgeText, { color: '#2563EB' }]}>{DEFAULT_IN_LABEL}</Text>
                        </View>
                      )}
                    </View>
                  )}
                  {/* grid de valores — sempre exibido, zeros em vermelho quando sem estoque */}
                  <View style={styles.snapshotGrid}>
                    <View style={[styles.snapshotCell, availCellBg && { backgroundColor: availCellBg }]}>
                      <Text style={styles.snapshotCellLabel}>Disponível</Text>
                      <Text style={[styles.snapshotCellValue, { color: availColor }]}>
                        {fmtN(piRow?.available ?? 0)}
                      </Text>
                    </View>
                    <View style={styles.snapshotCell}>
                      <Text style={styles.snapshotCellLabel}>Vendas</Text>
                      <Text style={styles.snapshotCellValue}>{fmtN(piRow?.sales ?? 0)}</Text>
                    </View>
                    <View style={styles.snapshotCell}>
                      <Text style={styles.snapshotCellLabel}>Pedidos</Text>
                      <Text style={styles.snapshotCellValue}>{fmtN(piRow?.ordered ?? 0)}</Text>
                    </View>
                    <View style={styles.snapshotCell}>
                      <Text style={styles.snapshotCellLabel}>Trânsito</Text>
                      <Text style={styles.snapshotCellValue}>{fmtN(piRow?.transit ?? 0)}</Text>
                    </View>
                    <View style={styles.snapshotCell}>
                      <Text style={styles.snapshotCellLabel}>Mínimo</Text>
                      <Text style={styles.snapshotCellValue}>{fmtN(piRow?.minimum ?? 0)}</Text>
                    </View>
                    <View style={styles.snapshotCell}>
                      <Text style={styles.snapshotCellLabel}>Máximo</Text>
                      <Text style={styles.snapshotCellValue}>{fmtN(piRow?.maximum ?? 0)}</Text>
                    </View>
                  </View>
                  {/* auto gestão do estoque e do preço deste depósito */}
                  {hasPi && (
                    <View style={styles.autoBox}>
                      {inv.type === 'fulfillment' ? (
                        <Text style={styles.autoInfo}>
                          Full: {piRow.externalStock != null ? `${fmtN(piRow.externalStock)} no canal` : 'saldo não informado'}
                          {piRow.restockSuggestion != null ? ` · sugestão ${fmtN(piRow.restockSuggestion)}` : ''}
                          {piRow.restockLimitPct != null ? ` · envia ${fmtN(piRow.restockLimitPct)}%` : ''}
                          {piRow.restockMaxQuantity != null ? ` (teto ${fmtN(piRow.restockMaxQuantity)})` : ''}
                        </Text>
                      ) : (
                        <View style={styles.autoRow}>
                          <Text style={styles.autoLabel}>Auto gerenciar estoque</Text>
                          <Switch
                            value={piRow.autoManageStock !== false}
                            onValueChange={() => toggleAutoFlag(piRow, 'autoManageStock')}
                            disabled={savingFlag === `${piRow.id}-autoManageStock`}
                          />
                        </View>
                      )}
                      <View style={styles.autoRow}>
                        <Text style={styles.autoLabel}>Auto gerenciar preço</Text>
                        <Switch
                          value={piRow.autoManagePrice !== false}
                          onValueChange={() => toggleAutoFlag(piRow, 'autoManagePrice')}
                          disabled={savingFlag === `${piRow.id}-autoManagePrice`}
                        />
                      </View>
                      <Text style={styles.autoInfo}>
                        Preço mín {fmtMoney(piRow.minimumPrice)} · máx {fmtMoney(piRow.maximumPrice)}
                      </Text>
                      {!!fmtDateTime(piRow.autoManagedAt) && (
                        <Text style={styles.autoMuted}>
                          Calculado em {fmtDateTime(piRow.autoManagedAt)}
                          {piRow.autoManageLog?.daily_demand != null ? ` · ${fmtN(piRow.autoManageLog.daily_demand)}/dia` : ''}
                        </Text>
                      )}
                    </View>
                  )}
                  {/* botões de ação */}
                  <View style={styles.actionRow}>
                    {hasPi && (
                      <TouchableOpacity
                        style={[
                          styles.movBtn,
                          {
                            backgroundColor: buttonPalette.buttonBackground,
                            borderColor: buttonPalette.buttonBorder,
                            borderWidth: 1,
                          },
                        ]}
                        onPress={() => openMovement(piRow)}
                        activeOpacity={0.75}
                      >
                        <MaterialCommunityIcons name="swap-vertical" size={14} color={buttonPalette.buttonIcon} />
                        <Text style={[styles.movBtnText, { color: buttonPalette.buttonText }]}>Movimentar</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[
                        styles.editBtn,
                        {
                          backgroundColor: buttonPalette.buttonBackgroundSecondary,
                          borderColor: buttonPalette.buttonBorderSecondary,
                          borderWidth: 1,
                        },
                      ]}
                      onPress={() => openEdit({ inv, piRow })}
                      activeOpacity={0.75}
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={14} color={buttonPalette.buttonIconSecondary} />
                      <Text style={[styles.editBtnText, { color: buttonPalette.buttonTextSecondary }]}>Limites</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>

      </ScrollView>
      {/* Modal de movimentação */}
      <MovementModal
        visible={!!movRow}
        row={movRow}
        inventories={inventories}
        brandColors={brandColors}
        productInvStore={productInvStore}
        currentInventory={movInv}
        onOpenPurchase={openPurchaseFromStock}
        onOpenTransfer={openPurchaseFromStock}
        onClose={() => { setMovRow(null); setMovInv(null); }}
        onMoved={delta => {
          handleMoved(delta);
          setMovRow(null);
          setMovInv(null);
        }}
      />
      {/* Modal de edição de limites */}
      <EditStockModal
        visible={!!editRow}
        row={editRow}
        brandColors={brandColors}
        productInvStore={productInvStore}
        onClose={() => setEditRow(null)}
        onSaved={handleEditSaved}
      />
    </View>
  );
};

/* ─── estilos ───────────────────────────────────────────────────────── */

export default ProductStockForm;
