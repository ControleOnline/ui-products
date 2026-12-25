import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useStore } from '@store';
import BalanceModalFrame from './BalanceModalFrame';
import styles from './balanceModals.styles';
import useStockPalette from './useStockPalette';
import { tt } from './i18n';
import {
  extractProduct,
  fetchPendingOrderStatus,
  fmtN,
  parseQuantity,
  resolveRowInventoryId,
} from './balanceModalHelpers';

// Operations of the Movimentar modal. Tones are theme tokens; Transferência stays on the brand color
// (the purple of the old screen is outside the palette, ui-products#76).
const MOVEMENT_OPS = [
  { key: 'in', labelKey: 'movementPurchase', icon: 'cart-arrow-down', tone: 'success' },
  { key: 'out', labelKey: 'movementLoss', icon: 'alert-circle-outline', tone: 'danger' },
  { key: 'transfer', labelKey: 'movementTransfer', icon: 'swap-horizontal-circle', tone: 'brand' },
];

const CONFIRM_KEYS = { in: 'goToPurchase', transfer: 'goToTransfer', out: 'confirm' };

/**
 * Movimentar modal of the Balances screen. Compra and Transferência open the purchase form with the product
 * pre-selected; Perda lowers the balance and records a loss order.
 */
export default function MovementModal({
  visible, row, productInvStore, currentInventory, onClose, onMoved, onOpenPurchase, onOpenTransfer,
}) {
  const palette = useStockPalette();
  const ordersStore = useStore('orders');
  const orderProductStore = useStore('order_products');
  const statusStore = useStore('status');
  const { currentCompany } = useStore('people').getters;

  const [op, setOp] = useState('in');
  const [qty, setQty] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const resetAndClose = () => {
    setOp('in'); setQty(''); setError(''); setSaving(false);
    onClose();
  };

  const productName = row ? (extractProduct(row.product).name || `#${row.id}`) : '';

  const formItem = suggestedQty => {
    const { id: prodId, name: prodName, type: prodType } = extractProduct(row?.product);
    return {
      piId: row?.id || null,
      productId: prodId ? String(prodId) : null,
      productName: prodName || tt('productFallback', { id: prodId }),
      productType: prodType || null,
      suggestedQty,
    };
  };

  const openPurchaseForm = () => {
    const invId = resolveRowInventoryId(row, currentInventory);
    const invName = currentInventory?.inventory || tt('locationFallback', { id: invId });
    const available = parseFloat(row?.available ?? 0);
    const minimum = parseFloat(row?.minimum ?? 0);
    const suggestedQty = Math.max(1, Math.ceil(minimum > available ? minimum - available : 1));
    const params = { items: [{ ...formItem(suggestedQty), inInventoryId: invId, inInventoryName: invName }] };
    if (!onOpenPurchase || !onOpenPurchase(params)) {
      setError(tt('openPurchaseError'));
      return;
    }
    resetAndClose();
  };

  const openTransferForm = () => {
    const invId = resolveRowInventoryId(row, currentInventory);
    const params = {
      mode: 'transfer',
      outInventoryId: invId,
      outInventoryName: currentInventory?.inventory || tt('locationFallback', { id: invId }),
      items: [formItem(1)],
    };
    if (!onOpenTransfer || !onOpenTransfer(params)) {
      setError(tt('openTransferError'));
      return;
    }
    resetAndClose();
  };

  /* Creates order + order_product so the loss is recorded in the backend. */
  const createLossOrder = async (prodId, outInventoryIri, amount) => {
    const statusIri = await fetchPendingOrderStatus(statusStore);
    const orderPayload = { orderType: 'loss', provider: `/people/${currentCompany.id}`, app: 'StockAdjustment' };
    if (statusIri) orderPayload.status = statusIri;
    const order = await ordersStore.actions.save(orderPayload);
    const itemPayload = { order: `/orders/${order.id}`, product: `/products/${prodId}`, quantity: amount };
    if (outInventoryIri) itemPayload.outInventory = outInventoryIri;
    await orderProductStore.actions.save(itemPayload);
  };

  const confirm = async () => {
    if (op === 'in') { openPurchaseForm(); return; }
    if (op === 'transfer') { openTransferForm(); return; }
    const amount = parseQuantity(qty);
    if (!amount || amount <= 0) { setError(tt('invalidQuantity')); return; }

    setSaving(true);
    setError('');
    try {
      const available = parseFloat(row?.available ?? 0);
      const { id: prodId } = extractProduct(row.product);
      const invIri = row._inventoryIRI || (currentInventory?.id ? `/inventories/${currentInventory.id}` : null);
      // Perda: lowers the available balance and records the loss order.
      if (row.id) {
        await productInvStore.actions.save({ id: row.id, available: Math.max(0, available - amount) });
      }
      await createLossOrder(prodId, invIri, amount);
      onMoved({ rowId: row.id, delta: -amount, op });
      resetAndClose();
    } catch (e) {
      setError(e?.response?.data?.['hydra:description'] || e?.message || tt('movementError'));
    } finally {
      setSaving(false);
    }
  };

  const danger = palette.tones.danger;
  const amount = parseQuantity(qty);

  return (
    <BalanceModalFrame
      visible={visible}
      title={tt('movementTitle')}
      subtitle={productName}
      error={error}
      palette={palette}
      onClose={resetAndClose}
      onConfirm={confirm}
      confirmLabel={tt(CONFIRM_KEYS[op])}
      saving={saving}
    >
      <View style={[styles.balanceRow, { backgroundColor: palette.background }]}>
        <Text style={[styles.balanceLabel, { color: palette.textSecondary }]}>{tt('currentBalance')}</Text>
        <Text style={[styles.balanceValue, { color: palette.text }]}>{fmtN(row?.available)}</Text>
      </View>

      <View style={styles.opsRow} accessibilityRole="radiogroup">
        {MOVEMENT_OPS.map(option => {
          const active = op === option.key;
          const color = palette.tones[option.tone];
          return (
            <TouchableOpacity
              key={option.key}
              style={[styles.opChip, { borderColor: active ? color : palette.border, backgroundColor: palette.surface }]}
              onPress={() => { setOp(option.key); setError(''); }}
              activeOpacity={0.75}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
            >
              <MaterialCommunityIcons name={option.icon} size={18} color={active ? color : palette.textSecondary} />
              <Text style={[styles.opLabel, { color: active ? color : palette.textSecondary }]}>{tt(option.labelKey)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Quantity only for Perda; Compra and Transferência continue in the purchase form. */}
      {op === 'out' && (
        <View style={styles.field}>
          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{tt('colQuantity')}</Text>
          <TextInput
            style={[styles.qtyInput, { borderColor: danger, color: danger, backgroundColor: palette.background }]}
            value={qty}
            onChangeText={value => { setQty(value); setError(''); }}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={palette.textSecondary}
            accessibilityLabel={tt('colQuantity')}
            selectTextOnFocus
          />
        </View>
      )}

      {op === 'transfer' && (
        <View style={[styles.infoBox, { backgroundColor: palette.background }]}>
          <MaterialCommunityIcons name="information-outline" size={14} color={palette.tones.brand} />
          <Text style={[styles.infoText, { color: palette.text }]}>{tt('transferInfo')}</Text>
        </View>
      )}

      {op === 'out' && amount > 0 && (
        <View style={[styles.infoBox, { backgroundColor: palette.background }]}>
          <MaterialCommunityIcons name="calculator-variant-outline" size={14} color={palette.textSecondary} />
          <Text style={[styles.infoText, { color: palette.text }]}>
            {`${fmtN(row?.available)} - ${fmtN(qty)} = ${fmtN(Math.max(0, parseFloat(row?.available ?? 0) - amount))}`}
          </Text>
        </View>
      )}
    </BalanceModalFrame>
  );
}
