import React, { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BalanceModalFrame from './BalanceModalFrame';
import styles from './balanceModals.styles';
import useStockPalette from './useStockPalette';
import { tt } from './i18n';
import { extractProduct, parseQuantity } from './balanceModalHelpers';

const LimitField = ({ label, value, onChange, palette }) => (
  <View style={styles.fieldFlex}>
    <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{label}</Text>
    <TextInput
      style={[styles.limitInput, { borderColor: palette.border, color: palette.text, backgroundColor: palette.background }]}
      value={value}
      onChangeText={onChange}
      keyboardType="numeric"
      placeholder="0"
      placeholderTextColor={palette.textSecondary}
      accessibilityLabel={label}
      selectTextOnFocus
    />
  </View>
);

/** Editar saldo modal: minimum and maximum of one product in the location (the other numbers are automatic). */
export default function EditStockModal({ visible, row, productInvStore, onClose, onSaved }) {
  const palette = useStockPalette();
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Re-populate every time the modal opens for a row.
  useEffect(() => {
    if (!visible || !row) return;
    setMinimum(String(row?.minimum ?? 0));
    setMaximum(String(row?.maximum ?? 0));
    setError('');
  }, [visible, row?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true); setError('');
    try {
      const payload = { minimum: parseQuantity(minimum) || 0, maximum: parseQuantity(maximum) || 0 };
      if (row.id) {
        payload.id = row.id;
      } else {
        payload.inventory = row._inventoryIRI;
        payload.product = row._productIRI;
      }
      const saved = await productInvStore.actions.save(payload);
      onSaved(saved || { ...row, ...payload });
      onClose();
    } catch (e) {
      setError(e?.response?.data?.['hydra:description'] || e?.message || tt('saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BalanceModalFrame
      visible={visible}
      title={tt('editLimitsTitle')}
      subtitle={row ? (extractProduct(row.product).name || `#${row.id}`) : ''}
      error={error}
      palette={palette}
      onClose={onClose}
      onConfirm={save}
      confirmLabel={tt('save')}
      saving={saving}
    >
      <View style={styles.fieldsRow}>
        <LimitField label={tt('colMinimum')} value={minimum} onChange={setMinimum} palette={palette} />
        <LimitField label={tt('colMaximum')} value={maximum} onChange={setMaximum} palette={palette} />
      </View>
      <View style={[styles.infoBox, { backgroundColor: palette.background }]}>
        <MaterialCommunityIcons name="information-outline" size={14} color={palette.textSecondary} />
        <Text style={[styles.infoText, { color: palette.textSecondary }]}>{tt('editLimitsInfo')}</Text>
      </View>
    </BalanceModalFrame>
  );
}
