"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { listSharedWithMe, materializeRecurring, setLedgerOwner, type SharedLedger } from "@/lib/api";
import { restoreMoneyHidden, setMoneyHidden } from "@/lib/money";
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
  /** false quando a migração da foto de perfil ainda não foi rodada no banco */
  photoReady: boolean;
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

/** De quem são as finanças abertas: as próprias ou as compartilhadas por alguém. */
export interface LedgerState {
  owner: string;
  /** nome de quem compartilhou; null nas próprias finanças */
  ownerName: string | null;
  isShared: boolean;
  /** finanças de outras pessoas que posso abrir */
  shared: SharedLedger[];
}

interface DataState extends AppData {
  /** true depois da primeira carga completa (para não voltar à tela de abertura nas recargas) */
  ready: boolean;
  ledger: LedgerState;
  /** abre as finanças de outra pessoa (ou as próprias, com o próprio id) */
  switchLedger: (ownerId: string) => void;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  /** valores em reais trocados por "••••" no app todo */
  valuesHidden: boolean;
  toggleValues: () => void;
  categoryById: Map<string, Category>;
  accountById: Map<string, Account>;
  cardById: Map<string, CreditCard>;
}

const empty: AppData = {
  profile: null,
  photoReady: false,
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

async function fetchAllTransactions(owner: string): Promise<Transaction[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const all: Transaction[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", owner)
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

async function fetchInvestments(owner: string): Promise<Pick<AppData, "investments" | "movements" | "investmentsReady">> {
  const supabase = getSupabase();
  const [investments, movements] = await Promise.all([
    supabase.from("investments").select("*").eq("user_id", owner).order("created_at"),
    supabase
      .from("investment_movements")
      .select("*")
      .eq("user_id", owner)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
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

async function fetchPlanning(owner: string): Promise<Pick<AppData, "recurring" | "budgets" | "planningReady">> {
  const supabase = getSupabase();
  const [recurring, budgets] = await Promise.all([
    supabase.from("recurring_transactions").select("*").eq("user_id", owner).order("day_of_month").order("description"),
    supabase.from("category_budgets").select("category_id, amount").eq("user_id", owner),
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

/**
 * Carrega as finanças de `owner`. Com o compartilhamento, a regra do banco devolve
 * também as finanças de quem compartilhou comigo; por isso toda consulta filtra
 * pelo dono, para nunca misturar as duas.
 */
async function fetchAll(userId: string, owner: string): Promise<AppData> {
  const supabase = getSupabase();
  const [profile, photo, accounts, cards, categories, goals, firstTransactions, invest, planning] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("id", userId).maybeSingle(),
    // consulta à parte: sem a migração da foto, só ela falha e o app abre normalmente
    supabase.from("profiles").select("avatar").eq("id", userId).maybeSingle(),
    supabase.from("accounts").select("*").eq("user_id", owner).order("created_at"),
    supabase.from("credit_cards").select("*").eq("user_id", owner).order("created_at"),
    supabase.from("categories").select("*").eq("user_id", owner).order("name"),
    supabase.from("goals").select("*").eq("user_id", owner).order("created_at"),
    fetchAllTransactions(owner),
    fetchInvestments(owner),
    fetchPlanning(owner),
  ]);
  for (const r of [profile, accounts, cards, categories, goals]) if (r.error) throw r.error;
  const cardList = (cards.data as CreditCard[]).map((c) => ({ ...c, limit_amount: num(c.limit_amount) }));

  // lançamentos recorrentes que venceram desde a última visita
  let transactions = firstTransactions;
  let recurring = planning.recurring;
  try {
    if ((await materializeRecurring(recurring, cardList)) > 0) {
      const [fresh, again] = await Promise.all([fetchAllTransactions(owner), fetchPlanning(owner)]);
      transactions = fresh;
      recurring = again.recurring;
    }
  } catch (e) {
    // não impede o app de abrir; tenta de novo na próxima carga
    console.warn("Não foi possível criar os lançamentos recorrentes:", e);
  }
  return {
    profile: profile.data ? { ...(profile.data as Profile), avatar: (photo.data?.avatar as string | null | undefined) ?? null } : null,
    photoReady: !photo.error,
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

const ledgerKey = (userId: string) => `granaa-financas:${userId}`;

function readStoredOwner(userId: string): string | null {
  try {
    return localStorage.getItem(ledgerKey(userId));
  } catch {
    return null;
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [data, setData] = useState<AppData>(empty);
  const [ledger, setLedger] = useState<LedgerState>({ owner: userId ?? "", ownerName: null, isShared: false, shared: [] });
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [valuesHidden, setValuesHidden] = useState(restoreMoneyHidden);
  // dono pedido pela troca de finanças, antes de a carga confirmar o acesso
  const wantedOwner = useRef<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const shared = await listSharedWithMe(userId).catch(() => [] as SharedLedger[]);
      const wanted = wantedOwner.current ?? readStoredOwner(userId);
      const sharedOne = shared.find((l) => l.owner_id === wanted);
      // só abre finanças alheias se o acesso ainda existe
      const owner = sharedOne ? sharedOne.owner_id : userId;
      setLedgerOwner(sharedOne ? owner : null);
      const next = await fetchAll(userId, owner);
      setData(next);
      setLedger({ owner, ownerName: sharedOne?.name ?? null, isShared: !!sharedOne, shared });
      setReady(true);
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

  const switchLedger = useCallback(
    (ownerId: string) => {
      if (!userId) return;
      wantedOwner.current = ownerId;
      try {
        if (ownerId === userId) localStorage.removeItem(ledgerKey(userId));
        else localStorage.setItem(ledgerKey(userId), ownerId);
      } catch {
        // sem armazenamento local: a troca vale até fechar o app
      }
      setLoading(true);
      reload();
    },
    [userId, reload],
  );

  const toggleValues = useCallback(() => {
    setMoneyHidden(!valuesHidden);
    setValuesHidden(!valuesHidden);
  }, [valuesHidden]);

  const value = useMemo<DataState>(
    () => ({
      ...data,
      ready,
      ledger,
      switchLedger,
      loading,
      error,
      reload,
      valuesHidden,
      toggleValues,
      categoryById: new Map(data.categories.map((c) => [c.id, c])),
      accountById: new Map(data.accounts.map((a) => [a.id, a])),
      cardById: new Map(data.cards.map((c) => [c.id, c])),
    }),
    [data, ready, ledger, switchLedger, loading, error, reload, valuesHidden, toggleValues],
  );

  return <DataContext value={value}>{children}</DataContext>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData fora do DataProvider");
  return ctx;
}
