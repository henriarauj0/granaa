"use client";

// Blocos comuns aos dois inícios: o pessoal (inicio/page.tsx) e o da empresa (company-home.tsx).

import { Bell, ChevronRight, CreditCard, Menu, Receipt, Repeat } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { brandFor } from "@/lib/brands";
import { addDays, fullDate, shortDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { UpcomingDue } from "@/lib/recurring";
import type { Period, Range, Spending } from "@/lib/spending";
import { Avatar } from "./avatar";
import { useData } from "./data-provider";
import { BrandLogo } from "./icons";
import { LedgerSwitch } from "./ledger-switch";
import { ComparisonLine, PeriodNav } from "./period";
import { EyeButton, Pills, ProgressBar, ROUND } from "./ui";

/** Topo do início: perfil aberto, período e total gasto. Escuro nos dois temas, por isso .scope-dark. */
export function HomeHero({
  range,
  onRange,
  period,
  onShift,
  spending: s,
  title,
  alerts,
  onAlerts,
  aside,
  children,
}: {
  range: Range;
  onRange: (r: Range) => void;
  period: Period;
  onShift: (n: number) => void;
  spending: Spending;
  title: string;
  alerts: number;
  onAlerts: () => void;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const { profile, ledger } = useData();
  const own = !ledger.isShared && !ledger.company;
  return (
    <div className={`hero scope-dark -mx-4 rounded-b-[36px] px-4 pb-6 sm:-mx-6 sm:px-6 ${ledger.isShared ? "rounded-t-[36px] pt-5" : "-mt-6 pt-6"}`}>
      <header className="flex items-center gap-3">
        <Link href="/mais#perfil" aria-label="Seu perfil" title="Seu perfil" className="rounded-full">
          <Avatar photo={own ? profile?.avatar : null} name={ledger.company?.name ?? ledger.ownerName ?? profile?.full_name ?? ""} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-2">{ledger.company ? "Empresa" : "Boas-vindas"}</p>
          <LedgerSwitch />
        </div>
        <button
          type="button"
          onClick={onAlerts}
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
          onChange={onRange}
          options={[
            { value: "semana", label: "Semana" },
            { value: "mes", label: "Mensal" },
            { value: "ano", label: "Anual" },
          ]}
        />
      </div>

      <section className="mt-3" aria-labelledby="gastos-h">
        <PeriodNav period={period} onShift={onShift} />
        <div className="flex items-center gap-1">
          <h1 id="gastos-h" className="text-ink-2">
            {title}
          </h1>
          <EyeButton className="inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:text-ink" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="num text-4xl font-medium tracking-tight">{formatMoney(s.total)}</p>
          {aside}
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
        {children}
      </section>
    </div>
  );
}

export function Tile({ href, label, value, tone, children }: { href: string; label: string; value: string; tone?: "expense" | "warning"; children: ReactNode }) {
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

export function DueRow({ d }: { d: UpcomingDue }) {
  const brand = brandFor(d.label);
  return (
    <Link href={d.href} className="flex items-center gap-3 p-4">
      {brand ? (
        <BrandLogo brand={brand} />
      ) : (
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${d.overdue ? "bg-danger-soft text-expense" : "bg-brand-soft text-brand"}`}>
          {d.kind === "invoice" ? <CreditCard className="size-5" /> : d.kind === "bill" ? <Receipt className="size-5" /> : <Repeat className="size-5" />}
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

export function SectionTitle({ id, title, href }: { id: string; title: string; href?: string }) {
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
