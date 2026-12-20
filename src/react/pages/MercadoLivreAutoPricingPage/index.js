import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@store';
import StateStore from '@controleonline/ui-common/src/react/components/StateStore';
import { useMessage } from '@controleonline/ui-common/src/react/components/MessageService';
import { resolveThemePalette } from '@controleonline/ui-layout/src/styles/branding';
import { AutoPricingFormContext, Notice } from './fields';
import { CompetitionSection, CostSection, PricingSection } from './pricingSections';
import { AdsSection, FullBurnSection, MovementsSection, PromotionsSection } from './promoSections';
import ProductSummary from './ProductSummary';
import useAutoPricingSettings from './useAutoPricingSettings';
import useProductPricingInsights from './useProductPricingInsights';
import styles, { ML_BADGE } from './styles';

// "Preço automático" screen for Mercado Livre (ui-products#57): company defaults and per product overrides
// (inherit field by field). Desktop shows a side menu; mobile shows scrollable tabs.
const SECTIONS = [
  { key: 'pricing', label: 'Preço automático', Component: PricingSection },
  { key: 'cost', label: 'Custo e preço mínimo', Component: CostSection },
  { key: 'promotions', label: 'Promoções', Component: PromotionsSection },
  { key: 'fullBurn', label: 'Queima Full', Component: FullBurnSection },
  { key: 'ads', label: 'Mercado Livre Ads', Component: AdsSection },
  { key: 'competition', label: 'Concorrência', Component: CompetitionSection },
  { key: 'movements', label: 'Movimentos', Component: MovementsSection, productOnly: true },
];

const normalizeId = value => String(value || '').replace(/\D+/g, '') || null;

const SectionNav = ({ sections, active, onSelect, wide, colors }) => (
  <ScrollView
    horizontal={!wide}
    showsHorizontalScrollIndicator={false}
    style={wide ? styles.sidebar : { flexGrow: 0 }}
    contentContainerStyle={wide ? { gap: 4 } : styles.tabsCompact}
    accessibilityRole="tablist"
  >
    {sections.map(section => {
      const selected = section.key === active;
      return (
        <TouchableOpacity
          key={section.key}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          onPress={() => onSelect(section.key)}
          style={[
            styles.navItem,
            !wide && styles.navItemCompact,
            { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' },
          ]}
        >
          <Text style={[styles.navText, { color: selected ? colors.white : colors.text }]}>{section.label}</Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

const ScopeSwitch = ({ scope, onChange, colors }) => (
  <View style={[styles.segment, { borderColor: colors.border }]} accessibilityRole="tablist">
    {[
      { key: 'company', label: 'Padrão da empresa' },
      { key: 'product', label: 'Por produto' },
    ].map(item => {
      const selected = item.key === scope;
      return (
        <TouchableOpacity
          key={item.key}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          onPress={() => onChange(item.key)}
          style={[styles.segmentItem, { backgroundColor: selected ? colors.primary : colors.white }]}
        >
          <Text style={[styles.segmentText, { color: selected ? colors.white : colors.text }]}>{item.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const SaveBar = ({ changes, saving, saveError, hasErrors, onDiscard, onSave, colors }) => (
  <View testID="save-bar" style={[styles.saveBar, { backgroundColor: colors.text }]}>
    <Text style={[styles.saveBarText, { color: colors.white }]}>
      {saveError
        ? `Não foi possível salvar. Suas alterações foram mantidas. ${saveError}`
        : hasErrors
          ? 'Corrija os campos destacados para salvar.'
          : `${changes} ${changes === 1 ? 'alteração não salva' : 'alterações não salvas'}`}
    </Text>
    <View style={styles.saveBarActions}>
      <TouchableOpacity accessibilityRole="button" onPress={onDiscard} disabled={saving} style={[styles.button, { borderWidth: 1, borderColor: colors.white }]}>
        <Text style={[styles.buttonText, { color: colors.white }]}>Descartar</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onSave}
        disabled={saving || hasErrors}
        style={[styles.button, { backgroundColor: colors.primary, opacity: saving || hasErrors ? 0.6 : 1 }]}
      >
        <Text style={[styles.buttonText, { color: colors.white }]}>{saving ? 'Salvando...' : 'Salvar'}</Text>
      </TouchableOpacity>
    </View>
  </View>
);

export default function MercadoLivreAutoPricingPage({ route, navigation }) {
  const productId = normalizeId(route?.params?.ProductId);
  const { showSuccess } = useMessage() || {};
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const themeStore = useStore('theme');
  const colors = useMemo(() => resolveThemePalette(themeStore?.getters?.theme), [themeStore?.getters?.theme]);

  const [scope, setScope] = useState(productId ? 'product' : 'company');
  const [active, setActive] = useState('pricing');
  const settings = useAutoPricingSettings({ scope, productId });
  const productData = useProductPricingInsights({ productId, draft: settings.draft });

  const sections = SECTIONS.filter(section => !section.productOnly || scope === 'product');
  const current = sections.find(section => section.key === active) || sections[0];
  const hasErrors = Object.keys(settings.errors).length > 0;

  const handleSave = useCallback(async () => {
    if (await settings.save()) showSuccess?.('Configuração salva.');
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
          <Text style={[styles.cardText, { color: colors.textSecondary }]}>Carregando configuração...</Text>
        </View>
      );
    }
    if (settings.status === 'error' || settings.status === 'no-company') {
      return (
        <View style={styles.centered}>
          <Text style={[styles.cardText, { color: colors.error }]}>
            {settings.status === 'no-company' ? 'Selecione uma empresa.' : 'Não foi possível carregar a configuração.'}
          </Text>
          {settings.status === 'error' ? (
            <TouchableOpacity accessibilityRole="button" onPress={settings.reload} style={[styles.button, { borderWidth: 1, borderColor: colors.border }]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>Tentar de novo</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }
    const Section = current.Component;
    return (
      <View style={[styles.body, !wide && styles.bodyCompact]}>
        <SectionNav sections={sections} active={current.key} onSelect={setActive} wide={wide} colors={colors} />
        <ScrollView style={styles.content} contentContainerStyle={[styles.contentBody, wide && { paddingHorizontal: 0 }]}>
          {scope === 'company' ? (
            <Notice tone="info" text="Estes valores valem para todos os produtos que não tiverem configuração própria." />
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
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Preço automático</Text>
              <View style={[styles.badge, { backgroundColor: ML_BADGE.background }]}>
                <Text style={[styles.badgeText, { color: ML_BADGE.text }]}>Mercado Livre</Text>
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
