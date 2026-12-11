"use client";

import { AlertTriangle, CalendarClock, ChevronRight, CreditCard, Equal, Menu, Repeat, Target, TrendingDown, TrendingUp, Upload, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { useData } from "@/components/data-provider";
import { TransactionRow } from "@/components/transaction-row";
import { Badge, Collapsible, EmptyState, MonthSwitcher, ProgressBar, ROUND, StatStrip } from "@/components/ui";
import { budgetStatuses, type BudgetStatus } from "@/lib/budgets";
import { addDays, currentMonth, fullDate, monthKey, monthLabel, shortDate, today } from "@/lib/dates";
import { currentInvoiceMonth, goalProgress, invoiceSummary, monthSpending, type MonthSpending } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import { upcomingDues } from "@/lib/recurring";

export default function InicioPage() {
  const { profile, cards, transactions, goals, categories, budgets, recurring, planningReady, ledger, switchLedger } = useData();
  const [month, setMonth] = useState(currentMonth());

  const firstName = profile?.full_name?.split(" ")[0] ?? "";
  const spending = useMemo(() => monthSpending(transactions, month), [transactions, month]);
  const limits = useMemo(() => budgetStatuses(budgets, categories, transactions, month), [budgets, categories, transactions, month]);
  const isCurrentMonth = month === currentMonth();
  const dues = useMemo(() => (isCurrentMonth ? upcomingDues(recurring, cards, transactions) : []), [isCurrentMonth, recurring, cards, transactions]);
  const monthTx = transactions.filter((t) => monthKey(t.date) === month).slice(0, 5);
  const biggest = transactions.reduce(
    (max, t) => (t.kind === "expense" && monthKey(t.date) === month && t.amount > max ? t.amount : max),
    0,
  );
  const activeCards = cards.filter((c) => !c.archived);
  const openInvoices = activeCards.reduce((sum, c) => sum + invoiceSummary(c, currentInvoiceMonth(c), transactions).total, 0);
  const averageGoal = goals.length
    ? Math.round((goals.reduce((sum, g) => sum + goalProgress(g.saved_amount, g.target_amount), 0) / goals.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Olá{firstName ? `, ${firstName}` : ""}</p>
          <h1 className="text-title font-medium tracking-tight">{ledger.isShared ? `Gastos de ${ledger.ownerName?.split(" ")[0]}` : "Seus gastos"}</h1>
          {ledger.shared.length > 0 ? (
            <select
              aria-label="Finanças abertas"
              className="mt-1 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-2"
              value={ledger.owner}
              onChange={(e) => switchLedger(e.target.value)}
            >
              <option value={profile?.id ?? ""}>Minhas finanças</option>
              {ledger.shared.map((l) => (
                <option key={l.owner_id} value={l.owner_id}>
                  Finanças de {l.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <Link href="/mais" aria-label="Mais opções" title="Mais opções" className={`size-12 ${ROUND}`}>
          <Menu className="size-5" />
        </Link>
      </header>

      <MonthSwitcher month={month} onChange={setMonth} />

      {/* Gastos do mês */}
      <section className="rounded-3xl bg-hero p-5 text-on-hero shadow-lg" aria-label="Gastos do mês">
        <p className="text-sm opacity-80">Gastos em {monthLabel(month, false).toLowerCase()}</p>
        <p className="num mt-1 text-4xl font-bold tracking-tight">{formatMoney(spending.total)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {spending.comparison ? <Comparison c={spending.comparison} /> : null}
          <Link
            href={`/lancamentos?mes=${month.slice(0, 7)}&tipo=expense`}
            className="inline-flex min-h-11 items-center rounded-full bg-black/15 px-4 text-sm font-semibold"
          >
            Ver gastos →
          </Link>
        </div>
      </section>

      <StatStrip
        label="Gastos do mês em números"
        items={[
          { label: "Por dia", value: spending.dailyAverage === null ? "—" : formatMoney(spending.dailyAverage) },
          { label: "Despesas", value: spending.count },
          { label: "Maior gasto", value: biggest > 0 ? formatMoney(biggest) : "—" },
        ]}
      />

      {/* Próximos vencimentos (só no mês atual) */}
      {dues.length > 0 ? (
        <section aria-labelledby="venc-h">
          <SectionTitle id="venc-h" title="Próximos vencimentos" href="/recorrentes" />
          <div className="card divide-y divide-line">
            {dues.map((d) => (
              <Link key={d.key} href={d.href} className="flex items-center gap-3 p-4">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                    d.overdue ? "bg-danger-soft text-expense" : "bg-brand-soft text-brand"
                  }`}
                >
                  {d.kind === "invoice" ? <CreditCard className="size-5" /> : <Repeat className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.label}</span>
                  <span className={`text-xs ${d.overdue ? "font-semibold text-expense" : "text-muted"}`}>
                    {d.overdue ? `Venceu em ${fullDate(d.date)}` : dueLabel(d.date)}
                  </span>
                </span>
                <span className="num font-semibold">{formatMoney(d.amount)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Limites por categoria */}
      {limits.length > 0 ? (
        <section aria-labelledby="lim-h">
          <SectionTitle id="lim-h" title="Limites do mês" href="/categorias" />
          <div className="card space-y-4 p-4">
            {limits.map((l) => (
              <LimitRow key={l.category.id} l={l} />
            ))}
          </div>
        </section>
      ) : planningReady && isCurrentMonth ? (
        <Link href="/categorias" className="card flex items-center gap-3 p-4 text-sm">
          <CalendarClock className="size-5 shrink-0 text-brand" />
          <span className="flex-1 text-ink-2">Defina um limite por mês para as categorias e acompanhe aqui.</span>
          <ChevronRight className="size-4 text-muted" />
        </Link>
      ) : null}

      {/* Gastos por categoria */}
      <section aria-labelledby="cat-h">
        <SectionTitle id="cat-h" title="Gastos por categoria" />
        <div className="card p-4">
          <CategoryBreakdown month={month} />
        </div>
      </section>

      {/* Últimos lançamentos */}
      <section aria-labelledby="ult-h">
        <SectionTitle id="ult-h" title="Lançamentos do mês" href="/lancamentos" />
        <div className="card p-2">
          {monthTx.length === 0 ? (
            <EmptyState
              icon={<Wallet className="size-6" />}
              title="Nada por aqui"
              text="Registre um gasto pelo botão + ou importe um extrato."
              action={
                <Link href="/importar" className="inline-flex items-center gap-1 font-semibold text-brand">
                  <Upload className="size-4" /> Importar extrato
                </Link>
              }
            />
          ) : (
            monthTx.map((t) => <TransactionRow key={t.id} t={t} showDate />)
          )}
        </div>
      </section>

      {/* Faturas: uma linha com o total; abre para ver cada cartão */}
      <section aria-label="Faturas">
        <Collapsible
          title="Faturas"
          summary={
            activeCards.length === 0
              ? "Nenhum cartão cadastrado"
              : `${formatMoney(openInvoices)} em ${activeCards.length === 1 ? "1 cartão" : `${activeCards.length} cartões`}`
          }
          href="/cartoes"
          hrefLabel="Ver cartões"
        >
          {activeCards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="size-6" />}
              title="Nenhum cartão cadastrado"
              text="Cadastre seus cartões para acompanhar as faturas."
              action={<Link href="/cartoes" className="font-semibold text-brand">Adicionar cartão</Link>}
            />
          ) : (
            <div className="divide-y divide-line">
              {activeCards.map((card) => {
                const inv = invoiceSummary(card, currentInvoiceMonth(card), transactions);
                return (
                  <Link key={card.id} href={`/cartoes/${card.id}`} className="flex min-h-14 items-center gap-3 p-4">
                    <span className="h-8 w-12 shrink-0 rounded-md" style={{ background: card.color }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{card.name}</span>
                      <span className="text-xs text-muted">Vence {fullDate(inv.dueDate)}</span>
                    </span>
                    <span className="text-right">
                      <span className="num block font-semibold">{formatMoney(inv.total)}</span>
                      <Badge tone="neutral">fatura aberta</Badge>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Collapsible>
      </section>

      {/* Metas: uma linha com o andamento; abre para ver cada meta */}
      <section aria-label="Metas">
        <Collapsible
          title="Metas"
          summary={goals.length === 0 ? "Nenhuma meta ainda" : `${goals.length === 1 ? "1 meta" : `${goals.length} metas`} · média de ${averageGoal}% do valor-alvo`}
          href="/metas"
          hrefLabel="Ver metas"
        >
          {goals.length === 0 ? (
            <EmptyState
              icon={<Target className="size-6" />}
              title="Nenhuma meta ainda"
              text="Defina um valor-alvo e acompanhe quanto já acumulou."
              action={<Link href="/metas" className="font-semibold text-brand">Criar meta</Link>}
            />
          ) : (
            <div className="space-y-4 p-4">
              {goals.slice(0, 3).map((g) => {
                const p = goalProgress(g.saved_amount, g.target_amount);
                return (
                  <div key={g.id}>
                    <div className="mb-1.5 flex justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{g.name}</span>
                      <span className="num shrink-0 text-muted">
                        {formatMoney(g.saved_amount)} de {formatMoney(g.target_amount)}
                      </span>
                    </div>
                    <ProgressBar value={p} color={g.color} label={`Progresso da meta ${g.name}`} />
                  </div>
                );
              })}
            </div>
          )}
        </Collapsible>
      </section>
    </div>
  );
}

/** "Hoje", "Amanhã" ou "Vence em 15 dez". */
function dueLabel(date: string): string {
  const t = today();
  if (date === t) return "Vence hoje";
  if (date === addDays(t, 1)) return "Vence amanhã";
  return `Vence em ${shortDate(date)}`;
}

function LimitRow({ l }: { l: BudgetStatus }) {
  const color = l.level === "estourado" ? "var(--expense)" : l.level === "alerta" ? "var(--warning)" : l.category.color;
  const rest = l.limit - l.spent;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 font-medium">
          {l.level === "estourado" ? <AlertTriangle className="size-4 shrink-0 text-expense" aria-label="Acima do limite" /> : null}
          <span className="truncate">{l.category.name}</span>
        </span>
        <span className="num shrink-0 text-muted">
          {formatMoney(l.spent)} de {formatMoney(l.limit)}
        </span>
      </div>
      <ProgressBar value={l.ratio} color={color} label={`Limite de ${l.category.name}`} />
      <p className={`mt-1 text-xs ${l.level === "estourado" ? "font-semibold text-expense" : l.level === "alerta" ? "text-warning" : "text-muted"}`}>
        {rest >= 0 ? `Faltam ${formatMoney(rest)}` : `Passou ${formatMoney(-rest)} do limite`}
        {l.level === "alerta" ? ` · ${Math.round(l.ratio * 100)}% usado` : ""}
      </p>
    </div>
  );
}

/** "R$ 10,00 a mais que em novembro até o dia 2 (+8%)" */
function Comparison({ c }: { c: NonNullable<MonthSpending["comparison"]> }) {
  const previous = monthLabel(c.previousMonth, false).toLowerCase();
  const until = c.upToDay ? ` até o dia ${c.upToDay}` : "";
  const pct = Math.round(Math.abs(c.percent) * 100);
  const same = Math.abs(c.diff) < 0.005;
  const Icon = same ? Equal : c.diff > 0 ? TrendingUp : TrendingDown;
  const text = same
    ? `Igual a ${previous}${until}`
    : `${formatMoney(Math.abs(c.diff))} a ${c.diff > 0 ? "mais" : "menos"} que em ${previous}${until} (${c.diff > 0 ? "+" : "−"}${pct}%)`;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {text}
    </span>
  );
}

function SectionTitle({ id, title, href }: { id: string; title: string; href?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand">
          Ver tudo <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}
