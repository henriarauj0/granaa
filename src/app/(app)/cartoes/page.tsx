"use client";

import { CalendarDays, CreditCard as CardIcon, List, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CardForm } from "@/components/card-form";
import { CardInvoiceBlock, LimitBar } from "@/components/card-invoice";
import { Gauge, PillBars } from "@/components/charts";
import { useData } from "@/components/data-provider";
import { EntityIcon } from "@/components/icons";
import { PeriodNav } from "@/components/period";
import { Button, EmptyState, IconButton, PageHeader, Pills, ProgressBar, Segmented, Sheet } from "@/components/ui";
import { addMonths, currentMonth, daysInMonth, fullDate, monthLabel, parts, shortMonth, today, weekStart, withDay } from "@/lib/dates";
import { cardUsedLimit, currentInvoiceMonth } from "@/lib/finance";
import { installmentOverview, invoiceHistory, invoicesOf, limitUsage, nextInvoiceDue } from "@/lib/invoices";
import { formatMoney } from "@/lib/money";
import type { CreditCard } from "@/lib/types";

type Tab = "faturas" | "parcelas" | "limites";
const BARS = 7;

export default function CartoesPage() {
  const { cards, transactions } = useData();
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<Tab>("faturas");
  const [view, setView] = useState<"lista" | "calendario">("lista");
  const [filter, setFilter] = useState("todos");

  const active = useMemo(() => cards.filter((c) => !c.archived), [cards]);
  const archived = cards.filter((c) => c.archived);
  const shown = useMemo(() => (active.some((c) => c.id === filter) ? active.filter((c) => c.id === filter) : active), [active, filter]);

  // abre no mês da próxima fatura a pagar; sem nenhuma, no da fatura aberta mais adiantada
  const [month, setMonth] = useState(() => {
    const next = nextInvoiceDue(active, transactions);
    return next?.invoice.month ?? active.map((c) => currentInvoiceMonth(c)).sort().at(-1) ?? currentMonth();
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cartões"
        eye
        action={
          <>
            {tab === "faturas" && active.length > 0 ? (
              <button
                type="button"
                onClick={() => setView(view === "lista" ? "calendario" : "lista")}
                aria-label={view === "lista" ? "Ver em calendário" : "Ver em lista"}
                title={view === "lista" ? "Ver em calendário" : "Ver em lista"}
                className="glass-round flex h-11 shrink-0 items-center rounded-full px-1 text-ink-2"
              >
                {[List, CalendarDays].map((Icon, i) => (
                  <span key={i} className={`flex size-9 items-center justify-center rounded-full ${(view === "lista") === (i === 0) ? "bg-surface-2 text-ink" : ""}`}>
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                ))}
              </button>
            ) : null}
            <IconButton label="Adicionar cartão" onClick={() => setCreating(true)} className="fill shrink-0 !text-on-fill">
              <Plus className="size-5" />
            </IconButton>
          </>
        }
      />

      {active.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CardIcon className="size-6" />}
            title="Nenhum cartão"
            text="Cadastre o cartão com os dias de fechamento e vencimento para acompanhar as faturas e o limite."
            action={<Button onClick={() => setCreating(true)}>Adicionar cartão</Button>}
          />
        </div>
      ) : (
        <>
          <Segmented<Tab>
            label="O que ver"
            value={tab}
            onChange={setTab}
            options={[
              { value: "faturas", label: "Faturas" },
              { value: "parcelas", label: "Parcelas" },
              { value: "limites", label: "Limites" },
            ]}
          />
          {tab === "faturas" ? <InvoiceTotal cards={shown} month={month} onMonth={setMonth} calendar={view === "calendario"} /> : null}
          {tab === "parcelas" ? <InstallmentTotal cards={shown} /> : null}
          {tab === "limites" ? <LimitTotal cards={shown} /> : null}

          {active.length > 1 ? (
            <Pills
              label="Cartão"
              value={shown.length === 1 ? shown[0].id : "todos"}
              onChange={setFilter}
              options={[{ value: "todos", label: "Todos os cartões" }, ...active.map((c) => ({ value: c.id, label: c.name }))]}
            />
          ) : null}

          {tab === "faturas" ? <InvoiceList cards={shown} month={month} /> : null}
          {tab === "parcelas" ? <InstallmentList cards={shown} /> : null}
          {tab === "limites" ? <LimitList cards={shown} /> : null}
        </>
      )}

      {archived.length > 0 ? (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Arquivados</h2>
          <div className="card divide-y divide-line">
            {archived.map((c) => (
              <Link key={c.id} href={`/cartoes/${c.id}`} className="block p-4 text-ink-2">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Novo cartão">
        <CardForm onDone={() => setCreating(false)} />
      </Sheet>
    </div>
  );
}

/** "hoje", "amanhã" ou "em 6 dias" */
function inDays(date: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today())) / 86_400_000);
  return days === 0 ? "hoje" : days === 1 ? "amanhã" : `em ${days} dias`;
}

const BIG = "num text-4xl font-medium tracking-tight";

function InvoiceTotal({ cards, month, onMonth, calendar }: { cards: CreditCard[]; month: string; onMonth: (m: string) => void; calendar: boolean }) {
  const { transactions } = useData();
  // a janela de meses termina na fatura aberta e só anda quando o mês escolhido sai dela
  const openMonth = cards.map((c) => currentInvoiceMonth(c)).sort().at(-1) ?? currentMonth();
  const last = month > openMonth ? month : month <= addMonths(openMonth, -BARS) ? addMonths(month, BARS - 1) : openMonth;
  const history = useMemo(() => invoiceHistory(cards, transactions, last, BARS), [cards, transactions, last]);
  const total = history.find((h) => h.month === month)?.total ?? 0;
  const next = nextInvoiceDue(cards, transactions);
  return (
    <section aria-label="Total das faturas">
      <PeriodNav period={{ range: "mes", label: `Vencem em ${monthLabel(month).toLowerCase()}` }} onShift={(n) => onMonth(addMonths(month, n))} />
      <p className={BIG}>{formatMoney(total)}</p>
      <p className="mt-1.5 text-sm text-ink-2">
        {next ? `Próximo vencimento: ${next.card.name}, ${fullDate(next.invoice.dueDate)} (${inDays(next.invoice.dueDate)})` : "Nenhuma fatura a vencer."}
      </p>
      <div className="mt-5">
        {calendar ? (
          <InvoiceCalendar cards={cards} month={month} />
        ) : (
          <PillBars
            label="Faturas por mês"
            height={150}
            bars={history.map((h) => ({ key: h.month, label: shortMonth(h.month), title: monthLabel(h.month), value: h.total }))}
            selected={month}
            onSelect={onMonth}
          />
        )}
      </div>
    </section>
  );
}

function InvoiceList({ cards, month }: { cards: CreditCard[]; month: string }) {
  const { transactions } = useData();
  return (
    <div className="space-y-3">
      {invoicesOf(cards, transactions, month).map(({ card, invoice }) => (
        <CardInvoiceBlock key={card.id} card={card} invoice={invoice} />
      ))}
    </div>
  );
}

/** Mês em calendário com os dias em que cada fatura fecha e vence. */
function InvoiceCalendar({ cards, month }: { cards: CreditCard[]; month: string }) {
  const { year, month: m } = parts(month);
  const total = daysInMonth(year, m);
  // casas vazias antes do dia 1, com a semana começando na segunda
  const lead = Math.round((Date.parse(month) - Date.parse(weekStart(month))) / 86_400_000);
  const events = cards
    .flatMap((c) => [
      { key: `${c.id}-f`, day: parts(withDay(month, c.closing_day)).day, text: `Fecha ${c.name}`, due: false },
      { key: `${c.id}-v`, day: parts(withDay(month, c.due_day)).day, text: `Vence ${c.name}`, due: true },
    ])
    .sort((a, b) => a.day - b.day);
  const now = today();
  return (
    <div className="card p-4">
      <div className="grid grid-cols-7 gap-1 text-center text-sm" aria-hidden>
        {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => (
          <span key={i} className="pb-1 text-xs text-muted">
            {d}
          </span>
        ))}
        {Array.from({ length: total }, (_, i) => {
          const day = i + 1;
          const due = events.some((e) => e.day === day && e.due);
          const closing = events.some((e) => e.day === day && !e.due);
          const isToday = withDay(month, day) === now;
          return (
            <span
              key={day}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              className={`num mx-auto flex size-9 items-center justify-center rounded-full ${due ? "fill" : closing ? "border border-brand text-brand" : isToday ? "bg-surface-2" : "text-ink-2"}`}
            >
              {day}
            </span>
          );
        })}
      </div>
      <ul className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
        {events.map((e) => (
          <li key={e.key} className="flex items-center gap-2.5">
            <span className={`size-2.5 shrink-0 rounded-full ${e.due ? "bg-fill ring-1 ring-brand" : "border border-brand"}`} aria-hidden />
            <span className="num w-12 shrink-0 text-muted">Dia {e.day}</span>
            <span className="min-w-0 truncate">{e.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function InstallmentTotal({ cards }: { cards: CreditCard[] }) {
  const { transactions } = useData();
  const o = useMemo(() => installmentOverview(cards, transactions, today(), BARS), [cards, transactions]);
  const [picked, setPicked] = useState<string | null>(null);
  const bar = o.months.find((m) => m.month === picked);
  return (
    <section aria-label="Total das parcelas">
      <p className="text-sm text-ink-2">{bar ? `Parcelas que vencem em ${monthLabel(bar.month).toLowerCase()}` : "Falta pagar em parcelas"}</p>
      <p className={`${BIG} mt-1`} aria-live="polite">
        {formatMoney(bar ? bar.total : o.remaining)}
      </p>
      <p className="mt-1.5 text-sm text-ink-2">{o.plans.length === 1 ? "1 compra parcelada em aberto" : `${o.plans.length} compras parceladas em aberto`}</p>
      {o.plans.length > 0 ? (
        <div className="mt-5">
          <PillBars
            label="Parcelas por mês"
            height={150}
            bars={o.months.map((m) => ({ key: m.month, label: shortMonth(m.month), title: monthLabel(m.month), value: m.total }))}
            selected={bar?.month ?? null}
            onSelect={(key) => setPicked(picked === key ? null : key)}
          />
        </div>
      ) : null}
    </section>
  );
}

function InstallmentList({ cards }: { cards: CreditCard[] }) {
  const { transactions, cardById } = useData();
  const { plans } = useMemo(() => installmentOverview(cards, transactions), [cards, transactions]);
  if (plans.length === 0)
    return (
      <div className="card">
        <EmptyState icon={<CardIcon className="size-6" />} title="Nenhuma parcela a vencer" text="Compras lançadas em mais de uma vez aparecem aqui até a última parcela." />
      </div>
    );
  return (
    <ul className="space-y-3">
      {plans.map((p) => (
        <li key={p.group} className="card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{p.description}</p>
              <p className="text-xs text-muted">
                {[p.cardId ? cardById.get(p.cardId)?.name : "Em conta", `última em ${fullDate(p.lastDue)}`].filter(Boolean).join(" · ")}
              </p>
            </div>
            <p className="num shrink-0 font-medium">{formatMoney(p.remaining)}</p>
          </div>
          <div className="mt-3">
            <ProgressBar value={(p.count - p.left) / p.count} label={`Parcelas já vencidas de ${p.description}`} />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
            <span>
              Próxima: {p.next} de {p.count}, <span className="num text-ink-2">{formatMoney(p.amount)}</span>
            </span>
            <span>{p.left === 1 ? "Falta 1" : `Faltam ${p.left}`}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function LimitTotal({ cards }: { cards: CreditCard[] }) {
  const { transactions } = useData();
  const u = limitUsage(cards, transactions);
  return (
    <section aria-label="Total dos limites" className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink-2">Limite disponível</p>
        <p className="num mt-1 text-3xl font-medium tracking-tight">{formatMoney(u.available)}</p>
        <p className="mt-1.5 text-sm text-ink-2">
          {formatMoney(u.used)} usados de {formatMoney(u.limit)}
        </p>
      </div>
      <div className="w-32 shrink-0">
        <Gauge ratio={u.ratio} label="Limite usado" tone={u.ratio >= 1 ? "expense" : u.ratio >= 0.8 ? "warning" : undefined}>
          <span className="num block text-lg font-medium">{Math.round(u.ratio * 100)}%</span>
          <span className="block text-micro text-muted">usado</span>
        </Gauge>
      </div>
    </section>
  );
}

function LimitList({ cards }: { cards: CreditCard[] }) {
  const { transactions } = useData();
  return (
    <ul className="space-y-3">
      {cards.map((c) => {
        const used = cardUsedLimit(c, transactions);
        return (
          <li key={c.id}>
            <Link href={`/cartoes/${c.id}`} className="card block p-4">
              <span className="mb-4 flex items-center gap-3">
                <EntityIcon icon={c.icon} name={c.name} color={c.color} fallback={CardIcon} />
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <span className="text-right">
                  <span className="num block font-medium">{formatMoney(Math.max(0, c.limit_amount - used))}</span>
                  <span className="block text-xs text-muted">disponível</span>
                </span>
              </span>
              <LimitBar used={used} limit={c.limit_amount} label={`Limite usado do ${c.name}`} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
