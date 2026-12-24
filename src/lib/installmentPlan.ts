/** Works out a whole installment schedule from a few numbers. Pure, so the form preview and the server agree exactly. */
export interface PlanInput {
  total: number;
  /** Booking / down payment; 0 for none. */
  downPayment: number;
  downDate: string;
  /** How many installments share what is left. */
  count: number;
  firstDate: string;
  /** Months between installments. */
  everyMonths: number;
}

export interface PlanRow {
  number: number;
  dueDate: string;
  amount: number;
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;

/** Same day `months` later; the 31st falls back to the month's last day. */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

export function buildPlan(p: PlanInput): { rows: PlanRow[] } | { error: string } {
  if (!Number.isInteger(p.total) || p.total <= 0) return { error: "Enter the total price in whole taka." };
  if (!Number.isInteger(p.downPayment) || p.downPayment < 0 || p.downPayment > p.total) return { error: "The booking amount must be between 0 and the total." };
  const rest = p.total - p.downPayment;
  if (p.downPayment > 0 && !isDate(p.downDate)) return { error: "Enter the booking date." };
  const rows: PlanRow[] = p.downPayment > 0 ? [{ number: 1, dueDate: p.downDate, amount: p.downPayment }] : [];
  if (rest > 0) {
    if (!Number.isInteger(p.count) || p.count < 1 || p.count > 240) return { error: "The number of installments must be between 1 and 240." };
    if (![1, 2, 3, 6, 12].includes(p.everyMonths)) return { error: "Choose how often the client pays." };
    if (!isDate(p.firstDate)) return { error: "Enter the first installment date." };
    const each = Math.floor(rest / p.count);
    if (each < 1) return { error: "Too many installments for this amount." };
    // The last one takes the leftover taka, so the schedule adds up to the total exactly.
    for (let i = 0; i < p.count; i++) rows.push({ number: rows.length + 1, dueDate: addMonths(p.firstDate, i * p.everyMonths), amount: i === p.count - 1 ? rest - each * (p.count - 1) : each });
  }
  return { rows };
}
