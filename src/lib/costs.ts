// Shared costs: amounts are whole numbers in a currency's smallest unit
// (cents, or yen), so splitting and adding never loses a fraction.

/** Decimal places, for the currencies that don't have two. */
const DIGITS: Record<string, number> = { IDR: 0, JPY: 0, KRW: 0, VND: 0 };

export const CURRENCIES = [
  "AED", "AMD", "AUD", "AZN", "CAD", "CHF", "CNY", "CZK", "DKK", "EGP", "EUR", "GBP", "GEL",
  "HKD", "HUF", "IDR", "INR", "JPY", "KRW", "KZT", "LKR", "MAD", "MXN", "MYR", "NOK", "NPR",
  "NZD", "PHP", "PLN", "QAR", "SAR", "SEK", "SGD", "THB", "TRY", "TWD", "USD", "UZS", "VND", "ZAR",
] as const;

/** The most one cost can be, so it fits the database column. */
export const MAX_AMOUNT = 2_000_000_000;

export type Cost = {
  currency: string;
  amount: number;
  paidById: string;
  /** Who it is split between, equally. */
  sharedByIds: string[];
};

function digits(currency: string): number {
  return DIGITS[currency] ?? 2;
}

/** Reads "1200", "1,200.50" or "12,50". Null when it isn't an amount above zero. */
export function parseAmount(text: string, currency: string): number | null {
  let value = text.replace(/\s/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(value)) value = value.replaceAll(",", "");
  else value = value.replace(",", ".");
  const match = /^(\d+)(?:\.(\d*))?$/.exec(value);
  if (!match) return null;
  const places = digits(currency);
  const fraction = (match[2] ?? "").replace(/0+$/, "");
  if (fraction.length > places) return null;
  const amount = Number(match[1] + fraction.padEnd(places, "0"));
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null;
}

/** "1200.50", for an amount field. */
export function amountInput(amount: number, currency: string): string {
  const places = digits(currency);
  return (amount / 10 ** places).toFixed(places);
}

/** "GEL 1,200.50" */
export function formatMoney(amount: number, currency: string): string {
  const places = digits(currency);
  const number = (amount / 10 ** places).toLocaleString("en-US", {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  });
  return `${currency} ${number}`;
}

/** Reads a budget in whole units: "3000" or "3,000". Null when it isn't one above zero. */
export function parseBudget(text: string): number | null {
  const value = text.replace(/\s/g, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(value)) return null;
  const budget = Number(value.replaceAll(",", ""));
  return budget > 0 && budget <= MAX_AMOUNT ? budget : null;
}

/** "USD 3,000" */
export function formatBudget(budget: number, currency: string): string {
  return `${currency} ${budget.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Equal shares that add up to exactly the amount. */
export function splitAmount(amount: number, personIds: string[]): Map<string, number> {
  const ids = [...new Set(personIds)].sort();
  const base = Math.floor(amount / ids.length);
  const extra = amount - base * ids.length;
  return new Map(ids.map((id, i) => [id, base + (i < extra ? 1 : 0)]));
}

export type Transfer = { fromId: string; toId: string; currency: string; amount: number };

/**
 * The payments that would settle everything, each currency on its own because
 * exchange rates change. The person who owes most pays the one owed most first.
 */
export function settleUp(costs: Cost[]): Transfer[] {
  const byCurrency = new Map<string, Map<string, number>>();
  for (const cost of costs) {
    const balance = byCurrency.get(cost.currency) ?? new Map<string, number>();
    byCurrency.set(cost.currency, balance);
    const add = (id: string, n: number) => balance.set(id, (balance.get(id) ?? 0) + n);
    add(cost.paidById, cost.amount);
    for (const [id, share] of splitAmount(cost.amount, cost.sharedByIds)) add(id, -share);
  }

  const transfers: Transfer[] = [];
  for (const [currency, balance] of [...byCurrency].sort(([a], [b]) => a.localeCompare(b))) {
    const people = [...balance].map(([id, amount]) => ({ id, amount }));
    for (;;) {
      people.sort((a, b) => a.amount - b.amount || a.id.localeCompare(b.id));
      const debtor = people[0];
      const creditor = people[people.length - 1];
      if (!debtor || debtor.amount >= 0) break;
      const amount = Math.min(-debtor.amount, creditor.amount);
      transfers.push({ fromId: debtor.id, toId: creditor.id, currency, amount });
      debtor.amount += amount;
      creditor.amount -= amount;
    }
  }
  return transfers;
}
