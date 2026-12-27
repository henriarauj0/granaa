"use client";

import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Bell, Building2, ChevronRight, CreditCard, HandCoins, IdCard, Landmark, Layers, Plus, Truck, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { billDues, billTotals, costSummary } from "@/lib/company";
import { currentMonth, monthKey, today } from "@/lib/dates";
import { periodSummary } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import { upcomingDues } from "@/lib/recurring";
import { analyzeSpending, cashFlow, periodFor, shiftPeriod, type Range } from "@/lib/spending";
import type { CostGroup } from "@/lib/types";
import { BalanceBars } from "./charts";
import { useData } from "./data-provider";
import { DueRow, HomeHero, SectionTitle } from "./home-blocks";
import { TransactionRow } from "./transaction-row";
import { EmptyState, ProgressBar, Sheet } from "./ui";

const GROUP_ICON: Record<CostGroup, LucideIcon> = { suppliers: Truck, staff: IdCard, taxes: Landmark, owners: HandCoins, other: Layers };

/** Início da empresa: para onde foi o dinheiro, o que vence e o que há a receber. */
export function CompanyHome() {
  const { transactions, categories, categoryById, contactById, contacts, bills, cards, recurring } = useData();
  const [range, setRange] = useState<Range>("mes");
  const [anchor, setAnchor] = useState(today());
  const [alertsOpen, setAlertsOpen] = useState(false);

  const period = useMemo(() => periodFor(range, anchor), [range, anchor]);
  const s = useMemo(() => analyzeSpending(transactions, categories, period), [transactions, categories, period]);
  const costs = useMemo(() => costSummary(s.items, contactById, categoryById), [s, contactById, categoryById]);
  const month = [monthKey(period.end), currentMonth()].sort()[0];
  const flow = useMemo(() => cashFlow(transactions, month), [transactions, month]);
  const payable = useMemo(() => billTotals(bills, "expense"), [bills]);
  const receivable = useMemo(() => billTotals(bills, "income"), [bills]);
  const dues = useMemo(
    () => [...billDues(bills), ...upcomingDues(recurring, cards, transactions)].sort((a, b) => a.date.localeCompare(b.date)),
    [bills, recurring, cards, transactions],
  );

  const late = dues.filter((d) => d.overdue);
  const analysisHref = `/gastos?periodo=${range}&data=${period.start}`;
  const listHref =
    range === "semana" ? `/lancamentos?semana=${period.start}` : range === "mes" ? `/lancamentos?mes=${period.start.slice(0, 7)}` : "/lancamentos";
  const groupHref: Partial<Record<CostGroup, string>> = { suppliers: "/fornecedores", staff: "/equipe" };
  const result = periodSummary(s.items).balance;
  const negative = result < -0.004;
  const recent = s.items.slice(0, 5);
  const isNew = transactions.length === 0 && bills.length === 0 && contacts.length === 0;
  // com mais estornos do que compras o crédito fica negativo; a barra vai de 0 a 1
  const paid = Math.max(0, costs.credit) + Math.max(0, costs.debit);

  return (
    <div className="space-y-8">
      <HomeHero
        range={range}
        onRange={(r) => {
          setRange(r);
          setAnchor(today());
        }}
        period={period}
        onShift={(n) => setAnchor(shiftPeriod(range, period.start, n))}
        spending={s}
        title="Saiu da empresa"
        alerts={dues.length}
        onAlerts={() => setAlertsOpen(true)}
      />

      {isNew ? <FirstSteps /> : null}

      {late.length > 0 ? (
        <button type="button" onClick={() => setAlertsOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-3xl bg-danger-soft px-4 py-3 text-left text-expense">
          <AlertTriangle className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            {late.length === 1 ? "1 vencimento atrasado" : `${late.length} vencimentos atrasados`}:{" "}
            <strong className="num">{formatMoney(late.reduce((sum, d) => sum + d.amount, 0))}</strong>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </button>
      ) : null}

      <section aria-labelledby="custos-h">
        <SectionTitle id="custos-h" title="Para onde foi" href={analysisHref} />
        <div className="card divide-y divide-line overflow-hidden">
          {costs.groups.map((g) => {
            const Icon = GROUP_ICON[g.value];
            const share = s.total > 0 ? Math.max(0, g.total) / s.total : 0;
            return (
              <Link key={g.value} href={groupHref[g.value] ?? analysisHref} className="flex items-center gap-3 p-4 hover:bg-surface-2">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="truncate">{g.label}</span>
                    <span className="flex shrink-0 items-baseline gap-2">
                      <span className="num text-xs text-muted">{Math.round(share * 100)}%</span>
                      <span className="num font-medium">{formatMoney(g.total)}</span>
                    </span>
                  </span>
                  <ProgressBar thin value={share} label={`Parte de ${g.label.toLowerCase()}`} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="forma-h">
        <SectionTitle id="forma-h" title="Crédito e débito" />
        <div className="card p-4">
          <div className="flex h-3 gap-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            {paid > 0 ? (
              <>
                {costs.credit > 0 ? <span className="rounded-full bg-[linear-gradient(90deg,var(--bar-from),var(--fill))]" style={{ flexGrow: costs.credit, flexBasis: 0 }} /> : null}
                {costs.debit > 0 ? <span className="rounded-full bg-[var(--bar-to)] opacity-70" style={{ flexGrow: costs.debit, flexBasis: 0 }} /> : null}
              </>
            ) : null}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted">
                <span className="size-2.5 rounded-full bg-[var(--bar-from)]" aria-hidden /> Crédito
              </dt>
              <dd className="num mt-0.5 text-lg font-medium">{formatMoney(costs.credit)}</dd>
              <dd className="text-xs text-muted">compras no cartão</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted">
                <span className="size-2.5 rounded-full bg-[var(--bar-to)] opacity-70" aria-hidden /> Débito
              </dt>
              <dd className="num mt-0.5 text-lg font-medium">{formatMoney(costs.debit)}</dd>
              <dd className="text-xs text-muted">débito, Pix e boleto</dd>
            </div>
          </dl>
        </div>
      </section>

      <section aria-labelledby="caixa-h" className="@container">
        <SectionTitle id="caixa-h" title="Caixa" />
        <div className="grid grid-cols-2 gap-3 @max-2xs:grid-cols-1">
          <CashLink href="/a-pagar" label="A pagar em 30 dias" value={payable.next30} icon={<ArrowUpRight className="size-5 text-expense" aria-hidden />} />
          <CashLink href="/a-pagar?tipo=receber" label="A receber em 30 dias" value={receivable.next30} icon={<ArrowDownLeft className="size-5 text-income" aria-hidden />} />
          <Link href={listHref} className="card col-span-full flex items-center justify-between gap-4 p-4">
            <span className="min-w-0">
              <span className="block text-xs text-muted">{negative ? "Faltou no período" : "Sobrou no período"}</span>
              <span className={`num block text-lg font-medium ${negative ? "text-expense" : ""}`}>{formatMoney(Math.abs(result))}</span>
              <span className="block text-xs text-muted">entradas menos saídas</span>
            </span>
            <span className="w-40 shrink-0">
              <BalanceBars values={flow.map((f) => ({ key: f.month, value: f.balance }))} />
            </span>
          </Link>
        </div>
      </section>

      {dues.length > 0 ? (
        <section aria-labelledby="venc-h">
          <SectionTitle id="venc-h" title="Vencimentos" href="/a-pagar" />
          <div className="card divide-y divide-line">
            {dues.slice(0, 4).map((d) => (
              <DueRow key={d.key} d={d} />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="ult-h">
        <SectionTitle id="ult-h" title="Últimos lançamentos" href={listHref} />
        <div className="card p-2">
          {recent.length === 0 ? (
            <EmptyState icon={<Wallet className="size-6" />} title="Nada no período" text="Registre um gasto pelo botão + ou marque uma conta como paga." />
          ) : (
            recent.map((t) => <TransactionRow key={t.id} t={t} showDate />)
          )}
        </div>
      </section>

      <Sheet open={alertsOpen} onClose={() => setAlertsOpen(false)} title="Avisos">
        {dues.length === 0 ? (
          <EmptyState icon={<Bell className="size-6" />} title="Nenhum aviso" text="Aqui aparecem as contas vencidas e as que vencem nos próximos 10 dias." />
        ) : (
          <div className="-mx-4 divide-y divide-line">
            {dues.map((d) => (
              <DueRow key={d.key} d={d} />
            ))}
          </div>
        )}
      </Sheet>
    </div>
  );
}

function CashLink({ href, label, value, icon }: { href: string; label: string; value: number; icon: ReactNode }) {
  return (
    <Link href={href} className="card flex min-w-0 flex-col gap-4 p-4">
      <span className="flex size-10 items-center justify-center rounded-full bg-surface-2">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs text-muted">{label}</span>
        <span className="num block text-lg font-medium">{formatMoney(value)}</span>
      </span>
    </Link>
  );
}

/** Empresa recém-criada: o que cadastrar primeiro. */
function FirstSteps() {
  const steps = [
    { href: "/fornecedores", label: "Cadastre os fornecedores", icon: Truck },
    { href: "/equipe", label: "Cadastre a equipe", icon: IdCard },
    { href: "/a-pagar?nova=1", label: "Lance a primeira conta a pagar", icon: Plus },
    { href: "/cartoes", label: "Adicione o cartão da empresa", icon: CreditCard },
  ];
  return (
    <section aria-labelledby="passos-h" className="card overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <Building2 className="size-5 text-brand" aria-hidden />
        <h2 id="passos-h" className="font-medium">
          Comece por aqui
        </h2>
      </div>
      <div className="divide-y divide-line border-t border-line">
        {steps.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex min-h-14 items-center gap-3 px-4 hover:bg-surface-2">
            <Icon className="size-5 text-ink-2" aria-hidden />
            <span className="flex-1">{label}</span>
            <ChevronRight className="size-5 text-muted" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
