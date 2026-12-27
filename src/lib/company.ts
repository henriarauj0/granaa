// Contas do perfil de empresa: para onde foi o dinheiro, o que vence e a folha do mês.
import type { BillInput } from "./api";
import { addDays, addMonths, monthLabel, shortDate, today, withDay } from "./dates";
import { expenseWeight } from "./finance";
import { cents } from "./money";
import type { UpcomingDue } from "./recurring";
import type { Bill, Category, Contact, CostGroup, Transaction } from "./types";

export const COST_GROUPS: Array<{ value: CostGroup; label: string }> = [
  { value: "suppliers", label: "Fornecedores" },
  { value: "staff", label: "Funcionários" },
  { value: "taxes", label: "Impostos" },
  { value: "owners", label: "Sócios" },
  { value: "other", label: "Outros custos" },
];

/** Vale primeiro quem recebeu (fornecedor ou funcionário); depois, o grupo da categoria. */
export function costGroupOf(t: Transaction, contacts: Map<string, Contact>, categories: Map<string, Category>): CostGroup {
  const contact = t.contact_id ? contacts.get(t.contact_id) : null;
  if (contact) return contact.kind === "supplier" ? "suppliers" : "staff";
  return (t.category_id ? categories.get(t.category_id)?.cost_group : null) ?? "other";
}

export interface CostSummary {
  groups: Array<{ value: CostGroup; label: string; total: number }>;
  /** compras no cartão de crédito, já sem os estornos */
  credit: number;
  /** o que saiu da conta: débito, Pix, boleto, dinheiro */
  debit: number;
}

/** Divide os gastos de `items` por grupo e por forma de pagamento. A soma das partes é o total de gastos. */
export function costSummary(items: Transaction[], contacts: Map<string, Contact>, categories: Map<string, Category>): CostSummary {
  const totals = new Map<CostGroup, number>();
  let credit = 0;
  let debit = 0;
  for (const t of items) {
    const value = expenseWeight(t);
    if (value === 0) continue;
    const group = costGroupOf(t, contacts, categories);
    totals.set(group, (totals.get(group) ?? 0) + value);
    if (t.card_id) credit += value;
    else debit += value;
  }
  return {
    groups: COST_GROUPS.map((g) => ({ ...g, total: cents(totals.get(g.value) ?? 0) })),
    credit: cents(credit),
    debit: cents(debit),
  };
}

export type BillStatus = "paid" | "overdue" | "open";

export function billStatus(b: Pick<Bill, "transaction_id" | "due_date">, now: string = today()): BillStatus {
  return b.transaction_id ? "paid" : b.due_date < now ? "overdue" : "open";
}

export interface BillTotals {
  overdue: number;
  overdueCount: number;
  /** vence de hoje até daqui a 30 dias */
  next30: number;
  /** tudo o que está em aberto, vencido ou não */
  open: number;
}

export function billTotals(bills: Bill[], kind: Bill["kind"], now: string = today()): BillTotals {
  const limit = addDays(now, 30);
  const out = { overdue: 0, overdueCount: 0, next30: 0, open: 0 };
  for (const b of bills) {
    const status = billStatus(b, now);
    if (b.kind !== kind || status === "paid") continue;
    out.open += b.amount;
    if (status === "overdue") {
      out.overdue += b.amount;
      out.overdueCount += 1;
    } else if (b.due_date <= limit) out.next30 += b.amount;
  }
  return { ...out, overdue: cents(out.overdue), next30: cents(out.next30), open: cents(out.open) };
}

/** Contas a pagar vencidas ou que vencem em até `days` dias, no formato dos vencimentos do Início. */
export function billDues(bills: Bill[], now: string = today(), days = 10): UpcomingDue[] {
  const limit = addDays(now, days);
  return bills
    .filter((b) => b.kind === "expense" && !b.transaction_id && b.due_date <= limit)
    .map((b) => ({
      key: `b:${b.id}`,
      date: b.due_date,
      label: b.description,
      amount: b.amount,
      kind: "bill" as const,
      overdue: b.due_date < now,
      href: "/a-pagar",
    }));
}

export function dueText(b: Bill, now: string = today()): string {
  const status = billStatus(b, now);
  if (status === "paid") return b.kind === "expense" ? "Paga" : "Recebida";
  if (status === "overdue") return `Venceu em ${shortDate(b.due_date)}`;
  if (b.due_date === now) return "Vence hoje";
  if (b.due_date === addDays(now, 1)) return "Vence amanhã";
  return `Vence em ${shortDate(b.due_date)}`;
}

/** Soma dos últimos 12 meses e de sempre, com os lançamentos do contato (mais novo primeiro). */
export function contactSpending(contactId: string, transactions: Transaction[], now: string = today()) {
  const since = addDays(addMonths(now, -12), 1);
  const items = transactions.filter((t) => t.contact_id === contactId);
  const sum = (list: Transaction[]) => cents(list.reduce((acc, t) => acc + expenseWeight(t), 0));
  return { items, year: sum(items.filter((t) => t.date >= since && t.date <= now)), total: sum(items) };
}

export const monthlyCost = (c: Pick<Contact, "salary" | "charges" | "benefits">) => cents(c.salary + c.charges + c.benefits);

/** Dia em que os encargos vencem; pode ser mudado em cada conta. */
const CHARGES_DAY = 20;

/**
 * Contas a pagar da folha com vencimento em `month`: salário e benefícios no dia de
 * pagamento de cada um, encargos no dia 20. A chave impede repetir a mesma parte.
 */
export function payrollRows(contacts: Contact[], categories: Category[], month: string): Array<BillInput & { source_key: string }> {
  const staff = categories.filter((c) => c.kind === "expense" && c.cost_group === "staff");
  const category = (name: string) => (staff.find((c) => c.name === name) ?? staff[0])?.id ?? null;
  const parts = [
    { key: "salario", field: "salary", label: "Salário", category: category("Salários") },
    { key: "encargos", field: "charges", label: "Encargos", category: category("Encargos trabalhistas") },
    { key: "beneficios", field: "benefits", label: "Benefícios", category: category("Benefícios") },
  ] as const;
  return contacts
    .filter((c) => c.kind === "employee" && c.active)
    .flatMap((c) =>
      parts
        .filter((p) => c[p.field] > 0)
        .map((p) => ({
          kind: "expense" as const,
          description: `${p.label} ${c.name}`,
          amount: c[p.field],
          due_date: withDay(month, p.key === "encargos" ? CHARGES_DAY : c.pay_day),
          category_id: p.category,
          contact_id: c.id,
          notes: `Folha de ${monthLabel(month).toLowerCase()}`,
          source_key: `folha:${c.id}:${month.slice(0, 7)}:${p.key}`,
        })),
    );
}
