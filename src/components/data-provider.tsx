"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { materializeRecurring } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import type {
  Account,
  Category,
  CategoryBudget,
  CreditCard,
  Goal,
  Investment,
  InvestmentMovement,
  Profile,
  RecurringTransaction,
  Transaction,
} from "@/lib/types";
import { useAuth } from "./auth-provider";

export interface AppData {
  profile: Profile | null;
  accounts: Account[];
  cards: CreditCard[];
  categories: Category[];
  transactions: Transaction[];
  goals: Goal[];
  investments: Investment[];
  movements: InvestmentMovement[];
  /** false quando a migração de investimentos ainda não foi rodada no banco */
  investmentsReady: boolean;
  recurring: RecurringTransaction[];
  budgets: CategoryBudget[];
  /** false quando a migração de recorrentes e limites ainda não foi rodada no banco */
  planningReady: boolean;
}

interface DataState extends AppData {
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  categoryById: Map<string, Category>;
  accountById: Map<string, Account>;
  cardById: Map<string, CreditCard>;
}

const empty: AppData = {
  profile: null,
  accounts: [],
  cards: [],
  categories: [],
  transactions: [],
  goals: [],
  investments: [],
  movements: [],
  investmentsReady: true,
  recurring: [],
  budgets: [],
  planningReady: true,
};

const DataContext = createContext<DataState | null>(null);

const num = (v: unknown) => (v == null ? 0 : Number(v));

async function fetchAllTransactions(): Promise<Transaction[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const all: Transaction[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    all.push(...(data as Transaction[]).map((t) => ({ ...t, amount: num(t.amount) })));
    if (!data || data.length < pageSize) break;
  }
  return all;
}

/** Tabela inexistente: Postgres 42P01 ou PostgREST PGRST205 (fora do cache do esquema). */
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "");
}

async function fetchInvestments(): Promise<Pick<AppData, "investments" | "movements" | "investmentsReady">> {
  const supabase = getSupabase();
  const [investments, movements] = await Promise.all([
    supabase.from("investments").select("*").order("created_at"),
    supabase.from("investment_movements").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (isMissingTable(investments.error) || isMissingTable(movements.error)) {
    return { investments: [], movements: [], investmentsReady: false };
  }
  for (const r of [investments, movements]) if (r.error) throw r.error;
  return {
    investments: investments.data as Investment[],
    movements: (movements.data as InvestmentMovement[]).map((m) => ({ ...m, amount: num(m.amount) })),
    investmentsReady: true,
  };
}

async function fetchPlanning(): Promise<Pick<AppData, "recurring" | "budgets" | "planningReady">> {
  const supabase = getSupabase();
  const [recurring, budgets] = await Promise.all([
    supabase.from("recurring_transactions").select("*").order("day_of_month").order("description"),
    supabase.from("category_budgets").select("category_id, amount"),
  ]);
  if (isMissingTable(recurring.error) || isMissingTable(budgets.error)) {
    return { recurring: [], budgets: [], planningReady: false };
  }
  for (const r of [recurring, budgets]) if (r.error) throw r.error;
  return {
    recurring: (recurring.data as RecurringTransaction[]).map((r) => ({ ...r, amount: num(r.amount) })),
    budgets: (budgets.data as CategoryBudget[]).map((b) => ({ ...b, amount: num(b.amount) })),
    planningReady: true,
  };
}

async function fetchAll(userId: string): Promise<AppData> {
  const supabase = getSupabase();
  const [profile, accounts, cards, categories, goals, firstTransactions, invest, planning] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("id", userId).maybeSingle(),
    supabase.from("accounts").select("*").order("created_at"),
    supabase.from("credit_cards").select("*").order("created_at"),
    supabase.from("categories").select("*").order("name"),
    supabase.from("goals").select("*").order("created_at"),
    fetchAllTransactions(),
    fetchInvestments(),
    fetchPlanning(),
  ]);
  for (const r of [profile, accounts, cards, categories, goals]) if (r.error) throw r.error;
  const cardList = (cards.data as CreditCard[]).map((c) => ({ ...c, limit_amount: num(c.limit_amount) }));

  // lançamentos recorrentes que venceram desde a última visita
  let transactions = firstTransactions;
  let recurring = planning.recurring;
  try {
    if ((await materializeRecurring(recurring, cardList)) > 0) {
      const [fresh, again] = await Promise.all([fetchAllTransactions(), fetchPlanning()]);
      transactions = fresh;
      recurring = again.recurring;
    }
  } catch (e) {
    // não impede o app de abrir; tenta de novo na próxima carga
    console.warn("Não foi possível criar os lançamentos recorrentes:", e);
  }
  return {
    profile: profile.data as Profile | null,
    accounts: (accounts.data as Account[]).map((a) => ({ ...a, initial_balance: num(a.initial_balance) })),
    cards: cardList,
    categories: categories.data as Category[],
    goals: (goals.data as Goal[]).map((g) => ({
      ...g,
      target_amount: num(g.target_amount),
      saved_amount: num(g.saved_amount),
    })),
    transactions,
    ...invest,
    ...planning,
    recurring,
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [data, setData] = useState<AppData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const next = await fetchAll(userId);
      setData(next);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar seus dados.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial ao entrar
    setLoading(true);
    reload();
  }, [userId, reload]);

  const value = useMemo<DataState>(
    () => ({
      ...data,
      loading,
      error,
      reload,
      categoryById: new Map(data.categories.map((c) => [c.id, c])),
      accountById: new Map(data.accounts.map((a) => [a.id, a])),
      cardById: new Map(data.cards.map((c) => [c.id, c])),
    }),
    [data, loading, error, reload],
  );

  return <DataContext value={value}>{children}</DataContext>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData fora do DataProvider");
  return ctx;
}
