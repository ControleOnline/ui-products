import React from 'react';
import { Modal, ScrollView, Text, TouchableWithoutFeedback, View, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StockPrimaryButton, StockSecondaryButton } from './StockUi';
import styles from './stockUi.styles';
import { formatQuantity } from '../../domain/inventoryStock';
import { buildShipmentList } from '../../domain/fullSuggestion';

const COMPACT_BREAKPOINT = 768;

/**
 * "Gerar envio ao Full" conference (ui-products#77). The 18 → 20 transfer does not exist yet, so the sheet
 * only lists, prints and copies; nothing moves stock. When the balance transfer issue lands, this sheet
 * gets the "Confirmar envio" button.
 */
export default function FullShipmentSheet({ visible, rows, palette, onClose, onPrint, onCopy }) {
  const { width } = useWindowDimensions();
  const compact = width <= COMPACT_BREAKPOINT;
  const { items, units } = buildShipmentList(rows);
  const warning = palette.tones?.warning || palette.warning;
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.sheetBackdrop, !compact && styles.sheetBackdropCentered]}>
          <TouchableWithoutFeedback>
            <View
              style={[styles.sheet, !compact && styles.sheetCentered, { backgroundColor: palette.surface, maxHeight: '85%' }, !compact && { width: 520 }]}
              accessibilityViewIsModal
            >
              <Text style={[styles.sheetTitle, { color: palette.text }]} accessibilityRole="header">Envio ao Full</Text>
              <View style={[styles.cardMetaRow, { marginHorizontal: 16, borderLeftWidth: 3, borderLeftColor: warning, paddingLeft: 8, marginBottom: 8 }]}>
                <MaterialCommunityIcons name="information-outline" size={16} color={warning} />
                <Text style={[styles.alertText, { color: palette.text, flex: 1 }]}>
                  A transferência automática da loja para o Full ainda não está disponível. Imprima ou copie a lista
                  para separar os produtos; nada é movido no estoque.
                </Text>
              </View>
              <Text style={[styles.cardMeta, { color: palette.textSecondary, paddingHorizontal: 16 }]}>
                {formatQuantity(units)} un em {items.length} {items.length === 1 ? 'produto' : 'produtos'}
              </Text>
              <ScrollView style={{ marginTop: 8 }}>
                {items.length === 0 && (
                  <Text style={[styles.alertText, { color: palette.textSecondary, paddingHorizontal: 16 }]}>
                    Nenhum produto a enviar com os filtros atuais.
                  </Text>
                )}
                {items.map(row => (
                  <View key={row.key} style={[styles.sheetOption, { borderBottomWidth: 1, borderBottomColor: palette.border }]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.sheetOptionText, { color: palette.text }]} numberOfLines={2}>{row.productName}</Text>
                      {!!row.sku && <Text style={[styles.cardMeta, { color: palette.textSecondary }]}>SKU {row.sku}</Text>}
                    </View>
                    <Text style={[styles.cardNumber, { color: palette.text }]}>{formatQuantity(row.toSend)} un</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={[styles.selectionFooterRow, { padding: 16, justifyContent: 'flex-end' }]}>
                <StockSecondaryButton label="Fechar" onPress={onClose} palette={palette} />
                <StockSecondaryButton icon="content-copy" label="Copiar lista" onPress={onCopy} palette={palette} />
                <StockPrimaryButton icon="printer-outline" label="Imprimir lista" onPress={onPrint} disabled={items.length === 0} palette={palette} />
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}
