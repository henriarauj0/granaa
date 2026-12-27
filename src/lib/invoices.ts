// Visão de todos os cartões juntos: total das faturas por mês, próximo
// vencimento e compras parceladas que ainda têm parcelas por vir.
import { addMonths, today } from "./dates";
import { cardUsedLimit, currentInvoiceMonth, invoiceDueDate, invoiceSummary, type InvoiceSummary } from "./finance";
import { cents } from "./money";
import type { CreditCard, Transaction } from "./types";

export interface CardInvoice {
  card: CreditCard;
  invoice: InvoiceSummary;
}

/** Fatura de cada cartão que vence em `month`. */
export function invoicesOf(cards: CreditCard[], transactions: Transaction[], month: string, now: string = today()): CardInvoice[] {
  return cards.map((card) => ({ card, invoice: invoiceSummary(card, month, transactions, now) }));
}

/** Total das faturas que vencem em cada um dos `count` meses que terminam em `lastMonth`. */
export function invoiceHistory(cards: CreditCard[], transactions: Transaction[], lastMonth: string, count = 7): Array<{ month: string; total: number }> {
  const ids = new Set(cards.map((c) => c.id));
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(lastMonth, i - count + 1);
    let total = 0;
    for (const t of transactions) {
      if (!t.card_id || !ids.has(t.card_id) || t.invoice_month !== month) continue;
      if (t.kind === "expense") total += t.amount;
      else if (t.kind === "income") total -= t.amount;
    }
    return { month, total: cents(Math.max(0, total)) };
  });
}

/** Fatura em aberto que vence primeiro, a partir de hoje; null se nada está pendente. */
export function nextInvoiceDue(cards: CreditCard[], transactions: Transaction[], now: string = today()): CardInvoice | null {
  let best: CardInvoice | null = null;
  for (const card of cards) {
    const open = currentInvoiceMonth(card, now);
    for (const month of [addMonths(open, -1), open]) {
      const invoice = invoiceSummary(card, month, transactions, now);
      if (invoice.remaining <= 0 || invoice.dueDate < now) continue;
      if (!best || invoice.dueDate < best.invoice.dueDate) best = { card, invoice };
    }
  }
  return best;
}

export interface InstallmentPlan {
  group: string;
  description: string;
  cardId: string | null;
  count: number;
  /** número da próxima parcela */
  next: number;
  /** valor da próxima parcela */
  amount: number;
  left: number;
  remaining: number;
  /** data em que a última parcela vence */
  lastDue: string;
}

export interface InstallmentOverview {
  plans: InstallmentPlan[];
  remaining: number;
  /** quanto vence em cada mês, a partir do atual */
  months: Array<{ month: string; total: number }>;
}

/**
 * Compras parceladas com parcela por vencer. A parcela do cartão vence com a
 * fatura; a da conta, na própria data.
 */
export function installmentOverview(cards: CreditCard[], transactions: Transaction[], now: string = today(), monthCount = 7): InstallmentOverview {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const groups = new Map<string, Array<{ t: Transaction; due: string }>>();
  for (const t of transactions) {
    if (!t.installment_group || t.kind !== "expense") continue;
    const card = t.card_id ? byId.get(t.card_id) : undefined;
    if (t.card_id && !card) continue; // cartão fora do filtro
    const due = card && t.invoice_month ? invoiceDueDate(t.invoice_month, card) : t.date;
    if (due < now) continue;
    const list = groups.get(t.installment_group);
    if (list) list.push({ t, due });
    else groups.set(t.installment_group, [{ t, due }]);
  }

  const plans: InstallmentPlan[] = [];
  const perMonth = new Map<string, number>();
  for (const [group, list] of groups) {
    list.sort((a, b) => a.due.localeCompare(b.due) || (a.t.installment_number ?? 0) - (b.t.installment_number ?? 0));
    const first = list[0].t;
    plans.push({
      group,
      description: first.description,
      cardId: first.card_id,
      count: first.installment_total ?? list.length,
      next: first.installment_number ?? 1,
      amount: first.amount,
      left: list.length,
      remaining: cents(list.reduce((acc, x) => acc + x.t.amount, 0)),
      lastDue: list[list.length - 1].due,
    });
    for (const { t, due } of list) {
      const key = `${due.slice(0, 7)}-01`;
      perMonth.set(key, (perMonth.get(key) ?? 0) + t.amount);
    }
  }
  const start = `${now.slice(0, 7)}-01`;
  return {
    plans: plans.sort((a, b) => b.remaining - a.remaining || a.description.localeCompare(b.description)),
    remaining: cents(plans.reduce((acc, p) => acc + p.remaining, 0)),
    months: Array.from({ length: monthCount }, (_, i) => {
      const month = addMonths(start, i);
      return { month, total: cents(perMonth.get(month) ?? 0) };
    }),
  };
}

export interface LimitUsage {
  used: number;
  limit: number;
  available: number;
  /** 0 a 1; pode passar de 1 quando o cartão está acima do limite */
  ratio: number;
}

export function limitUsage(cards: CreditCard[], transactions: Transaction[]): LimitUsage {
  const used = cents(cards.reduce((acc, c) => acc + cardUsedLimit(c, transactions), 0));
  const limit = cents(cards.reduce((acc, c) => acc + c.limit_amount, 0));
  return { used, limit, available: cents(Math.max(0, limit - used)), ratio: limit > 0 ? used / limit : 0 };
}
