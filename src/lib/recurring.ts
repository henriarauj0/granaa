// Lançamentos recorrentes: quais meses já deveriam ter virado lançamento, qual é
// o próximo e quais contas vencem nos próximos dias.
import { addDays, addMonths, monthKey, today, withDay } from "./dates";
import { cents } from "./money";
import { currentInvoiceMonth, invoiceSummary } from "./finance";
import type { CreditCard, RecurringTransaction, Transaction } from "./types";

type Schedule = Pick<RecurringTransaction, "day_of_month" | "start_month" | "end_month" | "last_generated_month" | "active">;

/** Data da ocorrência num mês (dias 29 a 31 caem no último dia dos meses curtos). */
export const occurrenceDate = (month: string, day: number) => withDay(month, day);

/** Marca usada em transactions.import_id para não duplicar o mesmo mês. */
export const recurringImportId = (id: string, month: string) => `rec:${id}:${month.slice(0, 7)}`;

/** Primeiro mês ainda não lançado, ou null se a recorrência acabou. */
function firstPendingMonth(r: Schedule): string | null {
  const m = r.last_generated_month ? addMonths(r.last_generated_month, 1) : r.start_month;
  const first = m < r.start_month ? r.start_month : m;
  return r.end_month && first > r.end_month ? null : first;
}

/** Meses que já chegaram (data da ocorrência até hoje) e ainda não viraram lançamento. */
export function dueOccurrences(r: Schedule, now: string = today()): Array<{ month: string; date: string }> {
  const out: Array<{ month: string; date: string }> = [];
  if (!r.active) return out;
  let m = firstPendingMonth(r);
  const last = monthKey(now);
  // limite de segurança: no máximo 5 anos atrasados de uma vez
  for (let i = 0; m && m <= last && i < 60; i++) {
    if (r.end_month && m > r.end_month) break;
    const date = occurrenceDate(m, r.day_of_month);
    if (date > now) break;
    out.push({ month: m, date });
    m = addMonths(m, 1);
  }
  return out;
}

/** Próxima data que ainda vai virar lançamento, ou null se acabou ou está desligada. */
export function nextOccurrence(r: Schedule, now: string = today()): string | null {
  if (!r.active) return null;
  let m = firstPendingMonth(r);
  for (let i = 0; m && i < 60; i++) {
    if (r.end_month && m > r.end_month) return null;
    const date = occurrenceDate(m, r.day_of_month);
    if (date >= now) return date;
    m = addMonths(m, 1);
  }
  return null;
}

/** Quanto as recorrências ativas somam por mês, separado em despesas e receitas. */
export function monthlyFixed(list: RecurringTransaction[], now: string = today()): { expense: number; income: number } {
  let expense = 0;
  let income = 0;
  for (const r of list) {
    if (!r.active || (r.end_month && r.end_month < monthKey(now))) continue;
    if (r.kind === "expense") expense += r.amount;
    else income += r.amount;
  }
  return { expense: cents(expense), income: cents(income) };
}

export interface UpcomingDue {
  key: string;
  date: string;
  label: string;
  amount: number;
  kind: "recurring" | "invoice";
  /** já passou do vencimento sem pagamento (só faturas) */
  overdue: boolean;
  href: string;
}

/** Contas fixas e faturas que vencem nos próximos `days` dias (e faturas vencidas em aberto). */
export function upcomingDues(
  recurring: RecurringTransaction[],
  cards: CreditCard[],
  transactions: Transaction[],
  now: string = today(),
  days = 10,
): UpcomingDue[] {
  const limit = addDays(now, days);
  const out: UpcomingDue[] = [];
  for (const r of recurring) {
    if (r.kind !== "expense") continue;
    const date = nextOccurrence(r, now);
    if (date && date <= limit) {
      out.push({ key: `r:${r.id}`, date, label: r.description, amount: r.amount, kind: "recurring", overdue: false, href: "/recorrentes" });
    }
  }
  for (const card of cards) {
    if (card.archived) continue;
    const open = currentInvoiceMonth(card, now);
    for (const month of [addMonths(open, -1), open]) {
      const inv = invoiceSummary(card, month, transactions, now);
      if (inv.remaining <= 0) continue;
      const overdue = inv.status === "vencida";
      if (overdue || (inv.status !== "futura" && inv.dueDate >= now && inv.dueDate <= limit)) {
        out.push({
          key: `c:${card.id}:${month}`,
          date: inv.dueDate,
          label: `Fatura ${card.name}`,
          amount: inv.remaining,
          kind: "invoice",
          overdue,
          href: `/cartoes/${card.id}`,
        });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
}
