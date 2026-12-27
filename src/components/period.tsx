"use client";

import { ChevronLeft, ChevronRight, Equal, TrendingDown, TrendingUp } from "lucide-react";
import { formatMoney } from "@/lib/money";
import type { Period, Range, Spending } from "@/lib/spending";

const UNIT: Record<Range, [previous: string, next: string]> = {
  semana: ["Semana anterior", "Próxima semana"],
  mes: ["Mês anterior", "Próximo mês"],
  semestre: ["6 meses anteriores", "Próximos 6 meses"],
  ano: ["Ano anterior", "Próximo ano"],
};

/** "‹ Dezembro de 2026 ›": o período aberto, com setas para voltar e avançar. */
export function PeriodNav({ period, onShift }: { period: Pick<Period, "range" | "label">; onShift: (n: number) => void }) {
  const arrow = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-ink";
  return (
    <div className="-mx-3 flex items-center">
      <button type="button" className={arrow} aria-label={UNIT[period.range][0]} onClick={() => onShift(-1)}>
        <ChevronLeft className="size-5" />
      </button>
      <span className="min-w-0 truncate text-sm text-ink-2" aria-live="polite">
        {period.label}
      </span>
      <button type="button" className={arrow} aria-label={UNIT[period.range][1]} onClick={() => onShift(1)}>
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}

/** "R$ 50,00 a menos que em novembro, até o mesmo dia (−12%)" */
export function ComparisonLine({ s, period }: { s: Spending; period: Period }) {
  const c = s.comparison;
  if (!c) return null;
  const same = Math.abs(c.diff) < 0.005;
  const Icon = same ? Equal : c.diff > 0 ? TrendingUp : TrendingDown;
  const versus = {
    semana: "na semana anterior",
    mes: `em ${period.previous.label}`,
    semestre: "nos 6 meses anteriores",
    ano: `em ${period.previous.label}`,
  }[period.range];
  const pct = Math.round(Math.abs(c.percent) * 100);
  const text = same
    ? `Igual ao gasto ${versus}`
    : `${formatMoney(Math.abs(c.diff))} a ${c.diff > 0 ? "mais" : "menos"} que ${versus} (${c.diff > 0 ? "+" : "−"}${pct}%)`;
  return (
    <p className="flex items-start gap-1.5 text-sm text-ink-2">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {text}
        {c.partial ? ", contando até hoje" : ""}
      </span>
    </p>
  );
}
