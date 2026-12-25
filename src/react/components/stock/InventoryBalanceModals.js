import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { useStore } from '@store';
import AnimatedModal from '@controleonline/ui-common/src/react/components/AnimatedModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { movStyles, editStyles } from '../../pages/InventoryDetail.styles';

import {
  inlineStyle_238_68,
  inlineStyle_241_16,
  inlineStyle_250_56,
  inlineStyle_400_62,
  inlineStyle_403_16,
  inlineStyle_413_56,
} from '../../pages/InventoryDetail.styles';

// Movement and balance edit modals of the Balances screen, moved out of the page (ui-products#76).

/* ─── helpers ──────────────────────────────────────────────────────── */

const MOVEMENT_OPS = [
  { key: 'in',       label: 'Compra',        icon: 'cart-arrow-down',       color: '#16A34A', bg: '#F0FDF4' },
  { key: 'out',      label: 'Perda',         icon: 'alert-circle-outline',  color: '#DC2626', bg: '#FEF2F2' },
  { key: 'transfer', label: 'Transferência', icon: 'swap-horizontal-circle', color: '#7C3AED', bg: '#F5F3FF' },
];

const fmtN = v => {
  const n = parseFloat(String(v ?? 0).replace(',', '.'));
  return isNaN(n) ? '0' : n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
};

/* extrai id/nome/tipo/sku/descricao do campo product (IRI ou objeto) */
const extractProduct = p => {
  if (!p) return { id: null, name: null, type: null, sku: null, description: null };
  if (typeof p === 'object') {
    return {
      id:          p.id          || null,
      name:        p.product     || null,
      type:        p.type        || null,
      sku:         p.sku         || null,
      description: p.description || null,
    };
  }
  return { id: String(p).replace(/\D/g, '') || null, name: null, type: null, sku: null, description: null };
};

const iriToId = iri => {
  if (!iri) return null;
  const s = String(iri);
  const match = s.match(/\/(\d+)(?:\?.*)?$/);
  if (match?.[1]) return match[1];
  const digits = s.replace(/\D/g, '');
  return digits || null;
};



/* cache de status de order para evitar query repetida */
let _orderStatusIRI = null;

const fetchOrderStatus = async statusStore => {
  if (_orderStatusIRI) return _orderStatusIRI;
  const data = await statusStore.actions.getItems({ context: 'order', realStatus: 'pending' }).catch(() => []);
  const s = (data || [])[0];
  if (s?.id) { _orderStatusIRI = `/statuses/${s.id}`; return _orderStatusIRI; }
  return null;
};

/* ═══════════════════════════════════════════════════════════════════════
   Modal de Movimentação — definido fora para estabilidade de referência
   ═══════════════════════════════════════════════════════════════════════ */

export const MovementModal = ({
  visible,
  row,
  inventories: _inventories,
  brandColors: _brandColors,
  productInvStore,
  currentInventory,
  onClose,
  onMoved,
  onOpenPurchase,
  onOpenTransfer,
}) => {
  const ordersStore       = useStore('orders');
  const orderProductStore = useStore('order_products');
  const statusStore       = useStore('status');
  const peopleStore       = useStore('people');
  const { currentCompany } = peopleStore.getters;

  const [op, setOp]         = useState('in');
  const [qty, setQty]       = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const resetAndClose = () => {
    setOp('in'); setQty(''); setError(''); setSaving(false);
    onClose();
  };

  const productName = row ? (extractProduct(row.product).name || `#${row.id}`) : '';

  const openPurchaseForm = () => {
    const { id: prodId, name: prodName, type: prodType } = extractProduct(row?.product);
    const invId = row?._inventoryIRI
      ? String(iriToId(row._inventoryIRI))
      : currentInventory?.id ? String(currentInventory.id) : null;
    const invName = currentInventory?.inventory || `Local #${invId}`;
    const currentAvailable = parseFloat(row?.available ?? 0);
    const currentMinimum = parseFloat(row?.minimum ?? 0);
    const suggestedQty = Math.max(
      1,
      Math.ceil(
        currentMinimum > currentAvailable
          ? (currentMinimum - currentAvailable)
          : 1,
      ),
    );

    const params = {
      items: [{
        piId: row?.id || null,
        productId: prodId ? String(prodId) : null,
        productName: prodName || `Produto #${prodId}`,
        productType: prodType || null,
        suggestedQty,
        inInventoryId: invId,
        inInventoryName: invName,
      }],
    };

    if (!onOpenPurchase || !onOpenPurchase(params)) {
      setError('Não foi possível abrir a tela de compras.');
      return;
    }
    resetAndClose();
  };

  const openTransferForm = () => {
    const { id: prodId, name: prodName, type: prodType } = extractProduct(row?.product);
    const invId = row?._inventoryIRI
      ? String(iriToId(row._inventoryIRI))
      : currentInventory?.id ? String(currentInventory.id) : null;
    const invName = currentInventory?.inventory || `Local #${invId}`;

    const params = {
      mode: 'transfer',
      outInventoryId:   invId,
      outInventoryName: invName,
      items: [{
        piId:        row?.id || null,
        productId:   prodId ? String(prodId) : null,
        productName: prodName || `Produto #${prodId}`,
        productType: prodType || null,
        suggestedQty: 1,
      }],
    };

    if (!onOpenTransfer || !onOpenTransfer(params)) {
      setError('Não foi possível abrir a tela de transferências.');
      return;
    }
    resetAndClose();
  };

  /* cria order + order_product para registrar a movimentação no backend */
  const createOrderRecord = async (orderType, prodId, opInvIRI, opOutInvIRI) => {
    const statusIRI = await fetchOrderStatus(statusStore);
    const orderPayloadBase = {
      orderType,
      provider: `/people/${currentCompany.id}`,
      app: 'StockAdjustment',
    };
    if (statusIRI) orderPayloadBase.status = statusIRI;
    const order = await ordersStore.actions.save(orderPayloadBase);
    const opPayload = {
      order:    `/orders/${order.id}`,
      product:  `/products/${prodId}`,
      quantity: parseFloat(String(qty).replace(',', '.')),
    };
    if (opInvIRI)    opPayload.inInventory  = opInvIRI;
    if (opOutInvIRI) opPayload.outInventory = opOutInvIRI;
    await orderProductStore.actions.save(opPayload);
  };

  const confirm = async () => {
    if (op === 'in') {
      openPurchaseForm();
      return;
    }
    if (op === 'transfer') {
      openTransferForm();
      return;
    }
    const amount = parseFloat(String(qty).replace(',', '.'));
    if (!amount || amount <= 0) { setError('Informe uma quantidade válida'); return; }

    setSaving(true);
    setError('');
    try {
      const curAvail = parseFloat(row?.available ?? 0);
      const { id: prodId } = extractProduct(row.product);
      const invIRI = row._inventoryIRI || (currentInventory?.id ? `/inventories/${currentInventory.id}` : null);

      /* Saída (Perda): diminui disponível + registra */
      if (row.id) {
        await productInvStore.actions.save({ id: row.id, available: Math.max(0, curAvail - amount) });
      }
      await createOrderRecord('loss', prodId, null, invIRI);
      onMoved({ rowId: row.id, delta: -amount, op });

      resetAndClose();
    } catch (e) {
      setError(e?.response?.data?.['hydra:description'] || e?.message || 'Erro na movimentação');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal visible={visible} onRequestClose={resetAndClose} style={inlineStyle_238_68}>
      <View style={movStyles.container}>
        <View style={movStyles.header}>
          <View style={inlineStyle_241_16}>
            <Text style={movStyles.title}>Movimentação</Text>
            <Text style={movStyles.subtitle} numberOfLines={1}>{productName}</Text>
          </View>
          <TouchableOpacity onPress={resetAndClose} style={movStyles.closeBtn}>
            <MaterialCommunityIcons name="close" size={18} color="#64748B" />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" style={inlineStyle_250_56}>
          <View style={movStyles.body}>
            {!!error && (
              <View style={movStyles.errorBanner}>
                <MaterialCommunityIcons name="alert-circle-outline" size={15} color="#DC2626" />
                <Text style={movStyles.errorText}>{error}</Text>
              </View>
            )}

            {/* Saldo atual */}
            <View style={movStyles.balanceRow}>
              <Text style={movStyles.balanceLabel}>Saldo atual</Text>
              <Text style={movStyles.balanceValue}>{fmtN(row?.available)}</Text>
            </View>

            {/* Tipo de operação */}
            <View style={movStyles.opsRow}>
              {MOVEMENT_OPS.map(opt => {
                const active = op === opt.key;
                const handleOpPress = () => {
                  setOp(opt.key);
                  setError('');
                };
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[movStyles.opChip, active && { backgroundColor: opt.bg, borderColor: opt.color }]}
                    onPress={handleOpPress}
                    activeOpacity={0.75}
                  >
                    <MaterialCommunityIcons
                      name={opt.icon}
                      size={18}
                      color={active ? opt.color : '#94A3B8'}
                    />
                    <Text style={[movStyles.opLabel, active && { color: opt.color }]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quantidade (somente para Perda; Compra e Transferência redirecionam para outras telas) */}
            {op === 'out' && (
            <View style={movStyles.field}>
              <Text style={movStyles.fieldLabel}>Quantidade</Text>
              <TextInput
                style={[movStyles.qtyInput, { borderColor: '#DC2626', color: '#DC2626' }]}
                value={qty}
                onChangeText={v => { setQty(v); setError(''); }}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#CBD5E1"
                selectTextOnFocus
              />
            </View>
            )}

            {/* Info transferência */}
            {op === 'transfer' && (
              <View style={movStyles.previewBox}>
                <MaterialCommunityIcons name="information-outline" size={14} color="#7C3AED" />
                <Text style={[movStyles.previewText, { color: '#7C3AED' }]}>
                  Você será direcionado para o carrinho de transferências com este produto pré-selecionado.
                </Text>
              </View>
            )}

            {/* Prévia do resultado (somente para Perda) */}
            {op === 'out' && !!qty && parseFloat(qty) > 0 && (
              <View style={movStyles.previewBox}>
                <MaterialCommunityIcons name="calculator-variant-outline" size={14} color="#64748B" />
                <Text style={movStyles.previewText}>
                  {`${fmtN(row?.available)} - ${fmtN(qty)} = ${fmtN(Math.max(0, parseFloat(row?.available ?? 0) - parseFloat(qty)))}`}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>

        <View style={movStyles.footer}>
          <TouchableOpacity style={movStyles.cancelBtn} onPress={resetAndClose}>
            <Text style={movStyles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              movStyles.confirmBtn,
              op === 'in'       && { backgroundColor: '#16A34A' },
              op === 'out'      && { backgroundColor: '#DC2626' },
              op === 'transfer' && { backgroundColor: '#7C3AED' },
              saving && { opacity: 0.7 },
            ]}
            onPress={confirm}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={movStyles.confirmText}>
                  {op === 'in' ? 'Ir para Compra' : op === 'transfer' ? 'Ir para Transferência' : 'Confirmar'}
                </Text>
            }
          </TouchableOpacity>
        </View>
      </View>
    </AnimatedModal>
  );
};

/* ═══════════════════════════════════════════════════════════════════════
   Modal de Edição Direta dos Saldos (mínimo/máximo/disponível)
   ═══════════════════════════════════════════════════════════════════════ */

export const EditStockModal = ({ visible, row, brandColors, productInvStore, onClose, onSaved }) => {
  const [minimum, setMinimum]     = useState('');
  const [maximum, setMaximum]     = useState('');
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');

  const resetAndOpen = () => {
    setMinimum(String(row?.minimum ?? 0));
    setMaximum(String(row?.maximum ?? 0));
    setError('');
  };

  /* re-populate ao abrir */
  useEffect(() => { if (visible && row) resetAndOpen(); }, [visible, row?.id]);

  const save = async () => {
    setSaving(true); setError('');
    try {
      const payload = {
        minimum: parseFloat(String(minimum).replace(',', '.')) || 0,
        maximum: parseFloat(String(maximum).replace(',', '.')) || 0,
      };
      if (row.id) {
        payload.id = row.id;
      } else {
        payload.inventory = row._inventoryIRI;
        payload.product   = row._productIRI;
      }
      const saved = await productInvStore.actions.save(payload);
      onSaved(saved || { ...row, ...payload });
      onClose();
    } catch (e) {
      setError(e?.response?.data?.['hydra:description'] || e?.message || 'Erro ao salvar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedModal visible={visible} onRequestClose={onClose} style={inlineStyle_400_62}>
      <View style={editStyles.container}>
        <View style={editStyles.header}>
          <View style={inlineStyle_403_16}>
            <Text style={editStyles.title}>Editar Limites</Text>
            <Text style={editStyles.subtitle} numberOfLines={1}>
              {row ? (extractProduct(row.product).name || `#${row.id}`) : ''}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={editStyles.closeBtn}>
            <MaterialCommunityIcons name="close" size={18} color="#64748B" />
          </TouchableOpacity>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={inlineStyle_413_56}>
          <View style={editStyles.body}>
            {!!error && (
              <View style={editStyles.errorBanner}>
                <MaterialCommunityIcons name="alert-circle-outline" size={15} color="#DC2626" />
                <Text style={editStyles.errorText}>{error}</Text>
              </View>
            )}
            <View style={editStyles.fieldsRow}>
              <View style={editStyles.field}>
                <Text style={editStyles.label}>Mínimo</Text>
                <TextInput
                  style={editStyles.input}
                  value={minimum}
                  onChangeText={setMinimum}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  selectTextOnFocus
                />
              </View>
              <View style={editStyles.field}>
                <Text style={editStyles.label}>Máximo</Text>
                <TextInput
                  style={editStyles.input}
                  value={maximum}
                  onChangeText={setMaximum}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  selectTextOnFocus
                />
              </View>
            </View>
            <View style={editStyles.infoBox}>
              <MaterialCommunityIcons name="information-outline" size={14} color="#64748B" />
              <Text style={editStyles.infoText}>
                Vendas, pedidos e trânsito são atualizados automaticamente pelo sistema.
              </Text>
            </View>
          </View>
        </ScrollView>
        <View style={editStyles.footer}>
          <TouchableOpacity style={editStyles.cancelBtn} onPress={onClose}>
            <Text style={editStyles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[editStyles.saveBtn, { backgroundColor: brandColors?.primary }, saving && { opacity: 0.7 }]}
            onPress={save}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={editStyles.saveText}>Salvar</Text>
            }
          </TouchableOpacity>
        </View>
      </View>
    </AnimatedModal>
  );
};
