"use client";

import { CalendarPlus, DatabaseZap, Plus, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import { useData } from "@/components/data-provider";
import { toast } from "@/components/toast";
import { Button, EmptyState, ErrorBox, Field, IconButton, MoneyInput, PageHeader, Segmented, Sheet, StatStrip } from "@/components/ui";
import { deleteRecurring, saveRecurring } from "@/lib/api";
import { currentMonth, isValidISODate, monthLabel, shortDate } from "@/lib/dates";
import { buildRemindersCalendar } from "@/lib/ics";
import { formatMoney } from "@/lib/money";
import { monthlyFixed, nextOccurrence } from "@/lib/recurring";
import type { RecurringTransaction } from "@/lib/types";
import { BrandLogo } from "@/components/icons";
import { brandFor } from "@/lib/brands";

function downloadCalendar(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "granaa-lembretes.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // o Safari precisa da URL viva por um instante depois do clique
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function RecorrentesPage() {
  const { recurring, cards, accountById, cardById, planningReady } = useData();
  const [editing, setEditing] = useState<RecurringTransaction | "new" | null>(null);
  const fixed = monthlyFixed(recurring);
  const activeCards = cards.filter((c) => !c.archived);

  if (!planningReady) {
    return (
      <>
        <PageHeader title="Recorrentes" back="/mais" />
        <div className="card">
          <EmptyState
            icon={<DatabaseZap className="size-6" />}
            title="Falta preparar o banco de dados"
            text="Rode no SQL Editor do Supabase o arquivo supabase/migrations/20261211000000_recorrentes_e_orcamentos.sql e abra esta tela de novo."
          />
        </div>
      </>
    );
  }

  const where = (r: RecurringTransaction) =>
    r.card_id ? cardById.get(r.card_id)?.name ?? "Cartão" : accountById.get(r.account_id ?? "")?.name ?? "Conta";

  return (
    <>
      <PageHeader
        title="Recorrentes"
        eye
        back="/mais"
        subtitle="Contas fixas, assinaturas e receitas que se repetem"
        action={
          <IconButton label="Nova recorrência" onClick={() => setEditing("new")} className="fill shrink-0 !text-on-fill">
            <Plus className="size-5" />
          </IconButton>
        }
      />

      <div className="space-y-5">
        <StatStrip
          label="Total fixo por mês"
          items={[
            { label: "Gastos fixos", value: formatMoney(fixed.expense) },
            { label: "Por ano", value: formatMoney(fixed.expense * 12) },
            { label: "Receitas fixas", value: formatMoney(fixed.income) },
          ]}
        />

        <div className="card divide-y divide-line overflow-hidden">
          {recurring.length === 0 ? (
            <EmptyState
              icon={<Repeat className="size-6" />}
              title="Nada se repete ainda"
              text="Cadastre aluguel, internet, assinaturas e salário. O Granaa lança cada um sozinho no dia certo."
              action={
                <button type="button" onClick={() => setEditing("new")} className="font-semibold text-brand">
                  Adicionar recorrência
                </button>
              }
            />
          ) : (
            recurring.map((r) => {
              const next = nextOccurrence(r);
              const brand = brandFor(r.description);
              return (
                <button key={r.id} onClick={() => setEditing(r)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2">
                  {brand ? (
                    <BrandLogo brand={brand} />
                  ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                      <Repeat className="size-5" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${r.active ? "" : "text-muted line-through"}`}>{r.description}</span>
                    <span className="block truncate text-xs text-muted">
                      Todo dia {r.day_of_month} · {where(r)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`num block font-semibold ${r.kind === "income" ? "text-income" : ""}`}>
                      {r.kind === "income" ? "+" : ""}
                      {formatMoney(r.amount)}
                    </span>
                    <span className="block text-xs text-muted">{next ? `próximo ${shortDate(next)}` : r.active ? "encerrada" : "pausada"}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Lembretes no calendário</h2>
          <p className="text-sm text-muted">
            Baixe um arquivo com os vencimentos das faturas e das contas fixas. Ao abrir no iPhone ou no Google Agenda, cada um
            vira um evento que se repete todo mês, com aviso na véspera às 9h. Se mudar uma data ou valor no Granaa, baixe de novo.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            disabled={recurring.every((r) => r.kind !== "expense" || !r.active) && activeCards.length === 0}
            onClick={() => downloadCalendar(buildRemindersCalendar(recurring, cards))}
          >
            <CalendarPlus className="size-4" /> Adicionar lembretes ao calendário
          </Button>
        </section>
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nova recorrência" : "Editar recorrência"}>
        {editing !== null ? <RecurringForm original={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} /> : null}
      </Sheet>
    </>
  );
}

function RecurringForm({ original, onDone }: { original?: RecurringTransaction; onDone: () => void }) {
  const { accounts, cards, categories, reload } = useData();
  const activeAccounts = accounts.filter((a) => !a.archived || a.id === original?.account_id);
  const activeCards = cards.filter((c) => !c.archived || c.id === original?.card_id);
  const [kind, setKind] = useState<"expense" | "income">(original?.kind ?? "expense");
  const [amount, setAmount] = useState<number | null>(original?.amount ?? null);
  const [description, setDescription] = useState(original?.description ?? "");
  const [day, setDay] = useState(original?.day_of_month ?? Number(new Date().getDate()));
  const [source, setSource] = useState(() => {
    if (original?.card_id) return `c:${original.card_id}`;
    if (original?.account_id) return `a:${original.account_id}`;
    return activeAccounts[0] ? `a:${activeAccounts[0].id}` : "";
  });
  const [categoryId, setCategoryId] = useState(original?.category_id ?? "");
  const [start, setStart] = useState((original?.start_month ?? currentMonth()).slice(0, 7));
  const [end, setEnd] = useState(original?.end_month?.slice(0, 7) ?? "");
  const [active, setActive] = useState(original?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const kindCategories = categories.filter((c) => c.kind === kind);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await reload();
      toast(done);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
      setBusy(false);
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || amount <= 0) return setError("Informe um valor maior que zero.");
    if (!description.trim()) return setError("Informe uma descrição.");
    if (!source) return setError("Escolha a conta ou o cartão.");
    if (kind === "income" && source.startsWith("c:")) return setError("Receitas entram numa conta, não no cartão.");
    if (!isValidISODate(`${start}-01`)) return setError("Mês de início inválido.");
    if (end && (!isValidISODate(`${end}-01`) || end < start)) return setError("O mês final precisa ser igual ou depois do inicial.");
    run(() =>
      saveRecurring(
        {
          kind,
          description,
          amount,
          day_of_month: day,
          category_id: categoryId || null,
          account_id: source.startsWith("a:") ? source.slice(2) : null,
          card_id: source.startsWith("c:") ? source.slice(2) : null,
          start_month: `${start}-01`,
          end_month: end ? `${end}-01` : null,
          active,
          notes: original?.notes ?? null,
        },
        original?.id,
      ),
      original ? "Recorrência atualizada" : "Recorrência criada",
    );
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Segmented<"expense" | "income">
        label="Tipo"
        value={kind}
        onChange={(k) => {
          setKind(k);
          setCategoryId("");
          if (k === "income" && source.startsWith("c:")) setSource(activeAccounts[0] ? `a:${activeAccounts[0].id}` : "");
        }}
        options={[
          { value: "expense", label: "Despesa" },
          { value: "income", label: "Receita" },
        ]}
      />
      <Field label="Valor por mês">{(id) => <MoneyInput id={id} value={amount} onChange={setAmount} />}</Field>
      <Field label="Descrição">
        {(id) => (
          <input
            id={id}
            className="field"
            maxLength={140}
            placeholder={kind === "income" ? "Ex.: Salário" : "Ex.: Aluguel, internet, Netflix"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Todo dia" hint="Em meses mais curtos, vale o último dia.">
          {(id) => (
            <select id={id} className="field" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Categoria">
          {(id) => (
            <select id={id} className="field" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Sem categoria</option>
              {kindCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Field label={kind === "income" ? "Entra em" : "Pago com"}>
        {(id) => (
          <select id={id} className="field" value={source} onChange={(e) => setSource(e.target.value)}>
            <optgroup label="Contas">
              {activeAccounts.map((a) => (
                <option key={a.id} value={`a:${a.id}`}>
                  {a.name}
                </option>
              ))}
            </optgroup>
            {kind === "expense" && activeCards.length > 0 ? (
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
      <div className="grid grid-cols-2 gap-3">
        <Field label="Começa em">{(id) => <input id={id} type="month" className="field" value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
        <Field label="Termina em" hint="Vazio: sem fim.">
          {(id) => <input id={id} type="month" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>
      {original ? (
        <label className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span>Ativa (desmarque para pausar sem apagar)</span>
        </label>
      ) : null}
      {original?.last_generated_month ? (
        <p className="text-xs text-muted">
          Já lançada até {monthLabel(original.last_generated_month)}. As mudanças valem para os próximos meses; os lançamentos já
          feitos ficam como estão.
        </p>
      ) : null}
      <ErrorBox>{error}</ErrorBox>
      <Button type="submit" loading={busy} className="w-full">
        Salvar
      </Button>
      {original ? (
        <Button
          type="button"
          variant="danger"
          className="w-full"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Apagar "${original.description}"? Os lançamentos já feitos continuam em Lançamentos.`))
              run(() => deleteRecurring(original.id), "Recorrência apagada");
          }}
        >
          <Trash2 className="size-4" /> Apagar recorrência
        </Button>
      ) : null}
    </form>
  );
}
