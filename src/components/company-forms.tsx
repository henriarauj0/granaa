"use client";

// Formulários e linhas do perfil de empresa: contas a pagar e a receber,
// fornecedores, funcionários, folha do mês e pró-labore.

import { CalendarClock, CheckCircle2, ChevronRight, CircleAlert, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createBill,
  deleteBill,
  deleteContact,
  insertPayroll,
  listPersonalAccounts,
  payBill,
  registerProLabore,
  saveContact,
  updateBill,
  type BillInput,
} from "@/lib/api";
import { billStatus, dueText, payrollRows } from "@/lib/company";
import { currentMonth, isValidISODate, monthLabel, today } from "@/lib/dates";
import { invoiceMonthFor } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import type { Bill, Contact, ContactKind } from "@/lib/types";
import { useAuth } from "./auth-provider";
import { useData } from "./data-provider";
import { toast } from "./toast";
import { Button, ErrorBox, Field, MoneyInput, MonthSwitcher } from "./ui";

/** Grava, recarrega os dados, avisa e fecha; se falhar, mostra o erro e mantém o formulário. */
function useSave(onDone: () => void) {
  const { reload } = useData();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  async function save(fn: () => Promise<unknown>, message: string) {
    setSaving(true);
    setError(null);
    try {
      await fn();
      await reload();
      toast(message);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
      setSaving(false);
    }
  }
  return { error, setError, saving, save };
}

/** Lista de fornecedores e funcionários; os arquivados só aparecem se já estiverem escolhidos. */
export function ContactSelect({ id, value, onChange }: { id: string; value: string; onChange: (id: string) => void }) {
  const { contacts } = useData();
  const shown = contacts.filter((c) => c.active || c.id === value);
  const group = (kind: ContactKind, label: string) => {
    const list = shown.filter((c) => c.kind === kind);
    return list.length === 0 ? null : (
      <optgroup label={label}>
        {list.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </optgroup>
    );
  };
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Nenhum</option>
      {group("supplier", "Fornecedores")}
      {group("employee", "Funcionários")}
    </select>
  );
}

// ---------------------------------------------------------------------------
// Contas a pagar e a receber
// ---------------------------------------------------------------------------

export function BillRow({ bill: b, onOpen, paidAmount }: { bill: Bill; onOpen: (b: Bill) => void; paidAmount?: number }) {
  const { contactById } = useData();
  const status = billStatus(b);
  const contact = b.contact_id ? contactById.get(b.contact_id)?.name : null;
  const Icon = status === "paid" ? CheckCircle2 : status === "overdue" ? CircleAlert : CalendarClock;
  const body = (
    <>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${status === "overdue" ? "bg-danger-soft text-expense" : "bg-brand-soft text-brand"}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{b.description}</span>
        <span className="block truncate text-xs">
          <span className={status === "overdue" ? "font-semibold text-expense" : "text-muted"}>{dueText(b)}</span>
          {contact && !b.description.includes(contact) ? <span className="text-muted"> · {contact}</span> : null}
        </span>
      </span>
      <span className="num shrink-0 text-sm font-semibold">{formatMoney(paidAmount ?? b.amount)}</span>
      <ChevronRight className="-mr-1 size-4 shrink-0 text-muted" aria-hidden />
    </>
  );
  const shell = "flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2";
  return b.transaction_id ? (
    <Link href={`/lancamentos/${b.transaction_id}`} className={shell}>
      {body}
    </Link>
  ) : (
    <button type="button" className={shell} onClick={() => onOpen(b)}>
      {body}
    </button>
  );
}

export function BillForm({ bill, kind, contactId, onDone }: { bill?: Bill; kind: Bill["kind"]; contactId?: string; onDone: () => void }) {
  const { categories } = useData();
  const { error, setError, saving, save } = useSave(onDone);
  const [amount, setAmount] = useState<number | null>(bill?.amount ?? null);
  const [description, setDescription] = useState(bill?.description ?? "");
  const [due, setDue] = useState(bill?.due_date ?? today());
  const [contact, setContact] = useState(bill?.contact_id ?? contactId ?? "");
  const [category, setCategory] = useState(bill?.category_id ?? "");
  const [notes, setNotes] = useState(bill?.notes ?? "");
  const [months, setMonths] = useState(1);
  const pay = kind === "expense";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!amount || amount <= 0) return setError("Informe um valor maior que zero.");
    if (!description.trim()) return setError("Informe uma descrição.");
    if (!isValidISODate(due)) return setError("Informe a data de vencimento.");
    const input: BillInput = {
      kind,
      description: description.trim(),
      amount,
      due_date: due,
      category_id: category || null,
      contact_id: contact || null,
      notes: notes.trim() || null,
    };
    save(() => (bill ? updateBill(bill.id, input) : createBill(input, months)), bill ? "Conta atualizada" : months > 1 ? `${months} contas criadas` : "Conta criada");
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Valor">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} large />}</Field>
      <Field label="Descrição">
        {(id) => (
          <input
            id={id}
            className="field"
            maxLength={140}
            placeholder={pay ? "Ex.: Aluguel da loja" : "Ex.: Pedido do cliente João"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <Field label="Vencimento">{(id) => <input id={id} type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
      {pay ? <Field label="Fornecedor ou funcionário (opcional)">{(id) => <ContactSelect id={id} value={contact} onChange={setContact} />}</Field> : null}
      <Field label="Categoria">
        {(id) => (
          <select id={id} className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Sem categoria</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        )}
      </Field>
      {bill ? null : (
        <Field label="Repetir" hint={months > 1 ? "Cria uma conta por mês, no mesmo dia. Cada uma pode ser alterada depois." : undefined}>
          {(id) => (
            <select id={id} className="field" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 10, 12, 24].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "Só esta vez" : `Por ${n} meses`}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field label="Observação (opcional)">
        {(id) => <textarea id={id} className="field min-h-20" maxLength={280} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={saving} className="w-full">
        {bill ? "Salvar alterações" : pay ? "Criar conta a pagar" : "Criar conta a receber"}
      </Button>
      {bill ? (
        <Button
          type="button"
          variant="danger"
          className="w-full"
          disabled={saving}
          onClick={() => window.confirm(`Excluir a conta "${bill.description}"?`) && save(() => deleteBill(bill.id), "Conta excluída")}
        >
          <Trash2 className="size-4" /> Excluir conta
        </Button>
      ) : null}
    </form>
  );
}

/** Conta em aberto: quitar (cria o lançamento) ou passar para a edição. */
export function PayBillForm({ bill, onEdit, onDone }: { bill: Bill; onEdit: () => void; onDone: () => void }) {
  const { accounts, cards } = useData();
  const { error, setError, saving, save } = useSave(onDone);
  const pay = bill.kind === "expense";
  const activeAccounts = accounts.filter((a) => !a.archived);
  const activeCards = pay ? cards.filter((c) => !c.archived) : [];
  const [amount, setAmount] = useState<number | null>(bill.amount);
  const [date, setDate] = useState(today());
  const [source, setSource] = useState(activeAccounts[0] ? `a:${activeAccounts[0].id}` : activeCards[0] ? `c:${activeCards[0].id}` : "");
  const card = source.startsWith("c:") ? (activeCards.find((c) => c.id === source.slice(2)) ?? null) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!amount || amount <= 0) return setError("Informe um valor maior que zero.");
    if (!isValidISODate(date)) return setError("Data inválida.");
    if (!source) return setError(pay ? "Cadastre uma conta ou um cartão antes de pagar." : "Cadastre uma conta antes de receber.");
    save(() => payBill(bill.id, { date, amount, accountId: card ? null : source.slice(2), card }), pay ? "Conta paga e lançada" : "Recebimento lançado");
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <p className="font-medium">{bill.description}</p>
        <p className={`text-sm ${billStatus(bill) === "overdue" ? "text-expense" : "text-muted"}`}>
          {dueText(bill)} · {formatMoney(bill.amount)}
        </p>
        {bill.notes ? <p className="mt-1 text-sm text-ink-2">{bill.notes}</p> : null}
      </div>
      <Field label={pay ? "Valor pago" : "Valor recebido"} hint="Com juros ou desconto, informe o valor final.">
        {(id) => <MoneyInput id={id} value={amount} onChange={setAmount} large />}
      </Field>
      <Field label={pay ? "Data do pagamento" : "Data do recebimento"}>
        {(id) => <input id={id} type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />}
      </Field>
      <Field
        label={pay ? "Pago com" : "Entrou em"}
        hint={card && isValidISODate(date) ? `Entra na fatura de ${monthLabel(invoiceMonthFor(date, card.closing_day, card.due_day)).toLowerCase()}.` : undefined}
      >
        {(id) => (
          <select id={id} className="field" value={source} onChange={(e) => setSource(e.target.value)}>
            <optgroup label={pay ? "Contas (débito, Pix, boleto)" : "Contas"}>
              {activeAccounts.map((a) => (
                <option key={a.id} value={`a:${a.id}`}>
                  {a.name}
                </option>
              ))}
            </optgroup>
            {activeCards.length > 0 ? (
              <optgroup label="Cartões de crédito">
                {activeCards.map((c) => (
                  <option key={c.id} value={`c:${c.id}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        )}
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={saving} className="w-full">
        {pay ? "Marcar como paga" : "Marcar como recebida"}
      </Button>
      <Button type="button" variant="ghost" className="w-full" disabled={saving} onClick={onEdit}>
        Editar ou excluir
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Fornecedores e funcionários
// ---------------------------------------------------------------------------

export function ContactForm({ contact, kind, onDone, onDeleted }: { contact?: Contact; kind: ContactKind; onDone: () => void; onDeleted?: () => void }) {
  const { error, setError, saving, save } = useSave(onDone);
  const employee = kind === "employee";
  const [name, setName] = useState(contact?.name ?? "");
  const [taxId, setTaxId] = useState(contact?.tax_id ?? "");
  const [role, setRole] = useState(contact?.role ?? "");
  const [salary, setSalary] = useState<number | null>(contact?.salary || null);
  const [charges, setCharges] = useState<number | null>(contact?.charges || null);
  const [benefits, setBenefits] = useState<number | null>(contact?.benefits || null);
  const [payDay, setPayDay] = useState(contact?.pay_day ?? 5);
  const [active, setActive] = useState(contact?.active ?? true);
  const [notes, setNotes] = useState(contact?.notes ?? "");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Informe o nome.");
    save(
      () =>
        saveContact(
          {
            kind,
            name: name.trim(),
            tax_id: employee ? null : taxId.trim() || null,
            role: role.trim() || null,
            salary: salary ?? 0,
            charges: charges ?? 0,
            benefits: benefits ?? 0,
            pay_day: payDay,
            active,
            notes: notes.trim() || null,
          },
          contact?.id,
        ),
      contact ? "Cadastro atualizado" : employee ? "Funcionário cadastrado" : "Fornecedor cadastrado",
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nome">{(id) => <input id={id} className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label={employee ? "Cargo (opcional)" : "O que fornece (opcional)"}>
        {(id) => (
          <input id={id} className="field" maxLength={60} placeholder={employee ? "Ex.: Atendente" : "Ex.: Farinha e fermento"} value={role} onChange={(e) => setRole(e.target.value)} />
        )}
      </Field>
      {employee ? (
        <>
          <Field label="Salário por mês">{(id) => <MoneyInput id={id} value={salary} onChange={setSalary} />}</Field>
          <Field label="Encargos por mês (INSS, FGTS)" hint="Informe o valor calculado pelo contador. O app não calcula a folha.">
            {(id) => <MoneyInput id={id} value={charges} onChange={setCharges} />}
          </Field>
          <Field label="Benefícios por mês (vale-transporte, refeição)">{(id) => <MoneyInput id={id} value={benefits} onChange={setBenefits} />}</Field>
          <Field label="Dia do pagamento" hint="Nos meses mais curtos, vale o último dia.">
            {(id) => (
              <select id={id} className="field" value={payDay} onChange={(e) => setPayDay(Number(e.target.value))}>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Dia {d}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      ) : (
        <Field label="CNPJ ou CPF (opcional)">
          {(id) => <input id={id} className="field num" inputMode="numeric" maxLength={20} value={taxId} onChange={(e) => setTaxId(e.target.value)} />}
        </Field>
      )}
      <Field label="Observação (opcional)">
        {(id) => <textarea id={id} className="field min-h-20" maxLength={280} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      {contact ? (
        <label className="flex min-h-11 items-center gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
          <input type="checkbox" className="size-5 accent-brand" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span>
            <span className="block font-medium">{employee ? "Trabalha na empresa" : "Fornecedor ativo"}</span>
            <span className="text-muted">{employee ? "Desligado, sai da folha e das listas; o histórico fica." : "Desligado, sai das listas; o histórico fica."}</span>
          </span>
        </label>
      ) : null}
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={saving} className="w-full">
        Salvar
      </Button>
      {contact ? (
        <Button
          type="button"
          variant="danger"
          className="w-full"
          disabled={saving}
          onClick={() => {
            if (!window.confirm(`Excluir ${contact.name}? Os lançamentos continuam, mas sem o nome ligado a eles. Para manter o histórico, prefira desativar.`)) return;
            save(async () => {
              await deleteContact(contact.id);
              onDeleted?.();
            }, "Cadastro excluído");
          }}
        >
          <Trash2 className="size-4" /> Excluir cadastro
        </Button>
      ) : null}
    </form>
  );
}

/** Gera as contas a pagar da folha; o que já foi gerado naquele mês não se repete. */
export function PayrollForm({ onDone }: { onDone: () => void }) {
  const { contacts, categories, bills } = useData();
  const { error, saving, save } = useSave(onDone);
  const [month, setMonth] = useState(currentMonth());
  const rows = useMemo(() => payrollRows(contacts, categories, month), [contacts, categories, month]);
  const existing = useMemo(() => new Set(bills.map((b) => b.source_key)), [bills]);
  const pending = rows.filter((r) => !existing.has(r.source_key));
  const total = pending.reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Cria as contas a pagar com vencimento no mês escolhido: salário e benefícios no dia de cada pessoa, encargos no dia 20. Depois você pode mudar valor e data de cada uma.
      </p>
      <MonthSwitcher month={month} onChange={setMonth} />
      {pending.length === 0 ? (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
          {rows.length === 0 ? "Nenhum funcionário ativo com valores preenchidos." : "A folha deste mês já foi gerada."}
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line px-4">
          {pending.map((r) => (
            <li key={r.source_key} className="flex justify-between gap-3 py-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.description}</span>
                <span className="text-xs text-muted">Vence dia {Number(r.due_date.slice(8))}</span>
              </span>
              <span className="num shrink-0">{formatMoney(r.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <ErrorBox>{error}</ErrorBox>
      <Button className="w-full" loading={saving} disabled={pending.length === 0} onClick={() => save(() => insertPayroll(pending), "Folha enviada para A pagar")}>
        {pending.length === 0 ? "Nada a gerar" : `Gerar ${pending.length === 1 ? "1 conta" : `${pending.length} contas`} · ${formatMoney(total)}`}
      </Button>
    </div>
  );
}

/** Um registro só: sai da conta da empresa e entra numa conta pessoal de quem está logado. */
export function ProLaboreForm({ onDone }: { onDone: () => void }) {
  const { session } = useAuth();
  const { accounts, ledger } = useData();
  const { error, setError, saving, save } = useSave(onDone);
  const activeAccounts = accounts.filter((a) => !a.archived);
  const [personal, setPersonal] = useState<Array<{ id: string; name: string }> | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today());
  const [from, setFrom] = useState(activeAccounts[0]?.id ?? "");
  const [chosen, setChosen] = useState("");
  const to = chosen || personal?.[0]?.id || "";
  const myId = session?.user.id;

  useEffect(() => {
    if (!myId) return;
    listPersonalAccounts(myId)
      .then(setPersonal)
      .catch((e) => setError(e instanceof Error ? e.message : "Não foi possível carregar suas contas pessoais."));
  }, [myId, setError]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!amount || amount <= 0) return setError("Informe um valor maior que zero.");
    if (!isValidISODate(date)) return setError("Data inválida.");
    if (!from || !to) return setError("Escolha a conta da empresa e a sua conta pessoal.");
    save(() => registerProLabore({ companyId: ledger.owner, amount, date, companyAccount: from, personalAccount: to }), "Pró-labore registrado nos dois perfis");
  }

  const select = (id: string, value: string, onChange: (v: string) => void, list: Array<{ id: string; name: string }>) => (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {list.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-2">
        O valor sai da empresa e entra nas suas finanças pessoais. São dois lançamentos: se precisar corrigir ou excluir, faça isso nos dois perfis.
      </p>
      <Field label="Valor">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} large />}</Field>
      <Field label="Data">{(id) => <input id={id} type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Field label="Sai da conta da empresa">{(id) => select(id, from, setFrom, activeAccounts)}</Field>
      <Field label="Entra na sua conta pessoal">{(id) => select(id, to, setChosen, personal ?? [])}</Field>
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={saving} disabled={!personal} className="w-full">
        Registrar pró-labore
      </Button>
    </form>
  );
}

