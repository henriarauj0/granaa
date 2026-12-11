// Limite mensal por categoria: quanto já foi gasto e em que faixa está.
import { categoryKey, expenseWeight } from "./finance";
import { monthKey } from "./dates";
import { cents } from "./money";
import type { Category, CategoryBudget, Transaction } from "./types";

export type BudgetLevel = "ok" | "alerta" | "estourado";

export interface BudgetStatus {
  category: Category;
  limit: number;
  spent: number;
  /** gasto / limite (1 = 100%) */
  ratio: number;
  level: BudgetLevel;
}

/** A partir de 80% do limite fica em alerta; a partir de 100%, estourado. */
export function budgetLevel(ratio: number): BudgetLevel {
  if (ratio >= 1) return "estourado";
  if (ratio >= 0.8) return "alerta";
  return "ok";
}

export function budgetStatuses(
  budgets: CategoryBudget[],
  categories: Category[],
  transactions: Transaction[],
  month: string,
): BudgetStatus[] {
  const spentBy = new Map<string, number>();
  for (const t of transactions) {
    if (monthKey(t.date) !== month) continue;
    const w = expenseWeight(t);
    if (w) spentBy.set(categoryKey(t), (spentBy.get(categoryKey(t)) ?? 0) + w);
  }
  const byId = new Map(categories.map((c) => [c.id, c]));
  const out: BudgetStatus[] = [];
  for (const b of budgets) {
    const category = byId.get(b.category_id);
    if (!category || b.amount <= 0) continue;
    const spent = cents(Math.max(0, spentBy.get(b.category_id) ?? 0));
    const ratio = spent / b.amount;
    out.push({ category, limit: b.amount, spent, ratio, level: budgetLevel(ratio) });
  }
  // os mais apertados primeiro
  return out.sort((a, b) => b.ratio - a.ratio || a.category.name.localeCompare(b.category.name));
}
