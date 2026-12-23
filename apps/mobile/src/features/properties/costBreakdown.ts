// Transparent cost maths for listings. The DB stores every recurring
// charge separately and maintains `monthly_known_total` as a generated
// column; these helpers mirror that formula in TypeScript for drafts
// (not yet saved) and for display. A listing must never be presented
// as rent-only when known mandatory recurring costs exist.

export interface CostLine {
  key: string;
  label: string;
  amount: number;
}

export interface CostSource {
  rent_monthly: number;
  maintenance_monthly: number | null;
  electricity_monthly: number | null;
  water_monthly: number | null;
  internet_monthly: number | null;
  other_recurring_monthly: number | null;
  deposit_amount: number | null;
  one_time_charges: number | null;
  brokerage_amount: number | null;
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0;
  const parsed = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getKnownMonthlyTotal(source: CostSource): number {
  return (
    num(source.rent_monthly) +
    num(source.maintenance_monthly) +
    num(source.electricity_monthly) +
    num(source.water_monthly) +
    num(source.internet_monthly) +
    num(source.other_recurring_monthly)
  );
}

export function getRecurringCostLines(source: CostSource): CostLine[] {
  const lines: CostLine[] = [{ key: 'rent', label: 'Monthly rent', amount: num(source.rent_monthly) }];
  const optional: [string, string, number | null | undefined][] = [
    ['maintenance', 'Maintenance', source.maintenance_monthly],
    ['electricity', 'Electricity (owner-estimated)', source.electricity_monthly],
    ['water', 'Water', source.water_monthly],
    ['internet', 'Internet', source.internet_monthly],
    ['other', 'Other recurring charges', source.other_recurring_monthly],
  ];
  for (const [key, label, value] of optional) {
    if (value != null) lines.push({ key, label, amount: num(value) });
  }
  return lines;
}

export function getAdditionalRecurringTotal(source: CostSource): number {
  return getKnownMonthlyTotal(source) - num(source.rent_monthly);
}

/**
 * ZONEST is broker-free by positioning: if an owner declares any
 * intermediary/brokerage amount, the UI must say so plainly instead of
 * carrying a blanket "broker-free" claim for that listing.
 */
export function hasBrokerageCharge(source: CostSource): boolean {
  return num(source.brokerage_amount) > 0;
}

/** ₹ formatting for Indian numbering (en-IN grouping), no decimals unless needed. */
export function formatINR(value: number | string | null | undefined): string {
  if (value == null) return '—';
  const amount = num(value);
  const formatted = amount.toLocaleString('en-IN', {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
  return `₹${formatted}`;
}

export function formatMonthlyCost(value: number | string | null | undefined): string {
  return `${formatINR(value)} / month`;
}
