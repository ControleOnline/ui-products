import React from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AnimatedModal from '@controleonline/ui-common/src/react/components/AnimatedModal';
import styles from './balanceModals.styles';
import { tt } from './i18n';

/**
 * Bottom-sheet frame shared by the Movimentar and Editar saldo modals (ui-products#76): title, product name,
 * error banner, scrollable body and the Cancelar / main action footer. Colors are theme tokens only; the main
 * action uses buttonBackground / buttonText like every primary button of the stock screens.
 */
export default function BalanceModalFrame({
  visible, title, subtitle, error, palette, onClose, onConfirm, confirmLabel, saving = false, children,
}) {
  const danger = palette.tones?.danger || palette.error;
  return (
    <AnimatedModal visible={visible} onRequestClose={onClose} style={styles.modal}>
      <View style={[styles.container, { backgroundColor: palette.surface }]}>
        <View style={[styles.header, { borderBottomColor: palette.border }]}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">{title}</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]} numberOfLines={1}>{subtitle}</Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: palette.background }]}
            accessibilityRole="button"
            accessibilityLabel={tt('close')}
          >
            <MaterialCommunityIcons name="close" size={18} color={palette.textSecondary} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
          <View style={styles.body}>
            {!!error && (
              <View style={[styles.errorBanner, { borderColor: danger, backgroundColor: palette.surface }]} accessibilityRole="alert">
                <MaterialCommunityIcons name="alert-circle-outline" size={15} color={danger} />
                <Text style={[styles.errorText, { color: danger }]}>{error}</Text>
              </View>
            )}
            {children}
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: palette.border }]}>
          <TouchableOpacity style={[styles.cancelBtn, { borderColor: palette.border }]} onPress={onClose} accessibilityRole="button">
            <Text style={[styles.cancelText, { color: palette.textSecondary }]}>{tt('cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: palette.buttonBackground }, saving && styles.busy]}
            onPress={onConfirm}
            disabled={saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
          >
            {saving
              ? <ActivityIndicator size="small" color={palette.buttonText} />
              : <Text style={[styles.confirmText, { color: palette.buttonText }]}>{confirmLabel}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </AnimatedModal>
  );
}
