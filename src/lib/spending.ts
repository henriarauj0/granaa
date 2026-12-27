// Análise de gastos por período: semana, mês, 6 meses ou ano. Usada no Início e
// na tela de Gastos, para as duas mostrarem sempre os mesmos números.
import { addDays, addMonths, daysInMonth, fullDate, monthKey, monthLabel, parts, shortMonth, toISODate, today, weekLabel, weekStart } from "./dates";
import { categoryTotals, expenseWeight, periodSummary, type CategoryTotal } from "./finance";
import { normalizeDescription } from "./import/categorize";
import { cents, formatMoney } from "./money";
import type { Category, CategoryBudget, Transaction } from "./types";
import { budgetStatuses } from "./budgets";

export type Range = "semana" | "mes" | "semestre" | "ano";

export interface Bucket {
  key: string;
  /** rótulo curto, embaixo da barra */
  label: string;
  /** nome completo, ao tocar e para leitores de tela */
  title: string;
  start: string;
  end: string;
}

export interface Period {
  range: Range;
  start: string;
  end: string;
  label: string;
  previous: { start: string; end: string; label: string };
  buckets: Bucket[];
}

const WEEK = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const WEEK_LONG = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
/** Tamanho do período em meses (a semana é contada em dias). */
const MONTHS: Record<Exclude<Range, "semana">, number> = { mes: 1, semestre: 6, ano: 12 };

const monthEnd = (month: string) => {
  const { year, month: m } = parts(month);
  return toISODate(year, m, daysInMonth(year, m));
};

/** Mesma data, `n` períodos antes ou depois. */
export function shiftPeriod(range: Range, anchor: string, n: number): string {
  return range === "semana" ? addDays(anchor, 7 * n) : addMonths(anchor, MONTHS[range] * n);
}

/** Período que contém `anchor`. "semestre" são os 6 meses que terminam no mês de `anchor`; "ano" é o ano civil. */
export function periodFor(range: Range, anchor: string): Period {
  if (range === "semana") {
    const start = weekStart(anchor);
    const before = addDays(start, -7);
    return {
      range,
      start,
      end: addDays(start, 6),
      label: weekLabel(start),
      previous: { start: before, end: addDays(before, 6), label: "semana anterior" },
      buckets: WEEK.map((label, i) => {
        const day = addDays(start, i);
        return { key: day, label, title: `${WEEK_LONG[i]}, ${fullDate(day)}`, start: day, end: day };
      }),
    };
  }

  const last = range === "ano" ? `${anchor.slice(0, 4)}-12-01` : monthKey(anchor);
  const start = addMonths(last, 1 - MONTHS[range]);
  const before = addMonths(start, -MONTHS[range]);
  const beforeEnd = addDays(start, -1);

  if (range === "mes") {
    const total = parts(monthEnd(start)).day;
    const buckets: Bucket[] = [];
    for (let d = 1; d <= total; d += 7) {
      const to = Math.min(d + 6, total);
      const day = (n: number) => `${start.slice(0, 8)}${String(n).padStart(2, "0")}`;
      const label = d === to ? `${d}` : `${d}–${to}`;
      buckets.push({ key: day(d), label, title: d === to ? `Dia ${d}` : `Dias ${d} a ${to}`, start: day(d), end: day(to) });
    }
    return { range, start, end: monthEnd(start), label: monthLabel(start), previous: { start: before, end: beforeEnd, label: monthLabel(before, false).toLowerCase() }, buckets };
  }

  const year = start.slice(0, 4);
  return {
    range,
    start,
    end: monthEnd(last),
    label: range === "ano" ? `Ano de ${year}` : `${shortMonth(start)} ${year} a ${shortMonth(last)} ${last.slice(0, 4)}`,
    previous: { start: before, end: beforeEnd, label: range === "ano" ? before.slice(0, 4) : "6 meses anteriores" },
    buckets: Array.from({ length: MONTHS[range] }, (_, i) => {
      const m = addMonths(start, i);
      return { key: m, label: shortMonth(m), title: monthLabel(m), start: m, end: monthEnd(m) };
    }),
  };
}

export interface Merchant {
  key: string;
  name: string;
  total: number;
  count: number;
  categoryId: string | null;
}

export interface Spending {
  total: number;
  /** quantas despesas entraram no período */
  count: number;
  biggest: number;
  /** média por dia até hoje (período atual) ou no período inteiro; null se ele ainda não começou */
  dailyAverage: number | null;
  /** quanto entrou em conta no período */
  income: number;
  /** total de cada barra, na ordem de period.buckets */
  buckets: number[];
  /**
   * Gastos do período anterior. No período atual compara só até o mesmo ponto
   * (`partial`), para não pôr meia semana contra uma inteira. null sem o que comparar.
   */
  comparison: { previous: number; diff: number; percent: number; partial: boolean } | null;
  merchants: Merchant[];
  categories: CategoryTotal[];
  items: Transaction[];
  /** lançamentos dos dois lados da comparação, com o mesmo corte */
  compared: { current: Transaction[]; previous: Transaction[] };
}

const between = (t: Transaction, start: string, end: string) => t.date >= start && t.date <= end;
const sum = (list: Transaction[]) => list.reduce((acc, t) => acc + expenseWeight(t), 0);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

export function analyzeSpending(transactions: Transaction[], categories: Category[], period: Period, now: string = today()): Spending {
  const items = transactions.filter((t) => between(t, period.start, period.end));
  const isCurrent = period.start <= now && now <= period.end;
  const partial = isCurrent && now < period.end;
  const cut = partial ? shiftPeriod(period.range, now, -1) : period.previous.end;
  const previousItems = transactions.filter((t) => between(t, period.previous.start, cut < period.previous.end ? cut : period.previous.end));

  const total = cents(sum(items));
  const toDate = isCurrent ? cents(sum(items.filter((t) => t.date <= now))) : total;
  const previous = cents(sum(previousItems));

  const expenses = items.filter((t) => t.kind === "expense");
  const merchants = new Map<string, Merchant>();
  for (const t of expenses) {
    const key = normalizeDescription(t.description) || t.description.toLowerCase();
    const m = merchants.get(key);
    if (m) {
      m.total = cents(m.total + t.amount);
      m.count += 1;
      m.categoryId ??= t.category_id;
    } else merchants.set(key, { key, name: t.description, total: t.amount, count: 1, categoryId: t.category_id });
  }

  return {
    total,
    count: expenses.length,
    biggest: expenses.reduce((max, t) => Math.max(max, t.amount), 0),
    dailyAverage: period.start > now ? null : cents(toDate / daysBetween(period.start, isCurrent ? now : period.end)),
    income: periodSummary(items).income,
    buckets: period.buckets.map((b) => cents(Math.max(0, sum(items.filter((t) => between(t, b.start, b.end)))))),
    comparison: previous > 0.004 ? { previous, diff: cents(toDate - previous), percent: (toDate - previous) / previous, partial } : null,
    merchants: [...merchants.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    categories: categoryTotals(items, categories),
    items,
    compared: { current: isCurrent ? items.filter((t) => t.date <= now) : items, previous: previousItems },
  };
}

/** Sobra (ou falta) de cada um dos últimos `count` meses: receitas menos despesas. */
export function cashFlow(transactions: Transaction[], lastMonth: string, count = 6): Array<{ month: string; balance: number }> {
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(lastMonth, i - count + 1);
    return { month, balance: periodSummary(transactions.filter((t) => monthKey(t.date) === month)).balance };
  });
}

export interface Insight {
  id: "categoria" | "alta" | "baixa" | "limite" | "saldo";
  tone: "neutral" | "good" | "warning";
  text: string;
}

/** Abaixo disto a variação de uma categoria não merece aviso. */
const MIN_CHANGE = 20;

/**
 * Leituras prontas do período, por regras fixas (sem IA): categoria que mais
 * pesou, maior alta e maior queda contra o período anterior, limites estourados
 * e se saiu mais do que entrou.
 */
export function spendingInsights(s: Spending, period: Period, categories: Category[], budgets: CategoryBudget[]): Insight[] {
  const out: Insight[] = [];
  const nameOf = (key: string) => categories.find((c) => c.id === key)?.name ?? "Sem categoria";

  if (period.range === "mes") {
    const over = budgetStatuses(budgets, categories, s.items, period.start).filter((b) => b.level === "estourado");
    if (over.length === 1) out.push({ id: "limite", tone: "warning", text: `${over[0].category.name} chegou ao limite do mês: ${formatMoney(over[0].spent)} de ${formatMoney(over[0].limit)}.` });
    else if (over.length > 1) out.push({ id: "limite", tone: "warning", text: `${over.length} categorias chegaram ao limite do mês: ${over.map((b) => b.category.name).join(", ")}.` });
  }

  const top = s.categories[0];
  if (top) out.push({ id: "categoria", tone: "neutral", text: `${nameOf(top.key)} é o que mais pesou: ${formatMoney(top.total)}, ou ${Math.round(top.share * 100)}% dos gastos.` });

  if (s.comparison) {
    const before = new Map(categoryTotals(s.compared.previous, categories).map((r) => [r.key, r.total]));
    const now = new Map(categoryTotals(s.compared.current, categories).map((r) => [r.key, r.total]));
    const changes = [...new Set([...before.keys(), ...now.keys()])]
      .map((key) => ({ key, diff: cents((now.get(key) ?? 0) - (before.get(key) ?? 0)) }))
      .sort((a, b) => b.diff - a.diff);
    const versus = `em relação ${period.range === "semana" ? "à semana anterior" : period.range === "semestre" ? "aos 6 meses anteriores" : `a ${period.previous.label}`}${s.comparison.partial ? ", até o mesmo ponto" : ""}`;
    const up = changes[0];
    const down = changes[changes.length - 1];
    if (up && up.diff >= MIN_CHANGE) out.push({ id: "alta", tone: "warning", text: `${nameOf(up.key)} subiu ${formatMoney(up.diff)} ${versus}.` });
    if (down && down.diff <= -MIN_CHANGE) out.push({ id: "baixa", tone: "good", text: `${nameOf(down.key)} caiu ${formatMoney(-down.diff)} ${versus}.` });
  }

  if (s.income > 0 && s.total > s.income) out.push({ id: "saldo", tone: "warning", text: `Saiu mais do que entrou: ${formatMoney(cents(s.total - s.income))} de diferença.` });
  return out;
}

/** Gasto de cada dia entre duas datas, para o desenho da linha. */
export function dailyTotals(items: Transaction[], start: string, end: string): number[] {
  const out: number[] = Array.from({ length: Math.max(1, daysBetween(start, end)) }, () => 0);
  for (const t of items) if (between(t, start, end)) out[daysBetween(start, t.date) - 1] += expenseWeight(t);
  return out.map((v) => cents(Math.max(0, v)));
}
