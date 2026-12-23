import { CircleAlert, IndianRupee } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import { PAYMENT_FREQUENCY_OPTIONS } from '@/features/properties/propertyConstants';
import {
  formatINR,
  formatMonthlyCost,
  getRecurringCostLines,
  hasBrokerageCharge,
  type CostSource,
} from '@/features/properties/costBreakdown';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface CostBreakdownCardProps {
  source: CostSource & {
    monthly_known_total: number;
    deposit_amount: number | null;
    one_time_charges: number | null;
    brokerage_amount: number | null;
    rent_negotiable: boolean;
    deposit_negotiable: boolean;
    payment_frequency: string;
    min_rental_months: number | null;
    max_rental_months: number | null;
    utilities_note: string | null;
    other_charges_note: string | null;
    electricity_billing: string;
  };
}

function CostRow({ label, amount, bold = false }: { label: string; amount: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <ZText variant={bold ? 'bodyMedium' : 'body'} muted={!bold} style={{ flex: 1 }}>
        {label}
      </ZText>
      <ZText variant={bold ? 'bodyMedium' : 'body'}>{amount}</ZText>
    </View>
  );
}

/**
 * Full transparent cost view for a listing: every known recurring charge
 * itemised, the known monthly total up front, plus deposit / one-time /
 * intermediary amounts declared by the owner. Nothing is hidden behind
 * a rent-only headline.
 */
export function CostBreakdownCard({ source }: CostBreakdownCardProps) {
  const { colors } = useTheme();
  const lines = getRecurringCostLines(source);
  const paymentLabel =
    PAYMENT_FREQUENCY_OPTIONS.find((option) => option.key === source.payment_frequency)?.label ??
    'Monthly';

  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <IndianRupee size={18} color={colors.primary} />
          <ZText variant="subheading">Costs, fully itemised</ZText>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
          <ZText variant="heading" color={colors.primary}>
            {formatMonthlyCost(source.monthly_known_total)}
          </ZText>
          <ZText variant="caption" muted>
            known monthly total
          </ZText>
        </View>

        {lines.map((line) => (
          <CostRow key={line.key} label={line.label} amount={formatINR(line.amount)} />
        ))}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <CostRow label="Known monthly total" amount={formatMonthlyCost(source.monthly_known_total)} bold />

        {source.deposit_amount != null ? (
          <CostRow
            label={`Security deposit${source.deposit_negotiable ? ' (negotiable)' : ''}`}
            amount={formatINR(source.deposit_amount)}
          />
        ) : null}
        {source.one_time_charges != null && Number(source.one_time_charges) > 0 ? (
          <CostRow label="One-time charges" amount={formatINR(source.one_time_charges)} />
        ) : null}

        {hasBrokerageCharge(source) ? (
          <View
            style={{
              flexDirection: 'row',
              gap: spacing.xs,
              padding: spacing.sm,
              borderRadius: 12,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.warning,
            }}
          >
            <CircleAlert size={18} color={colors.warning} />
            <ZText variant="caption" style={{ flex: 1 }}>
              {`This listing declares an intermediary charge of ${formatINR(source.brokerage_amount)}. ZONEST listings are otherwise broker-free — confirm any such charge directly with the owner before paying anything.`}
            </ZText>
          </View>
        ) : null}

        <View style={{ gap: 2, paddingTop: spacing.xs }}>
          <ZText variant="caption" muted>
            {`Payment frequency: ${paymentLabel}${source.rent_negotiable ? ' · Rent negotiable' : ''}`}
          </ZText>
          {source.min_rental_months != null || source.max_rental_months != null ? (
            <ZText variant="caption" muted>
              {`Stay duration: ${source.min_rental_months ?? 'any'}–${source.max_rental_months ?? 'any'} months`}
            </ZText>
          ) : null}
          {source.utilities_note ? (
            <ZText variant="caption" muted>
              {source.utilities_note}
            </ZText>
          ) : null}
          {source.other_charges_note ? (
            <ZText variant="caption" muted>
              {source.other_charges_note}
            </ZText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
