"use client";

import { AlertTriangle, Bell, ChevronRight, CreditCard, Info, Menu, Repeat, Sparkles, Target, TrendingDown, TrendingUp, Upload, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { CardInvoiceBlock } from "@/components/card-invoice";
import { AreaSpark, BalanceBars, Gauge } from "@/components/charts";
import { useData } from "@/components/data-provider";
import { BrandLogo, IconStack, payeeIcon } from "@/components/icons";
import { Avatar } from "@/components/avatar";
import { brandFor } from "@/lib/brands";
import { ComparisonLine, PeriodNav } from "@/components/period";
import { TransactionRow } from "@/components/transaction-row";
import { Collapsible, EmptyState, EyeButton, Pills, ProgressBar, ROUND, Sheet } from "@/components/ui";
import { budgetLevel, budgetStatuses, type BudgetStatus } from "@/lib/budgets";
import { addDays, currentMonth, fullDate, monthKey, monthLabel, shortDate, today } from "@/lib/dates";
import { currentInvoiceMonth, goalProgress, invoiceSummary, periodSummary } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import { monthlyFixed, upcomingDues, type UpcomingDue } from "@/lib/recurring";
import { analyzeSpending, cashFlow, dailyTotals, periodFor, shiftPeriod, spendingInsights, type Insight, type Range } from "@/lib/spending";

export default function InicioPage() {
  const { profile, cards, accountById, cardById, transactions, goals, categories, budgets, recurring, planningReady, ledger, switchLedger } = useData();
  const [range, setRange] = useState<Range>("mes");
  const [anchor, setAnchor] = useState(today());
  const [alertsOpen, setAlertsOpen] = useState(false);

  const period = useMemo(() => periodFor(range, anchor), [range, anchor]);
  const s = useMemo(() => analyzeSpending(transactions, categories, period), [transactions, categories, period]);
  // limites e fluxo de caixa são mensais: seguem o mês em que o período termina, sem passar do atual
  const month = [monthKey(period.end), currentMonth()].sort()[0];
  const limits = useMemo(() => budgetStatuses(budgets, categories, transactions, month), [budgets, categories, transactions, month]);
  const flow = useMemo(() => cashFlow(transactions, month), [transactions, month]);
  const dues = useMemo(() => upcomingDues(recurring, cards, transactions), [recurring, cards, transactions]);
  const over = useMemo(
    () => budgetStatuses(budgets, categories, transactions, currentMonth()).filter((l) => l.level !== "ok"),
    [budgets, categories, transactions],
  );
  const series = useMemo(() => {
    if (range !== "mes") return s.buckets;
    const now = today();
    return dailyTotals(s.items, period.start, period.start <= now && now < period.end ? now : period.end);
  }, [range, s, period]);

  // contas e cartões que tiveram gasto no período
  const sources = useMemo(() => {
    const used = new Map<string, { key: string; icon?: string | null; name: string; color: string; fallback: typeof CreditCard }>();
    for (const t of s.items) {
      if (t.kind !== "expense") continue;
      const card = t.card_id ? cardById.get(t.card_id) : null;
      const from = card ?? (t.account_id ? accountById.get(t.account_id) : null);
      if (from) used.set(from.id, { key: from.id, icon: from.icon, name: from.name, color: from.color, fallback: card ? CreditCard : Wallet });
    }
    return [...used.values()];
  }, [s, cardById, accountById]);

  const name = ledger.isShared ? `Finanças de ${ledger.ownerName}` : (profile?.full_name ?? "");
  const activeCards = cards.filter((c) => !c.archived);
  const fixed = recurring.filter((r) => r.active && r.kind === "expense");
  const balance = periodSummary(s.items).balance;
  const insights = spendingInsights(s, period, categories, budgets);
  const recent = s.items.slice(0, 5);
  const averageGoal = goals.length
    ? Math.round((goals.reduce((sum, g) => sum + goalProgress(g.saved_amount, g.target_amount), 0) / goals.length) * 100)
    : 0;
  const alerts = dues.length + over.length;
  const analysisHref = `/gastos?periodo=${range}&data=${period.start}`;
  const listHref =
    range === "semana" ? `/lancamentos?semana=${period.start}` : range === "mes" ? `/lancamentos?mes=${period.start.slice(0, 7)}` : "/lancamentos";

  const limitTotal = limits.reduce((sum, l) => sum + l.limit, 0);
  const limitSpent = limits.reduce((sum, l) => sum + l.spent, 0);
  const limitRatio = limitTotal > 0 ? limitSpent / limitTotal : 0;
  const limitTone = budgetLevel(limitRatio);

  return (
    <div className="space-y-8">
      {/* Topo verde. Escuro nos dois temas, por isso .scope-dark */}
      <div className={`hero scope-dark -mx-4 rounded-b-[36px] px-4 pb-6 sm:-mx-6 sm:px-6 ${ledger.isShared ? "rounded-t-[36px] pt-5" : "-mt-6 pt-6"}`}>
        <header className="flex items-center gap-3">
          <Link href="/mais#perfil" aria-label="Seu perfil" title="Seu perfil" className="rounded-full">
            <Avatar photo={ledger.isShared ? null : profile?.avatar} name={ledger.ownerName ?? name} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink-2">Boas-vindas</p>
            {ledger.shared.length > 0 ? (
              <select
                aria-label="Finanças abertas"
                className="-ml-1 min-h-7 max-w-full truncate rounded-lg bg-transparent px-1 font-medium"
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
            ) : (
              <p className="truncate font-medium">{name || "Granaa"}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            aria-label={alerts > 0 ? `Avisos: ${alerts}` : "Avisos: nenhum"}
            className={`relative size-11 ${ROUND}`}
          >
            <Bell className="size-5" />
            {alerts > 0 ? <span className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-brand ring-2 ring-surface" aria-hidden /> : null}
          </button>
          <Link href="/mais" aria-label="Mais opções" title="Mais opções" className={`size-11 ${ROUND}`}>
            <Menu className="size-5" />
          </Link>
        </header>

        <div className="mt-6">
          <Pills<Range>
            label="Período"
            value={range}
            onChange={(r) => {
              setRange(r);
              setAnchor(today());
            }}
            options={[
              { value: "semana", label: "Semana" },
              { value: "mes", label: "Mensal" },
              { value: "ano", label: "Anual" },
            ]}
          />
        </div>

        <section className="mt-3" aria-labelledby="gastos-h">
          <PeriodNav period={period} onShift={(n) => setAnchor(shiftPeriod(range, period.start, n))} />
          <div className="flex items-center gap-1">
            <h1 id="gastos-h" className="text-ink-2">
              Total de gastos
            </h1>
            <EyeButton className="inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:text-ink" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="num text-4xl font-medium tracking-tight">{formatMoney(s.total)}</p>
            <IconStack items={sources} />
          </div>
          {s.income > 0 ? (
            <div className="mt-4">
              <ProgressBar value={s.total / s.income} color={s.total > s.income ? "var(--expense)" : undefined} label="Gastos em relação ao que entrou" />
              <p className="mt-2 text-sm text-ink-2">
                {Math.round((s.total / s.income) * 100)}% do que entrou: <span className="num font-medium text-ink">{formatMoney(s.income)}</span>
              </p>
            </div>
          ) : null}
          <div className="mt-3">
            <ComparisonLine s={s} period={period} />
          </div>
        </section>
      </div>

      {/* Painel em grade */}
      <section aria-labelledby="onde-h" className="@container">
        <SectionTitle id="onde-h" title="Para onde vai seu dinheiro" href={analysisHref} />
        <div className="grid grid-cols-2 gap-3 @max-2xs:grid-cols-1">
          <Tile href={analysisHref} label="Gasto médio por dia" value={s.dailyAverage === null ? "—" : formatMoney(s.dailyAverage)}>
            <AreaSpark values={series} id="gasto-dia" />
          </Tile>
          <Tile
            href={listHref}
            label={balance < -0.004 ? "Faltou no período" : "Sobrou no período"}
            value={formatMoney(Math.abs(balance))}
            tone={balance < -0.004 ? "expense" : undefined}
          >
            <BalanceBars values={flow.map((f) => ({ key: f.month, value: f.balance }))} />
          </Tile>
          <Tile
            href="/recorrentes"
            label={fixed.length === 0 ? "Contas fixas" : fixed.length === 1 ? "1 conta fixa por mês" : `${fixed.length} contas fixas por mês`}
            value={fixed.length === 0 ? "Cadastrar" : formatMoney(monthlyFixed(recurring).expense)}
          >
            {fixed.length > 0 ? (
              <IconStack
                items={fixed.map((r) => {
                  const c = categories.find((x) => x.id === r.category_id);
                  return { key: r.id, icon: payeeIcon(r.description, c?.icon), name: r.description, color: c?.color ?? "var(--muted)", fallback: Repeat };
                })}
              />
            ) : (
              <Repeat className="size-8 text-muted" aria-hidden />
            )}
          </Tile>
          <Tile
            href="/categorias"
            label={`Limites de ${monthLabel(month, false).toLowerCase()}`}
            value={limits.length === 0 ? "Definir" : limitTone === "estourado" ? "Acima do limite" : limitTone === "alerta" ? "Perto do limite" : "Dentro do limite"}
            tone={limitTone === "estourado" ? "expense" : limitTone === "alerta" ? "warning" : undefined}
          >
            <Gauge ratio={limitRatio} label="Uso dos limites do mês" tone={limitTone === "estourado" ? "expense" : limitTone === "alerta" ? "warning" : undefined}>
              <span className="num block text-lg font-medium">{limits.length === 0 ? "—" : `${Math.round(limitRatio * 100)}%`}</span>
              <span className="block text-micro text-muted">{limits.length === 0 ? "sem limites" : "usado"}</span>
            </Gauge>
          </Tile>
        </div>
      </section>

      {/* Cartões */}
      <section className="card px-4 pt-1.5" aria-labelledby="cart-h">
        <Link href="/cartoes" className="flex min-h-12 items-center justify-between">
          <h2 id="cart-h" className="text-ink-2">
            Seus cartões
          </h2>
          <ChevronRight className="size-5 text-muted" aria-hidden />
        </Link>
        {activeCards.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="size-6" />}
            title="Nenhum cartão cadastrado"
            text="Cadastre seus cartões para acompanhar as faturas."
            action={
              <Link href="/cartoes" className="font-semibold text-brand">
                Adicionar cartão
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-line">
            {activeCards.map((card) => (
              <CardInvoiceBlock key={card.id} bare card={card} invoice={invoiceSummary(card, currentInvoiceMonth(card), transactions)} />
            ))}
          </div>
        )}
      </section>

      {/* Leituras por regras fixas */}
      {insights.length > 0 ? (
        <section aria-labelledby="res-h">
          <SectionTitle id="res-h" title={range === "semana" ? "Resumo da semana" : range === "ano" ? "Resumo do ano" : "Resumo do mês"} />
          <ul className="card divide-y divide-line px-4">
            {insights.map((i) => (
              <InsightRow key={i.id} insight={i} />
            ))}
          </ul>
        </section>
      ) : null}

      {dues.length > 0 ? (
        <section aria-labelledby="venc-h">
          <SectionTitle id="venc-h" title="Próximos vencimentos" href="/recorrentes" />
          <div className="card divide-y divide-line">
            {dues.slice(0, 3).map((d) => (
              <DueRow key={d.key} d={d} />
            ))}
          </div>
        </section>
      ) : null}

      {limits.length > 0 ? (
        <Collapsible
          title="Limites por categoria"
          summary={`${formatMoney(limitSpent)} de ${formatMoney(limitTotal)} em ${monthLabel(month, false).toLowerCase()}`}
          href="/categorias"
          hrefLabel="Alterar limites"
        >
          <div className="space-y-4 p-4">
            {limits.map((l) => (
              <LimitRow key={l.category.id} l={l} />
            ))}
          </div>
        </Collapsible>
      ) : null}

      {/* Últimos lançamentos */}
      <section aria-labelledby="ult-h">
        <SectionTitle id="ult-h" title="Últimos lançamentos" href={listHref} />
        <div className="card p-2">
          {recent.length === 0 ? (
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
            recent.map((t) => <TransactionRow key={t.id} t={t} showDate />)
          )}
        </div>
      </section>

      {/* Metas: uma linha com o andamento; abre para ver cada meta */}
      <Collapsible
        title="Metas"
        summary={goals.length === 0 ? "Nenhuma meta ainda" : `${goals.length === 1 ? "1 meta" : `${goals.length} metas`} · média de ${averageGoal}% do valor-alvo`}
        href={goals.length === 0 ? undefined : "/metas"}
        hrefLabel="Ver metas"
      >
        {goals.length === 0 ? (
          <EmptyState
            icon={<Target className="size-6" />}
            title="Nenhuma meta ainda"
            text="Defina um valor-alvo e acompanhe quanto já acumulou."
            action={
              <Link href="/metas/nova" className="font-semibold text-brand">
                Criar meta
              </Link>
            }
          />
        ) : (
          <div className="space-y-4 p-4">
            {goals.slice(0, 3).map((g) => (
              <div key={g.id}>
                <div className="mb-1.5 flex justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{g.name}</span>
                  <span className="num shrink-0 text-muted">
                    {formatMoney(g.saved_amount)} de {formatMoney(g.target_amount)}
                  </span>
                </div>
                <ProgressBar value={goalProgress(g.saved_amount, g.target_amount)} color={g.color} label={`Progresso da meta ${g.name}`} />
              </div>
            ))}
          </div>
        )}
      </Collapsible>

      <Sheet open={alertsOpen} onClose={() => setAlertsOpen(false)} title="Avisos">
        {alerts === 0 ? (
          <EmptyState
            icon={<Bell className="size-6" />}
            title="Nenhum aviso"
            text={
              planningReady
                ? "Aqui aparecem contas e faturas que vencem nos próximos 10 dias e categorias perto do limite."
                : "Aqui aparecem as faturas que vencem nos próximos 10 dias."
            }
          />
        ) : (
          <div className="space-y-5">
            {dues.length > 0 ? (
              <div className="-mx-4 divide-y divide-line">
                {dues.map((d) => (
                  <DueRow key={d.key} d={d} />
                ))}
              </div>
            ) : null}
            {over.length > 0 ? (
              <div className="space-y-4">
                {over.map((l) => (
                  <LimitRow key={l.category.id} l={l} />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Tile({ href, label, value, tone, children }: { href: string; label: string; value: string; tone?: "expense" | "warning"; children: ReactNode }) {
  return (
    <Link href={href} className="card flex min-h-42 min-w-0 flex-col justify-between gap-3 p-4">
      <span className="block">{children}</span>
      <span className="block min-w-0">
        <span className="block text-xs text-muted">{label}</span>
        <span className={`num block text-lg leading-snug font-medium ${tone === "expense" ? "text-expense" : tone === "warning" ? "text-warning" : ""}`}>{value}</span>
      </span>
    </Link>
  );
}

const INSIGHT_ICON: Record<Insight["id"], typeof Info> = {
  categoria: Sparkles,
  alta: TrendingUp,
  baixa: TrendingDown,
  limite: AlertTriangle,
  saldo: Info,
};

function InsightRow({ insight: i }: { insight: Insight }) {
  const Icon = INSIGHT_ICON[i.id];
  const color = i.tone === "good" ? "bg-brand-soft text-brand" : i.tone === "warning" ? "bg-warning-soft text-warning" : "bg-surface-2 text-ink-2";
  return (
    <li className="flex items-center gap-3 py-3.5">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${color}`}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <p className="text-sm text-ink-2">{i.text}</p>
    </li>
  );
}

function DueRow({ d }: { d: UpcomingDue }) {
  const brand = brandFor(d.label);
  return (
    <Link href={d.href} className="flex items-center gap-3 p-4">
      {brand ? (
        <BrandLogo brand={brand} />
      ) : (
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${d.overdue ? "bg-danger-soft text-expense" : "bg-brand-soft text-brand"}`}>
          {d.kind === "invoice" ? <CreditCard className="size-5" /> : <Repeat className="size-5" />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{d.label}</span>
        <span className={`text-xs ${d.overdue ? "font-semibold text-expense" : "text-muted"}`}>
          {d.overdue ? `Venceu em ${fullDate(d.date)}` : dueLabel(d.date)}
        </span>
      </span>
      <span className="num font-medium">{formatMoney(d.amount)}</span>
    </Link>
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

function SectionTitle({ id, title, href }: { id: string; title: string; href?: string }) {
  return (
    <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
      <h2 id={id} className="text-xl font-medium tracking-tight">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="-mr-2 inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-medium text-brand">
          Ver tudo <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}
