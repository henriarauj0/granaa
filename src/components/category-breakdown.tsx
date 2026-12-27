"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NO_CATEGORY, NO_CATEGORY_COLOR, categoryItems, type CategoryTotal } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import { useData } from "./data-provider";
import { categorySlices, Donut, visible } from "./donut";
import { EntityIcon } from "./icons";
import { TransactionRow } from "./transaction-row";
import type { Transaction } from "@/lib/types";

const VISIBLE = 6;
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Gastos por categoria do período. Tocar numa categoria mostra o que entrou nela. */
export function CategoryBreakdown({
  transactions,
  rows,
  periodKey,
  query,
}: {
  /** lançamentos do período */
  transactions: Transaction[];
  rows: CategoryTotal[];
  /** identifica o período, para fechar a categoria aberta quando ele muda */
  periodKey: string;
  /** filtro de período da tela de Lançamentos ("mes=2026-12"); null quando ela não tem esse período */
  query: string | null;
}) {
  const { categoryById } = useData();
  const [open, setOpen] = useState<{ period: string; key: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const openKey = open?.period === periodKey ? open.key : null;

  const items = useMemo(
    () => (openKey ? categoryItems(transactions, openKey) : []),
    [transactions, openKey],
  );

  if (rows.length === 0) {
    return <p className="py-4 text-center text-sm text-muted">Nenhum gasto neste período.</p>;
  }

  const shown = showAll ? rows : rows.slice(0, VISIBLE);

  function select(key: string | null) {
    setOpen(key ? { period: periodKey, key } : null);
    if (key && rows.findIndex((r) => r.key === key) >= VISIBLE) setShowAll(true);
  }

  return (
    <>
      <Donut
        label="Gastos por categoria"
        slices={categorySlices(rows)}
        selected={openKey}
        onSelect={select}
      />
      <p className="mb-2 mt-4 text-xs text-muted">Toque numa categoria para ver cada gasto.</p>
      <ul className="-mx-2 space-y-1">
        {shown.map((row) => {
          const expanded = row.key === openKey;
          const panelId = `categoria-${row.key}`;
          const name = row.category?.name ?? NO_CATEGORY;
          return (
            <li key={row.key}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : { period: periodKey, key: row.key })}
                className="block w-full rounded-xl px-2 py-2 text-left hover:bg-surface-2 aria-expanded:bg-surface-2"
              >
                <span className="flex items-center gap-3">
                  <EntityIcon icon={categoryById.get(row.key)?.icon} name={name} color={visible(row.category?.color ?? NO_CATEGORY_COLOR)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block text-xs text-muted">{percent.format(row.share)} do período</span>
                  </span>
                  <span className="num shrink-0 font-medium">{formatMoney(row.total)}</span>
                  <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
                </span>
              </button>
              {expanded ? (
                <div id={panelId} className="mx-2 mb-2 mt-1 border-l-2 border-line pl-2">
                  {items.map((t) => (
                    <TransactionRow key={t.id} t={t} showDate />
                  ))}
                  {query ? <Link
                    href={`/lancamentos?${query}&categoria=${row.key}`}
                    className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-brand"
                  >
                    Abrir em Lançamentos <ChevronRight className="size-4" />
                  </Link> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {rows.length > VISIBLE ? (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-brand hover:bg-surface-2"
        >
          {showAll ? "Mostrar menos" : `Ver as ${rows.length} categorias`}
        </button>
      ) : null}
    </>
  );
}
