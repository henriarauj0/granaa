import { addMonths, monthKey, today } from "./dates";
import { invoiceMonthFor } from "./finance";
import { cents, splitInstallments } from "./money";
import { dueOccurrences, recurringImportId } from "./recurring";
import { getSupabase } from "./supabase";
import type {
  Account,
  Bill,
  Category,
  CategoryBudget,
  Company,
  Contact,
  CreditCard,
  Goal,
  Investment,
  InvestmentMovement,
  NewTransaction,
  RecurringTransaction,
  Transaction,
  TransactionKind,
} from "./types";

// Dono das finanças abertas no app. Quando alguém está nas finanças compartilhadas
// por outra pessoa, tudo o que cria é gravado em nome do dono (a regra do banco
// confere se ele tem esse acesso).
let ledgerOwner: string | null = null;

export function setLedgerOwner(id: string | null) {
  ledgerOwner = id;
}

function owned<T extends object>(row: T): T {
  return ledgerOwner ? { ...row, user_id: ledgerOwner } : row;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(translateDbError(res.error.message));
  return res.data;
}

export const COMPANY_MIGRATION = "supabase/migrations/20261228000000_perfil_empresa.sql";

function translateDbError(message: string): string {
  if (message.includes("transactions_shape")) return "Combinação inválida de conta/cartão para este tipo de lançamento.";
  if (message.includes("Categoria inválida")) return "Categoria inválida.";
  if (message.includes("categories_user_id_kind_name_key")) return "Já existe uma categoria com esse nome.";
  if (message.includes("Failed to fetch")) return "Sem conexão. Verifique sua internet.";
  if (/balance_date|balance_checked_at/.test(message))
    return "Para guardar o saldo conferido, rode no Supabase a migração supabase/migrations/20261126000000_saldo_conferido.sql.";
  if (/recurring_transactions|category_budgets/.test(message) && /does not exist|schema cache/.test(message))
    return "Para usar recorrentes e limites, rode no Supabase a migração supabase/migrations/20261211000000_recorrentes_e_orcamentos.sql.";
  if (message.includes("recurring_source")) return "Escolha uma conta ou um cartão.";
  if (/criar_convite|aceitar_convite|ver_convite|ledger_members/.test(message) && /does not exist|schema cache|Could not find/.test(message))
    return "Para compartilhar, rode no Supabase a migração supabase/migrations/20261212000000_compartilhamento.sql.";
  if (/criar_empresa|ledgers|contacts|bills|contact_id|cost_group|quitar_conta|registrar_pro_labore/.test(message) && /does not exist|schema cache|Could not find/.test(message))
    return `Para usar o perfil da empresa, rode no Supabase a migração ${COMPANY_MIGRATION}.`;
  if (/'icon' column|column .*icon/i.test(message))
    return "Para guardar ícones, rode no Supabase a migração supabase/migrations/20261125000000_icones.sql.";
  return message;
}

// ---------------------------------------------------------------------------
// Lançamentos
// ---------------------------------------------------------------------------

export interface TransactionInput {
  kind: TransactionKind;
  description: string;
  amount: number;
  date: string;
  categoryId: string | null;
  accountId: string | null;
  cardId: string | null;
  toAccountId: string | null;
  installments: number;
  notes: string | null;
  invoiceMonth?: string | null;
  /** fornecedor ou funcionário; só vai ao banco nas finanças de empresa */
  contactId?: string | null;
}

/** Monta as linhas a inserir; compras parceladas viram uma linha por parcela. */
export function buildTransactionRows(input: TransactionInput, card: CreditCard | null): NewTransaction[] {
  const base: NewTransaction = {
    kind: input.kind,
    description: input.description.trim(),
    amount: cents(input.amount),
    date: input.date,
    category_id: input.kind === "income" || input.kind === "expense" ? input.categoryId : null,
    account_id: input.cardId && input.kind !== "card_payment" ? null : input.accountId,
    card_id: input.cardId,
    to_account_id: input.kind === "transfer" ? input.toAccountId : null,
    invoice_month: null,
    installment_number: null,
    installment_total: null,
    installment_group: null,
    import_id: null,
    notes: input.notes?.trim() || null,
    ...(input.contactId === undefined ? {} : { contact_id: input.contactId }),
  };
  if (!card) return [base];

  const firstInvoice = input.invoiceMonth ?? invoiceMonthFor(input.date, card.closing_day, card.due_day);
  const n = input.kind === "expense" ? Math.max(1, Math.min(48, Math.floor(input.installments))) : 1;
  if (n === 1) return [{ ...base, invoice_month: firstInvoice }];

  const group = crypto.randomUUID();
  return splitInstallments(input.amount, n).map((amount, i) => ({
    ...base,
    amount,
    date: addMonths(input.date, i),
    invoice_month: addMonths(firstInvoice, i),
    installment_number: i + 1,
    installment_total: n,
    installment_group: group,
  }));
}

export async function createTransaction(input: TransactionInput, card: CreditCard | null) {
  const rows = buildTransactionRows(input, card);
  check(await getSupabase().from("transactions").insert(rows.map(owned)));
}

/** Edita um único lançamento (inclusive uma parcela isolada). */
export async function updateTransaction(id: string, input: TransactionInput, card: CreditCard | null, original: Transaction) {
  const [row] = buildTransactionRows({ ...input, installments: 1 }, card);
  const patch: Partial<NewTransaction> = { ...row };
  // mantém os dados de parcelamento e importação do original
  delete patch.installment_number;
  delete patch.installment_total;
  delete patch.installment_group;
  delete patch.import_id;
  if (card && original.card_id === card.id && original.date === input.date && original.invoice_month) {
    patch.invoice_month = original.invoice_month;
  }
  check(await getSupabase().from("transactions").update(patch).eq("id", id));
}

export async function deleteTransaction(id: string) {
  check(await getSupabase().from("transactions").delete().eq("id", id));
}

/** Em lotes, para a lista de ids não estourar o tamanho da URL. */
async function inBatches(ids: string[], run: (batch: string[]) => Promise<void>) {
  for (let i = 0; i < ids.length; i += 100) await run(ids.slice(i, i + 100));
}

export async function deleteTransactions(ids: string[]) {
  await inBatches(ids, async (batch) => {
    check(await getSupabase().from("transactions").delete().in("id", batch));
  });
}

export async function setTransactionsCategory(ids: string[], categoryId: string | null) {
  await inBatches(ids, async (batch) => {
    check(await getSupabase().from("transactions").update({ category_id: categoryId }).in("id", batch));
  });
}

export async function deleteInstallmentGroup(group: string) {
  check(await getSupabase().from("transactions").delete().eq("installment_group", group));
}

export async function insertImported(rows: NewTransaction[]): Promise<number> {
  if (rows.length === 0) return 0;
  const supabase = getSupabase();
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const data = check(
      await supabase
        .from("transactions")
        .upsert(chunk.map(owned), { onConflict: "user_id,import_id", ignoreDuplicates: true })
        .select("id"),
    );
    inserted += data?.length ?? 0;
  }
  return inserted;
}

// ---------------------------------------------------------------------------
// Contas, cartões, categorias e metas
// ---------------------------------------------------------------------------

/** O ícone só vai junto quando muda, para os formulários funcionarem antes da migração dos ícones. */
type WithIcon = { icon?: string | null };

type AccountInput = Pick<Account, "name" | "type" | "color"> &
  Partial<Pick<Account, "initial_balance" | "balance_date" | "balance_checked_at">> &
  WithIcon;
export async function saveAccount(input: AccountInput, id?: string) {
  const supabase = getSupabase();
  if (id) check(await supabase.from("accounts").update(input).eq("id", id));
  else check(await supabase.from("accounts").insert(owned(input)));
}
export async function setAccountArchived(id: string, archived: boolean) {
  check(await getSupabase().from("accounts").update({ archived }).eq("id", id));
}
export async function deleteAccount(id: string) {
  check(await getSupabase().from("accounts").delete().eq("id", id));
}

type CardInput = Pick<CreditCard, "name" | "limit_amount" | "closing_day" | "due_day" | "color"> & WithIcon;
export async function saveCard(input: CardInput, id?: string) {
  const supabase = getSupabase();
  if (id) check(await supabase.from("credit_cards").update(input).eq("id", id));
  else check(await supabase.from("credit_cards").insert(owned(input)));
}
export async function setCardArchived(id: string, archived: boolean) {
  check(await getSupabase().from("credit_cards").update({ archived }).eq("id", id));
}
export async function deleteCard(id: string) {
  check(await getSupabase().from("credit_cards").delete().eq("id", id));
}

type CategoryInput = Pick<Category, "name" | "kind" | "color" | "cost_group"> & WithIcon;
export async function saveCategory(input: CategoryInput, id?: string): Promise<string> {
  const supabase = getSupabase();
  if (id) {
    check(await supabase.from("categories").update(input).eq("id", id));
    return id;
  }
  const created = check(await supabase.from("categories").insert(owned(input)).select("id").single());
  return (created as { id: string }).id;
}
export async function deleteCategory(id: string) {
  check(await getSupabase().from("categories").delete().eq("id", id));
}

type GoalInput = Pick<Goal, "name" | "target_amount" | "deadline" | "color"> & WithIcon & { saved_amount?: number };
export async function saveGoal(input: GoalInput, id?: string) {
  const supabase = getSupabase();
  if (id) check(await supabase.from("goals").update(input).eq("id", id));
  else check(await supabase.from("goals").insert(owned(input)));
}
export async function setGoalSaved(id: string, saved: number) {
  check(await getSupabase().from("goals").update({ saved_amount: cents(Math.max(0, saved)) }).eq("id", id));
}
export async function deleteGoal(id: string) {
  check(await getSupabase().from("goals").delete().eq("id", id));
}

// ---------------------------------------------------------------------------
// Investimentos
// ---------------------------------------------------------------------------

type InvestmentInput = Pick<Investment, "name" | "asset_class" | "institution">;
/** Cria ou altera o ativo; devolve o id. */
export async function saveInvestment(input: InvestmentInput, id?: string): Promise<string> {
  const supabase = getSupabase();
  if (id) {
    check(await supabase.from("investments").update(input).eq("id", id));
    return id;
  }
  const row = check(await supabase.from("investments").insert(owned(input)).select("id").single());
  return (row as { id: string }).id;
}
export async function deleteInvestment(id: string) {
  check(await getSupabase().from("investments").delete().eq("id", id));
}

type MovementInput = Pick<InvestmentMovement, "investment_id" | "kind" | "amount" | "date" | "notes">;
export async function saveMovement(input: MovementInput, id?: string) {
  const supabase = getSupabase();
  const row = { ...input, amount: cents(input.amount) };
  if (id) check(await supabase.from("investment_movements").update(row).eq("id", id));
  else check(await supabase.from("investment_movements").insert(owned(row)));
}
export async function deleteMovement(id: string) {
  check(await getSupabase().from("investment_movements").delete().eq("id", id));
}

// ---------------------------------------------------------------------------
// Atalho do Apple Pay
// ---------------------------------------------------------------------------

export interface ShortcutStatus {
  /** false quando a migração do atalho ainda não foi rodada */
  ready: boolean;
  active: boolean;
  defaultAccountId: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

export async function getShortcutStatus(): Promise<ShortcutStatus> {
  const { data, error } = await getSupabase()
    .from("shortcut_keys")
    .select("default_account_id, created_at, last_used_at")
    .maybeSingle();
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message)) {
      return { ready: false, active: false, defaultAccountId: null, createdAt: null, lastUsedAt: null };
    }
    throw new Error(translateDbError(error.message));
  }
  return {
    ready: true,
    active: !!data,
    defaultAccountId: data?.default_account_id ?? null,
    createdAt: data?.created_at ?? null,
    lastUsedAt: data?.last_used_at ?? null,
  };
}

/** Gera (ou troca) a chave do atalho. Ela só é mostrada esta vez. */
export async function generateShortcutKey(defaultAccountId: string): Promise<string> {
  return check(await getSupabase().rpc("gerar_chave_atalho", { conta_padrao: defaultAccountId })) as string;
}

export async function setShortcutAccount(defaultAccountId: string) {
  check(await getSupabase().rpc("definir_conta_atalho", { conta_padrao: defaultAccountId }));
}

export async function deleteShortcutKey() {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getUser();
  check(await supabase.from("shortcut_keys").delete().eq("user_id", data.user?.id ?? ""));
}

export async function updateProfileName(userId: string, fullName: string) {
  check(await getSupabase().from("profiles").update({ full_name: fullName.trim() }).eq("id", userId));
}

/** Grava a foto de perfil já reduzida, ou remove a atual com null. */
export async function updateProfilePhoto(userId: string, photo: string | null) {
  check(await getSupabase().from("profiles").update({ avatar: photo }).eq("id", userId));
}

// ---------------------------------------------------------------------------
// Lançamentos recorrentes
// ---------------------------------------------------------------------------

export type RecurringInput = Pick<
  RecurringTransaction,
  "kind" | "description" | "amount" | "day_of_month" | "category_id" | "account_id" | "card_id" | "start_month" | "end_month" | "active" | "notes"
>;

export async function saveRecurring(input: RecurringInput, id?: string): Promise<string> {
  const row = {
    ...input,
    description: input.description.trim(),
    amount: cents(input.amount),
    card_id: input.kind === "expense" ? input.card_id : null,
    account_id: input.kind === "expense" && input.card_id ? null : input.account_id,
    notes: input.notes?.trim().slice(0, 280) || null,
  };
  const supabase = getSupabase();
  if (id) {
    check(await supabase.from("recurring_transactions").update(row).eq("id", id));
    return id;
  }
  const created = check(await supabase.from("recurring_transactions").insert(owned(row)).select("id").single());
  return (created as { id: string }).id;
}

export async function deleteRecurring(id: string) {
  check(await getSupabase().from("recurring_transactions").delete().eq("id", id));
}

/** Monta os lançamentos dos meses que já chegaram (função pura, para testes). */
export function buildRecurringRows(r: RecurringTransaction, card: CreditCard | null, now: string = today()): NewTransaction[] {
  return dueOccurrences(r, now).map(({ month, date }) => {
    const [row] = buildTransactionRows(
      {
        kind: r.kind,
        description: r.description,
        amount: r.amount,
        date,
        categoryId: r.category_id,
        accountId: r.card_id ? null : r.account_id,
        cardId: r.card_id,
        toAccountId: null,
        installments: 1,
        notes: r.notes ?? "Lançamento recorrente",
      },
      card,
    );
    return { ...row, import_id: recurringImportId(r.id, month) };
  });
}

/**
 * Cria os lançamentos recorrentes que já venceram e ainda não existem. Usa o
 * import_id para não duplicar, mesmo com dois aparelhos abertos ao mesmo tempo.
 * Devolve quantas recorrências tiveram meses lançados (0 = nada mudou).
 */
export async function materializeRecurring(list: RecurringTransaction[], cards: CreditCard[], now: string = today()): Promise<number> {
  const cardById = new Map(cards.map((c) => [c.id, c]));
  let touched = 0;
  for (const r of list) {
    const card = r.card_id ? cardById.get(r.card_id) ?? null : null;
    if (r.card_id && !card) continue;
    const rows = buildRecurringRows(r, card, now);
    if (rows.length === 0) continue;
    await insertImported(rows);
    const last = monthKey(rows[rows.length - 1].date);
    check(await getSupabase().from("recurring_transactions").update({ last_generated_month: last }).eq("id", r.id));
    touched += 1;
  }
  return touched;
}

/**
 * Cria a recorrência a partir de um lançamento novo ("Repetir todo mês"): o
 * lançamento de hoje já entra marcado como o primeiro mês.
 */
export async function createRecurringFromTransaction(input: TransactionInput, card: CreditCard | null) {
  if (input.kind !== "income" && input.kind !== "expense") throw new Error("Só receitas e despesas podem se repetir.");
  const month = monthKey(input.date);
  const id = await saveRecurring({
    kind: input.kind,
    description: input.description,
    amount: input.amount,
    day_of_month: Number(input.date.slice(8, 10)),
    category_id: input.categoryId,
    account_id: input.accountId,
    card_id: input.cardId,
    start_month: month,
    end_month: null,
    active: true,
    notes: input.notes,
  });
  const [row] = buildTransactionRows({ ...input, installments: 1 }, card);
  check(await getSupabase().from("transactions").insert(owned({ ...row, import_id: recurringImportId(id, month) })));
  check(await getSupabase().from("recurring_transactions").update({ last_generated_month: month }).eq("id", id));
}

// ---------------------------------------------------------------------------
// Limite mensal por categoria
// ---------------------------------------------------------------------------

/** Define o limite da categoria; null ou zero remove. */
export async function saveBudget(categoryId: string, amount: number | null) {
  const supabase = getSupabase();
  if (!amount || amount <= 0) {
    let del = supabase.from("category_budgets").delete().eq("category_id", categoryId);
    if (ledgerOwner) del = del.eq("user_id", ledgerOwner);
    check(await del);
    return;
  }
  check(await supabase.from("category_budgets").upsert(owned({ category_id: categoryId, amount: cents(amount) }), { onConflict: "user_id,category_id" }));
}

export type { CategoryBudget };

// ---------------------------------------------------------------------------
// Compartilhamento
// ---------------------------------------------------------------------------

export interface LedgerMember {
  member_id: string;
  member_email: string;
  created_at: string;
}

export interface SharedLedger {
  owner_id: string;
  name: string;
}

/** Gera um convite de uso único (vale 7 dias) e devolve o código. Sem empresa, vale para as finanças pessoais. */
export async function createInvite(companyId?: string): Promise<string> {
  return check(await getSupabase().rpc("criar_convite", companyId ? { espaco: companyId } : undefined)) as string;
}

export interface InviteView {
  dono: string;
  proprio: boolean;
  /** ausente antes da migração do perfil de empresa */
  empresa?: boolean;
}

export async function viewInvite(code: string): Promise<InviteView> {
  return check(await getSupabase().rpc("ver_convite", { codigo: code })) as InviteView;
}

export async function acceptInvite(code: string): Promise<string> {
  const res = check(await getSupabase().rpc("aceitar_convite", { codigo: code })) as { dono_id: string };
  return res.dono_id;
}

/** Quem tem acesso às finanças `ledgerId` (as minhas ou as de uma empresa). */
export async function listMembers(ledgerId: string): Promise<LedgerMember[]> {
  const { data, error } = await getSupabase()
    .from("ledger_members")
    .select("member_id, member_email, created_at")
    .eq("owner_id", ledgerId)
    .order("created_at");
  if (error) throw new Error(translateDbError(error.message));
  return data as LedgerMember[];
}

/** Finanças de outras pessoas que eu posso abrir (vazio se a migração não foi rodada). As empresas vêm em listCompanies. */
export async function listSharedWithMe(myId: string, companyIds: ReadonlySet<string>): Promise<SharedLedger[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("ledger_members").select("owner_id").eq("member_id", myId);
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message)) return [];
    throw new Error(translateDbError(error.message));
  }
  const ids = (data as Array<{ owner_id: string }>).map((r) => r.owner_id).filter((id) => !companyIds.has(id));
  return ids.length === 0 ? [] : namesOf(ids);
}

async function namesOf(ids: string[]): Promise<SharedLedger[]> {
  const supabase = getSupabase();
  const profiles = check(await supabase.from("profiles").select("id, full_name").in("id", ids)) as Array<{ id: string; full_name: string }>;
  const names = new Map(profiles.map((p) => [p.id, p.full_name]));
  return ids.map((id) => ({ owner_id: id, name: names.get(id)?.trim() || "Sem nome" }));
}

export async function removeMember(myId: string, memberId: string) {
  check(await getSupabase().from("ledger_members").delete().eq("owner_id", myId).eq("member_id", memberId));
}

export async function leaveLedger(ownerId: string, myId: string) {
  check(await getSupabase().from("ledger_members").delete().eq("owner_id", ownerId).eq("member_id", myId));
}

/** Cancela os convites ainda não usados. */
export async function cancelInvites(myId: string) {
  check(await getSupabase().from("ledger_invites").delete().eq("owner_id", myId).is("used_at", null));
}

// ---------------------------------------------------------------------------
// Perfil de empresa
// ---------------------------------------------------------------------------

/** Empresas a que tenho acesso; null se a migração ainda não foi rodada. */
export async function listCompanies(): Promise<Company[] | null> {
  const { data, error } = await getSupabase().from("ledgers").select("id, name, tax_id, created_by").eq("kind", "company").order("created_at");
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message)) return null;
    throw new Error(translateDbError(error.message));
  }
  return data as Company[];
}

export async function createCompany(name: string, taxId: string): Promise<string> {
  return check(await getSupabase().rpc("criar_empresa", { nome: name, cnpj: taxId })) as string;
}

export async function updateCompany(id: string, name: string, taxId: string) {
  check(await getSupabase().from("ledgers").update({ name: name.trim(), tax_id: taxId.trim() || null }).eq("id", id));
}

/** Apaga a empresa e tudo o que há nela. */
export async function deleteCompany(id: string) {
  check(await getSupabase().from("ledgers").delete().eq("id", id));
}

export type ContactInput = Omit<Contact, "id" | "created_at">;
export async function saveContact(input: ContactInput, id?: string) {
  const row = { ...input, salary: cents(input.salary), charges: cents(input.charges), benefits: cents(input.benefits) };
  const supabase = getSupabase();
  if (id) check(await supabase.from("contacts").update(row).eq("id", id));
  else check(await supabase.from("contacts").insert(owned(row)));
}
export async function deleteContact(id: string) {
  check(await getSupabase().from("contacts").delete().eq("id", id));
}

export type BillInput = Pick<Bill, "kind" | "description" | "amount" | "due_date" | "category_id" | "contact_id" | "notes">;
/** Cria a conta; com `months` maior que 1, uma por mês, no mesmo dia. */
export async function createBill(input: BillInput, months = 1) {
  const rows = Array.from({ length: Math.min(60, Math.max(1, months)) }, (_, i) => owned({ ...input, amount: cents(input.amount), due_date: addMonths(input.due_date, i) }));
  check(await getSupabase().from("bills").insert(rows));
}
export async function updateBill(id: string, input: BillInput) {
  check(await getSupabase().from("bills").update({ ...input, amount: cents(input.amount) }).eq("id", id));
}
export async function deleteBill(id: string) {
  check(await getSupabase().from("bills").delete().eq("id", id));
}

/** Quita a conta e cria o lançamento correspondente, numa operação só do banco. */
export async function payBill(id: string, p: { date: string; amount: number; accountId: string | null; card: CreditCard | null }) {
  check(
    await getSupabase().rpc("quitar_conta", {
      conta: id,
      data: p.date,
      valor: cents(p.amount),
      da_conta: p.accountId,
      do_cartao: p.card?.id ?? null,
      mes_fatura: p.card ? invoiceMonthFor(p.date, p.card.closing_day, p.card.due_day) : null,
    }),
  );
}

/** Grava as contas da folha que ainda não existem; devolve quantas entraram. */
export async function insertPayroll(rows: Array<BillInput & { source_key: string }>): Promise<number> {
  if (rows.length === 0) return 0;
  const data = check(await getSupabase().from("bills").upsert(rows.map(owned), { onConflict: "user_id,source_key", ignoreDuplicates: true }).select("id"));
  return data?.length ?? 0;
}

/** Sai da empresa e entra nas finanças pessoais de quem está logado. */
export async function registerProLabore(p: { companyId: string; amount: number; date: string; companyAccount: string; personalAccount: string }) {
  check(
    await getSupabase().rpc("registrar_pro_labore", {
      empresa: p.companyId,
      valor: cents(p.amount),
      data: p.date,
      conta_empresa: p.companyAccount,
      conta_pessoal: p.personalAccount,
    }),
  );
}

/** Contas pessoais de quem está logado, para receber o pró-labore com a empresa aberta. */
export async function listPersonalAccounts(myId: string): Promise<Array<Pick<Account, "id" | "name">>> {
  return check(await getSupabase().from("accounts").select("id, name").eq("user_id", myId).eq("archived", false).order("created_at")) as Array<Pick<Account, "id" | "name">>;
}
