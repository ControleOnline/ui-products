import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@store';
import StateStore from '@controleonline/ui-common/src/react/components/StateStore';
import { useMessage } from '@controleonline/ui-common/src/react/components/MessageService';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { colors as baseColors } from '@controleonline/ui-layout/src/styles/colors';
import { normalizeSettings } from '@controleonline/ui-products/src/react/domain/mercadoLivreAutoPricing';
import { AutoPricingFormContext, Notice } from './fields';
import { CompetitionSection, CostSection, PricingSection } from './pricingSections';
import { AdsSection, FullBurnSection, MovementsSection, PromotionsSection } from './promoSections';
import ProductSummary from './ProductSummary';
import useAutoPricingSettings from './useAutoPricingSettings';
import useProductPricingInsights from './useProductPricingInsights';
import { resolveScreenPalette, tt, useTranslationsRefresh } from './i18n';
import styles from './styles';

// "Preço automático" screen for Mercado Livre (ui-products#57): company defaults and per product overrides
// (inherit field by field). Desktop shows a side menu; mobile shows scrollable tabs.
const SECTIONS = [
  { key: 'pricing', label: 'sectionPricing', Component: PricingSection },
  { key: 'cost', label: 'sectionCost', Component: CostSection },
  { key: 'promotions', label: 'sectionPromotions', Component: PromotionsSection },
  { key: 'fullBurn', label: 'sectionFullBurn', Component: FullBurnSection },
  { key: 'ads', label: 'sectionAds', Component: AdsSection },
  { key: 'competition', label: 'sectionCompetition', Component: CompetitionSection },
  { key: 'movements', label: 'sectionMovements', Component: MovementsSection, productOnly: true },
];

const normalizeId = value => String(value || '').replace(/\D+/g, '') || null;

const sectionSummary = (sectionKey, draft, colors) => {
  const onOff = value => (value ? tt('on') : tt('off'));
  const pct = value => `${String(value ?? '').replace('.', ',')}%`;
  switch (sectionKey) {
    case 'pricing': {
      const strategy = { win: tt('strategyWin'), match: tt('strategyMatch'), profit: tt('strategyProfit') }[draft.strategy];
      return strategy ? `${onOff(draft.enabled)} · ${strategy}` : onOff(draft.enabled);
    }
    case 'cost':
      return `${tt('minMarginPct')} ${pct(draft.minMarginPct)}`;
    case 'promotions':
      return onOff(draft.promotions?.pilot);
    case 'fullBurn':
      return `${tt('ceilingBelowCost')} ${pct(draft.fullBurn?.ceilingBelowCostPct)}`;
    case 'ads':
      return onOff(draft.ads?.enabled);
    case 'competition':
      return onOff(draft.competition?.alertEnabled);
    default:
      return null;
  }
};

const SectionNav = ({ sections, active, onSelect, wide, colors, draft }) => (
  <ScrollView
    horizontal={!wide}
    showsHorizontalScrollIndicator={false}
    style={[
      wide ? styles.sidebar : { flexGrow: 0, flexShrink: 0 },
      wide && [styles.navPanel, { backgroundColor: colors.surface, borderColor: colors.border }],
    ]}
    contentContainerStyle={wide ? { gap: 4 } : styles.tabsCompact}
    accessibilityRole="tablist"
  >
    {sections.map(section => {
      const selected = section.key === active;
      const summary = wide && draft ? sectionSummary(section.key, draft, colors) : null;
      return (
        <TouchableOpacity
          key={section.key}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          onPress={() => onSelect(section.key)}
          style={[
            styles.navItem,
            !wide && styles.navItemCompact,
            {
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : wide ? 'transparent' : colors.surface,
            },
          ]}
        >
          <Text style={[styles.navText, { color: selected ? colors.onPrimary : colors.text }]}>{tt(section.label)}</Text>
          {summary ? (
            <Text style={[styles.navSummary, { color: selected ? colors.onPrimary : colors.textSecondary }]}>{summary}</Text>
          ) : null}
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

const ScopeSwitch = ({ scope, onChange, colors }) => (
  <View style={[styles.segment, { borderColor: colors.border }]} accessibilityRole="tablist">
    {[
      { key: 'company', label: tt('scopeCompany') },
      { key: 'product', label: tt('scopeProduct') },
    ].map(item => {
      const selected = item.key === scope;
      return (
        <TouchableOpacity
          key={item.key}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          onPress={() => onChange(item.key)}
          style={[styles.segmentItem, { backgroundColor: selected ? colors.primary : colors.surface }]}
        >
          <Text style={[styles.segmentText, { color: selected ? colors.onPrimary : colors.text }]}>{item.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const SaveBar = ({ changes, saving, saveError, hasErrors, onDiscard, onSave, colors }) => (
  <View testID="save-bar" style={[styles.saveBar, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}>
    <Text style={[styles.saveBarText, { color: saveError || hasErrors ? colors.error : colors.text }]}>
      {saveError
        ? `${tt('saveError')} ${saveError}`
        : hasErrors
          ? tt('fixErrors')
          : `${changes} ${changes === 1 ? tt('unsavedOne') : tt('unsavedMany')}`}
    </Text>
    <View style={styles.saveBarActions}>
      <TouchableOpacity accessibilityRole="button" onPress={onDiscard} disabled={saving} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
        <Text style={[styles.buttonText, { color: colors.text }]}>{tt('discard')}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onSave}
        disabled={saving || hasErrors}
        style={[styles.button, { backgroundColor: colors.primary, opacity: saving || hasErrors ? 0.6 : 1 }]}
      >
        <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{saving ? tt('saving') : tt('save')}</Text>
      </TouchableOpacity>
    </View>
  </View>
);

export default function MercadoLivreAutoPricingPage({ route, navigation }) {
  useTranslationsRefresh();
  const productId = normalizeId(route?.params?.ProductId);
  const { showSuccess } = useMessage() || {};
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const themeStore = useStore('theme');
  const { colors: themeColors } = themeStore?.getters || {};
  const { currentCompany } = useStore('people')?.getters || {};
  // Not memoized: on web the theme colors are CSS variables resolved from :root for contrast, so every render
  // re-reads them (a memo computed before the variables are set would keep the unreadable fallback).
  const mergedThemeColors = { ...themeColors, ...(currentCompany?.theme?.colors || {}) };
  const colors = resolveScreenPalette(mergedThemeColors, resolveThemePalette(mergedThemeColors, baseColors));

  const [scope, setScope] = useState(productId ? 'product' : 'company');
  const [active, setActive] = useState('pricing');
  const settings = useAutoPricingSettings({ scope, productId });
  const productData = useProductPricingInsights({ productId, draft: settings.draft });

  const sections = SECTIONS.filter(section => !section.productOnly || scope === 'product');
  const current = sections.find(section => section.key === active) || sections[0];
  const hasErrors = Object.keys(settings.errors).length > 0;

  const handleSave = useCallback(async () => {
    if (await settings.save()) showSuccess?.(tt('saved'));
  }, [settings, showSuccess]);

  const handleScope = useCallback(
    next => {
      if (next === scope) return;
      settings.discard();
      setScope(next);
    },
    [scope, settings],
  );

  const context = useMemo(
    () => ({ ...settings, scope, colors, insights: scope === 'product' ? productData.insights : null }),
    [settings, scope, colors, productData.insights],
  );

  const renderBody = () => {
    if (settings.status === 'loading') {
      return (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.cardText, { color: colors.textSecondary }]}>{tt('loading')}</Text>
        </View>
      );
    }
    if (settings.status === 'error' || settings.status === 'no-company') {
      return (
        <View style={styles.centered}>
          <Text style={[styles.cardText, { color: colors.error }]}>
            {settings.status === 'no-company' ? tt('selectCompany') : tt('loadError')}
          </Text>
          {settings.status === 'error' ? (
            <TouchableOpacity accessibilityRole="button" onPress={settings.reload} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>{tt('retry')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }
    const Section = current.Component;
    return (
      <View style={[styles.body, !wide && styles.bodyCompact]}>
        <SectionNav
          sections={sections}
          active={current.key}
          onSelect={setActive}
          wide={wide}
          colors={colors}
          draft={normalizeSettings(settings.draft)}
        />
        <ScrollView style={styles.content} contentContainerStyle={[styles.contentBody, wide && { paddingHorizontal: 0 }]}>
          {scope === 'company' ? (
            <Notice tone="info" text={tt('companyScopeNote')} />
          ) : null}
          <Section />
        </ScrollView>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['left', 'right']}>
      <AutoPricingFormContext.Provider value={context}>
        <View style={styles.page} testID="ml-auto-pricing-page">
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{tt('title')}</Text>
              <View style={[styles.badge, { backgroundColor: colors.badge }]}>
                <Text style={[styles.badgeText, { color: colors.onBadge }]}>{tt('mercadoLivre')}</Text>
              </View>
            </View>
            {productId ? <ScopeSwitch scope={scope} onChange={handleScope} colors={colors} /> : null}
          </View>
          {scope === 'product' ? (
            <ProductSummary
              status={productData.status}
              product={productData.product}
              insights={productData.insights}
              colors={colors}
              onRetry={productData.reload}
              onLinkListing={() => navigation?.navigate?.('ProductDetails', { ProductId: productId })}
            />
          ) : null}
          {renderBody()}
          {settings.changes > 0 || settings.saveError ? (
            <SaveBar
              changes={settings.changes}
              saving={settings.saving}
              saveError={settings.saveError}
              hasErrors={hasErrors}
              onDiscard={settings.discard}
              onSave={handleSave}
              colors={colors}
            />
          ) : null}
        </View>
      </AutoPricingFormContext.Provider>
      <StateStore stores={['configs']} />
    </SafeAreaView>
  );
}
