import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import styles from './stockUi.styles';
import { tt } from './i18n';

/**
 * White header of the stock screens: title, one context line (location, count) and the "?" button holding
 * the long explanation. The app layout does not draw the navigation title on web (desktop or phone), so
 * every stock screen passes its own `title` (Design/UX on ui-products#76).
 */
export const StockPageHeader = ({ title, context, help, palette, actions = null }) => {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <View style={{ backgroundColor: palette.surface }}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          {!!title && <Text style={[styles.headerTitle, { color: palette.text }]} accessibilityRole="header">{title}</Text>}
          {!!context && <Text style={[styles.headerContext, { color: palette.textSecondary }]}>{context}</Text>}
        </View>
        <View style={styles.headerActions}>
          {actions}
          {!!help && (
            <TouchableOpacity
              style={[styles.helpButton, { borderColor: palette.border }]}
              onPress={() => setHelpOpen(open => !open)}
              accessibilityRole="button"
              accessibilityLabel={tt('helpButton')}
              accessibilityState={{ expanded: helpOpen }}
            >
              <MaterialCommunityIcons name="help" size={16} color={palette.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      {helpOpen && !!help && <Text style={[styles.helpText, { color: palette.textSecondary }]}>{help}</Text>}
    </View>
  );
};

/** Main action of the screen: buttonBackground / buttonText tokens. */
export const StockPrimaryButton = ({ label, icon, onPress, palette, disabled = false, loading = false, style }) => (
  <TouchableOpacity
    style={[styles.primaryButton, { backgroundColor: palette.buttonBackground, opacity: disabled ? 0.5 : 1 }, style]}
    onPress={onPress}
    disabled={disabled || loading}
    accessibilityRole="button"
    accessibilityState={{ disabled: disabled || loading }}
  >
    {loading
      ? <ActivityIndicator size="small" color={palette.buttonText} />
      : !!icon && <MaterialCommunityIcons name={icon} size={18} color={palette.buttonText} />}
    <Text style={[styles.primaryButtonText, { color: palette.buttonText }]}>{label}</Text>
  </TouchableOpacity>
);

export const StockSecondaryButton = ({ label, icon, onPress, palette, accessibilityLabel, disabled = false }) => (
  <TouchableOpacity
    style={[styles.secondaryButton, { borderColor: palette.border, backgroundColor: palette.surface, opacity: disabled ? 0.5 : 1 }]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel || label}
    accessibilityState={{ disabled }}
  >
    {!!icon && <MaterialCommunityIcons name={icon} size={16} color={palette.text} />}
    {!!label && <Text style={[styles.secondaryButtonText, { color: palette.text }]}>{label}</Text>}
  </TouchableOpacity>
);

/** Badge always carries text (color is never the only signal); outline keeps CSS-variable colors safe. */
export const StockBadge = ({ label, tone = 'neutral', dashed = false, palette }) => {
  const color = palette.tones?.[tone] || palette.textSecondary;
  return (
    <View style={[styles.badge, { borderColor: color, borderStyle: dashed ? 'dashed' : 'solid', backgroundColor: palette.surface }]}>
      <Text style={[styles.badgeText, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
};

/** Error state: what happened, the next step, and the technical reason folded away. */
export const StockErrorAlert = ({ title, message, details, onRetry, palette }) => {
  const [showDetails, setShowDetails] = useState(false);
  const danger = palette.tones?.danger || palette.error;
  return (
    <View style={[styles.alert, { borderColor: danger, backgroundColor: palette.surface }]} accessibilityRole="alert">
      <View style={styles.alertTitleRow}>
        <MaterialCommunityIcons name="alert-circle-outline" size={20} color={danger} />
        <Text style={[styles.alertTitle, { color: palette.text }]}>{title}</Text>
      </View>
      {!!message && <Text style={[styles.alertText, { color: palette.textSecondary }]}>{message}</Text>}
      <View style={styles.alertActions}>
        {!!onRetry && <StockSecondaryButton label={tt('retry')} icon="refresh" onPress={onRetry} palette={palette} />}
        {!!details && (
          <TouchableOpacity onPress={() => setShowDetails(open => !open)} accessibilityRole="button" accessibilityState={{ expanded: showDetails }}>
            <Text style={[styles.linkText, { color: palette.textSecondary }]}>{tt('technicalDetails')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {showDetails && !!details && <Text style={[styles.alertDetails, { color: palette.textSecondary }]} selectable>{details}</Text>}
    </View>
  );
};

/** Short success message ("Local salvo."), gone after a few seconds. */
export const StockToast = ({ message, palette, onHide }) => {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => onHide?.(), 3500);
    return () => clearTimeout(timer);
  }, [message, onHide]);
  if (!message) return null;
  return (
    <View style={[styles.toast, { backgroundColor: palette.text }]} accessibilityLiveRegion="polite">
      <Text style={[styles.toastText, { color: palette.surface }]}>{message}</Text>
    </View>
  );
};

/**
 * "Carregando…" while the request runs, otherwise the API totalItems; nothing on error.
 * `singular`/`plural` are already translated unit words.
 */
export const formatCountLabel = ({ loading, error, total, singular, plural }) => {
  if (error) return '';
  if (loading) return tt('loading');
  const n = Number(total) || 0;
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? singular : plural}`;
};

/** Empty state: one sentence, the next step and, when there is one, the button that takes it. */
export const StockEmptyState = ({ icon = 'inbox-outline', title, message, actionLabel, onAction, palette }) => (
  <View style={[styles.alert, { borderColor: palette.border, backgroundColor: palette.surface, alignItems: 'center' }]}>
    <MaterialCommunityIcons name={icon} size={32} color={palette.textSecondary} />
    <Text style={[styles.alertTitle, { color: palette.text, flex: 0, textAlign: 'center' }]}>{title}</Text>
    {!!message && <Text style={[styles.alertText, { color: palette.textSecondary, textAlign: 'center' }]}>{message}</Text>}
    {!!actionLabel && !!onAction && <StockSecondaryButton label={actionLabel} onPress={onAction} palette={palette} />}
  </View>
);

/** True once a request has started and finished, so empty states never flash before the first load. */
export const useLoadedOnce = isLoading => {
  const startedRef = useRef(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  useEffect(() => {
    if (isLoading) startedRef.current = true;
    else if (startedRef.current) setLoadedOnce(true);
  }, [isLoading]);
  return loadedOnce;
};

// The empty/error card replaces the grid, so the screen shows a single empty state (prototype of
// ui-products#76). DefaultTable stays mounted (only hidden) because in autoMode it owns the request; the
// outer view keeps the flex space so footers below the grid stay at the bottom.
const GRID_AREA = { flex: 1 };
const GRID_HIDDEN = { flex: 1, display: 'none' };
export const StockGridArea = ({ hidden = false, children }) => (
  <View style={GRID_AREA}>
    <View style={hidden ? GRID_HIDDEN : GRID_AREA}>{children}</View>
  </View>
);
