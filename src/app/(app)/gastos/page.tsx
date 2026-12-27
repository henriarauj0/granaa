"use client";

import { Store } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { CategoryBreakdown } from "@/components/category-breakdown";
import { PillBars } from "@/components/charts";
import { useData } from "@/components/data-provider";
import { EntityIcon, payeeIcon } from "@/components/icons";
import { ComparisonLine, PeriodNav } from "@/components/period";
import { EmptyState, PageHeader, Segmented, StatStrip } from "@/components/ui";
import { isValidISODate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { analyzeSpending, periodFor, shiftPeriod, type Range } from "@/lib/spending";

const RANGES: Array<{ value: Range; label: string }> = [
  { value: "semana", label: "1 sem" },
  { value: "mes", label: "1 mês" },
  { value: "semestre", label: "6 meses" },
  { value: "ano", label: "1 ano" },
];

export default function GastosPage() {
  // useSearchParams exige um Suspense em volta para o build estático
  return (
    <Suspense fallback={null}>
      <Gastos />
    </Suspense>
  );
}

/** Análise dos gastos de um período. Aceita /gastos?periodo=semana|mes|semestre|ano&data=2026-12-01 */
function Gastos() {
  const params = useSearchParams();
  const { transactions, categories, categoryById } = useData();
  const [range, setRange] = useState<Range>(() => RANGES.find((r) => r.value === params.get("periodo"))?.value ?? "mes");
  const [anchor, setAnchor] = useState(() => {
    const date = params.get("data") ?? "";
    return isValidISODate(date) ? date : today();
  });
  // a barra tocada vale só para o período em que foi tocada
  const [picked, setPicked] = useState<string | null>(null);

  const period = useMemo(() => periodFor(range, anchor), [range, anchor]);
  const s = useMemo(() => analyzeSpending(transactions, categories, period), [transactions, categories, period]);
  const index = period.buckets.findIndex((b) => b.key === picked);
  const bucket = index >= 0 ? period.buckets[index] : null;
  const query = range === "semana" ? `semana=${period.start}` : range === "mes" ? `mes=${period.start.slice(0, 7)}` : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Gastos" back="/inicio" eye />

      <section aria-label="Total do período">
        <PeriodNav period={period} onShift={(n) => setAnchor(shiftPeriod(range, period.start, n))} />
        <p className="num text-4xl font-medium tracking-tight" aria-live="polite">
          {formatMoney(bucket ? s.buckets[index] : s.total)}
        </p>
        <div className="mt-1.5 min-h-10">
          {bucket ? (
            <p className="text-sm text-ink-2">{bucket.title}. Toque de novo na barra para ver o total.</p>
          ) : s.comparison ? (
            <ComparisonLine s={s} period={period} />
          ) : (
            <p className="text-sm text-muted">Sem gastos no período anterior para comparar.</p>
          )}
        </div>
        <div className="mt-4">
          <PillBars
            label="Gastos do período"
            bars={period.buckets.map((b, i) => ({ key: b.key, label: b.label, title: b.title, value: s.buckets[i] }))}
            selected={bucket?.key ?? null}
            onSelect={(key) => setPicked(picked === key ? null : key)}
          />
        </div>
      </section>

      <Segmented<Range>
        accent
        label="Período"
        value={range}
        onChange={(r) => {
          setRange(r);
          setAnchor(today());
          setPicked(null);
        }}
        options={RANGES}
      />

      <StatStrip
        label="Gastos em números"
        items={[
          { label: "Por dia", value: s.dailyAverage === null ? "—" : formatMoney(s.dailyAverage) },
          { label: "Despesas", value: s.count },
          { label: "Maior gasto", value: s.biggest > 0 ? formatMoney(s.biggest) : "—" },
        ]}
      />

      {s.merchants.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Store className="size-6" />} title="Nenhum gasto neste período" text="Use as setas para ver outro período ou registre um gasto pelo botão +." />
        </div>
      ) : (
        <>
          <section aria-labelledby="est-h">
            <h2 id="est-h" className="mb-3 text-ink-2">
              Principais estabelecimentos
            </h2>
            <ul className="-mx-4 -mb-9 flex snap-x gap-3 overflow-x-auto px-4 pb-10 [scrollbar-width:none] sm:-mx-6 sm:px-6">
              {s.merchants.slice(0, 8).map((m) => {
                const c = m.categoryId ? categoryById.get(m.categoryId) : null;
                return (
                  <li key={m.key} className="card flex w-36 shrink-0 snap-start scroll-ml-4 flex-col items-center px-3 py-4 text-center">
                    <EntityIcon icon={payeeIcon(m.name, c?.icon)} name={c?.name ?? m.name} color={c?.color ?? "var(--muted)"} fallback={Store} />
                    <span className="mt-3 w-full truncate text-xs text-ink-2">{m.name}</span>
                    <span className="num mt-0.5 font-medium">{formatMoney(m.total)}</span>
                    <span className="mt-0.5 text-xs text-muted">{m.count === 1 ? "1 vez" : `${m.count} vezes`}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="cat-h">
            <h2 id="cat-h" className="mb-3 text-ink-2">
              Principais gastos por categoria
            </h2>
            <div className="card p-4">
              <CategoryBreakdown transactions={s.items} rows={s.categories} periodKey={`${range}:${period.start}`} query={query} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
