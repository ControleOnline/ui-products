import React from 'react';
import { Text, View } from 'react-native';
import { formatMoney, formatPct } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { Card, Grid, Notice, NumberField, OptionsField, SwitchField, useAutoPricingForm } from './fields';
import { tt } from './i18n';
import styles from './styles';

const strategyOptions = () => [
  { value: 'win', label: tt('strategyWin') },
  { value: 'match', label: tt('strategyMatch') },
  { value: 'profit', label: tt('strategyProfit') },
];

export const PricingSection = () => {
  const { draft } = useAutoPricingForm();
  return (
    <>
      <Card testID="section-pricing" title={tt('sectionPricing')} text={tt('pricingIntro')}>
        <SwitchField path="enabled" label={tt('enabled')} help={tt('enabledHelp')} />
        <OptionsField path="strategy" label={tt('strategy')} options={strategyOptions()} help={tt('strategyHelp')} />
        {draft.strategy === 'profit' ? (
          <NumberField path="profitAbovePct" label={tt('profitAbovePct')} help={tt('profitAbovePctHelp')} />
        ) : null}
      </Card>
      <Card title={tt('outsideCatalogTitle')} text={tt('outsideCatalogIntro')}>
        <Grid>
          <SwitchField path="outsideCatalog.enabled" label={tt('outsideCatalogEnabled')} />
          <NumberField path="outsideCatalog.abovePct" label={tt('outsideCatalogAbovePct')} />
          <SwitchField path="outsideCatalog.neverLower" label={tt('outsideCatalogNeverLower')} />
        </Grid>
      </Card>
    </>
  );
};

const CompositionRow = ({ label, value, colors, strong }) => (
  <View style={[styles.row, strong && { borderTopWidth: 1, borderColor: colors.border }]}>
    <Text style={[styles.cardText, { color: colors.text, fontWeight: strong ? '700' : '400' }]}>{label}</Text>
    <Text style={[styles.cardText, { color: colors.text, fontWeight: strong ? '700' : '600' }]}>{formatMoney(value)}</Text>
  </View>
);

const PriceBar = ({ label, value, max, color, colors }) => (
  <View style={{ gap: 4 }}>
    <View style={styles.row}>
      <Text style={[styles.cardText, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.cardText, { color: colors.text, fontWeight: '700' }]}>{formatMoney(value)}</Text>
    </View>
    <View style={[styles.barTrack, { backgroundColor: colors.background }]}>
      <View style={[styles.barFill, { backgroundColor: color, width: `${max > 0 && value ? Math.min(100, (value / max) * 100) : 0}%` }]} />
    </View>
  </View>
);

export const CostSection = () => {
  const { scope, insights, colors } = useAutoPricingForm();
  const composition = insights?.composition;
  const max = Math.max(composition?.total || 0, insights?.minimumPrice || 0, insights?.currentPrice || 0);
  return (
    <Card testID="section-cost" title={tt('sectionCost')} text={tt('costIntro')}>
      <NumberField path="minMarginPct" label={tt('minMarginPct')} help={tt('minMarginPctHelp')} />
      {scope === 'product' && composition ? (
        <>
          <View>
            <CompositionRow label={tt('costSupplier')} value={composition.supplier} colors={colors} />
            <CompositionRow label={tt('costTaxes')} value={composition.taxes} colors={colors} />
            <CompositionRow label={tt('costFees')} value={composition.fees} colors={colors} />
            <CompositionRow label={tt('costShipping')} value={composition.shipping} colors={colors} />
            <CompositionRow label={tt('costPackaging')} value={composition.packaging} colors={colors} />
            <CompositionRow label={tt('totalCost')} value={composition.total} colors={colors} strong />
          </View>
          {composition.proven ? null : (
            <Notice tone="warning" title={tt('costEstimatedTitle')} text={tt('costEstimatedText')} />
          )}
          <PriceBar label={tt('totalCost')} value={composition.total} max={max} color={colors.textSecondary} colors={colors} />
          <PriceBar label={tt('minimumPrice')} value={insights.minimumPrice} max={max} color={colors.warning} colors={colors} />
          <PriceBar label={tt('currentPrice')} value={insights.currentPrice} max={max} color={colors.primary} colors={colors} />
        </>
      ) : null}
      {scope === 'product' && !composition ? <Notice tone="info" text={tt('costUnavailable')} /> : null}
    </Card>
  );
};

const COMPETITION_STATUS = {
  winning: { tone: 'success', label: 'competitionWinning' },
  competing: { tone: 'warning', label: 'competitionLosing' },
  sharing_first_place: { tone: 'info', label: 'competitionSharing' },
};

export const CompetitionSection = () => {
  const { scope, insights, draft, colors } = useAutoPricingForm();
  const competition = insights?.listing?.price_to_win || null;
  const status = COMPETITION_STATUS[competition?.status];
  const belowMinimum =
    insights?.minimumPrice && Number(competition?.price_to_win) < insights.minimumPrice;
  return (
    <Card testID="section-competition" title={tt('sectionCompetition')} text={tt('competitionIntro')}>
      <Grid>
        <SwitchField path="competition.alertEnabled" label={tt('competitionAlert')} />
        <SwitchField path="competition.autoAdjust" label={tt('competitionAutoAdjust')} help={tt('competitionAutoAdjustHelp')} />
      </Grid>
      {draft.competition?.autoAdjust && draft.strategy !== 'win' ? (
        <Notice tone="info" text={tt('competitionOnlyWin')} />
      ) : null}
      {scope === 'product' ? (
        status ? (
          <Notice
            tone={status.tone}
            title={tt(status.label)}
            text={`${tt('priceToWin')}: ${formatMoney(competition.price_to_win)}${belowMinimum ? ` · ${tt('priceToWinBelowMinimum')}` : ''}`}
          />
        ) : (
          <Notice tone="info" text={tt('competitionNoData')} />
        )
      ) : null}
      {scope === 'product' && insights?.composition ? (
        <Text style={[styles.cardText, { color: colors.textSecondary }]}>
          {`${tt('currentMargin')}: ${formatPct(insights.listing?.margin_pct)}`}
        </Text>
      ) : null}
    </Card>
  );
};
