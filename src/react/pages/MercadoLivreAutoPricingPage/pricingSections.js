import React from 'react';
import { Text, View } from 'react-native';
import { formatMoney, formatPct } from '@controleonline/ui-products/src/react/domain/productCostBreakdown';
import { Card, Grid, Notice, NumberField, OptionsField, SwitchField, useAutoPricingForm } from './fields';
import styles from './styles';

const STRATEGY_OPTIONS = [
  { value: 'win', label: 'Ganhar' },
  { value: 'match', label: 'Empatar' },
  { value: 'profit', label: 'Otimizar lucro' },
];

export const PricingSection = () => {
  const { draft } = useAutoPricingForm();
  return (
    <>
      <Card
        testID="section-pricing"
        title="Preço automático"
        text="Nada de preço fixo: o preço automático trabalha sempre acima do preço mínimo."
      >
        <SwitchField path="enabled" label="Preço automático" help="Quando desligado, o sistema não altera o preço deste escopo." />
        <OptionsField
          path="strategy"
          label="Estratégia no catálogo"
          options={STRATEGY_OPTIONS}
          help="Ganhar: busca o preço para ganhar do Mercado Livre. Empatar: iguala o melhor concorrente. Otimizar lucro: fica mais caro que o catálogo e ignora a disputa."
        />
        {draft.strategy === 'profit' ? (
          <NumberField path="profitAbovePct" label="Quanto acima do catálogo" help="Percentual acima do preço do catálogo." />
        ) : null}
      </Card>
      <Card title="Fora do catálogo" text="Configuração separada: manter o preço mais alto, sem baixar.">
        <Grid>
          <SwitchField path="outsideCatalog.enabled" label="Preço automático fora do catálogo" />
          <NumberField path="outsideCatalog.abovePct" label="Acima da referência de mercado" />
          <SwitchField path="outsideCatalog.neverLower" label="Nunca baixar fora do catálogo" />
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
    <Card
      testID="section-cost"
      title="Custo e preço mínimo"
      text="Custo total = fornecedor + impostos + todas as taxas + frete + embalagem. Ele vale para margem, piso, preço mínimo e teto da queima Full."
    >
      <NumberField path="minMarginPct" label="Margem mínima sobre o custo total" help="Preço mínimo = custo total + margem mínima." />
      {scope === 'product' && composition ? (
        <>
          <View>
            <CompositionRow label="Fornecedor" value={composition.supplier} colors={colors} />
            <CompositionRow label="Impostos" value={composition.taxes} colors={colors} />
            <CompositionRow label="Taxas do Mercado Livre" value={composition.fees} colors={colors} />
            <CompositionRow label="Frete" value={composition.shipping} colors={colors} />
            <CompositionRow label="Embalagem" value={composition.packaging} colors={colors} />
            <CompositionRow label="Custo total" value={composition.total} colors={colors} strong />
          </View>
          {composition.proven ? null : (
            <Notice
              tone="warning"
              title="Custo estimado"
              text="Sem custo total comprovado, o custo estimado não libera preço abaixo do piso conhecido."
            />
          )}
          <PriceBar label="Custo total" value={composition.total} max={max} color={colors.textSecondary} colors={colors} />
          <PriceBar label="Preço mínimo" value={insights.minimumPrice} max={max} color={colors.warning} colors={colors} />
          <PriceBar label="Preço atual de venda" value={insights.currentPrice} max={max} color={colors.primary} colors={colors} />
        </>
      ) : null}
      {scope === 'product' && !composition ? (
        <Notice tone="info" text="A composição do custo aparece quando o produto tiver anúncio e custos calculados." />
      ) : null}
    </Card>
  );
};

const COMPETITION_STATUS = {
  winning: { tone: 'success', label: 'Ganhando' },
  competing: { tone: 'warning', label: 'Perdendo para concorrência' },
  sharing_first_place: { tone: 'info', label: 'Empatado em primeiro lugar' },
};

export const CompetitionSection = () => {
  const { scope, insights, draft, colors } = useAutoPricingForm();
  const competition = insights?.listing?.price_to_win || null;
  const status = COMPETITION_STATUS[competition?.status];
  return (
    <Card
      testID="section-competition"
      title="Concorrência"
      text="Aviso Perdendo para concorrência com o preço para ganhar informado pelo Mercado Livre."
    >
      <Grid>
        <SwitchField path="competition.alertEnabled" label="Mostrar aviso Perdendo para concorrência" />
        <SwitchField
          path="competition.autoAdjust"
          label="Ajustar automaticamente"
          help="O ajuste automático só acontece na estratégia Ganhar e nunca abaixo do preço mínimo."
        />
      </Grid>
      {draft.competition?.autoAdjust && draft.strategy !== 'win' ? (
        <Notice tone="info" text="O ajuste automático só vale com a estratégia Ganhar. Com a estratégia atual, o aviso aparece sem alterar o preço." />
      ) : null}
      {scope === 'product' ? (
        status ? (
          <Notice
            tone={status.tone}
            title={status.label}
            text={`Preço para ganhar: ${formatMoney(competition.price_to_win)}${
              insights?.minimumPrice && Number(competition.price_to_win) < insights.minimumPrice
                ? ' · abaixo do preço mínimo, o sistema não acompanha.'
                : ''
            }`}
          />
        ) : (
          <Notice tone="info" text="Ainda sem leitura do Perdendo para concorrência para este anúncio." />
        )
      ) : null}
      {scope === 'product' && insights?.composition ? (
        <Text style={[styles.cardText, { color: colors.textSecondary }]}>{`Margem atual: ${formatPct(insights.listing?.margin_pct)}`}</Text>
      ) : null}
    </Card>
  );
};
