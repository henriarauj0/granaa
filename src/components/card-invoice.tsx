"use client";

import { CreditCard as CardIcon } from "lucide-react";
import Link from "next/link";
import { fullDate } from "@/lib/dates";
import { cardUsedLimit, type InvoiceStatus, type InvoiceSummary } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import type { CreditCard } from "@/lib/types";
import { useData } from "./data-provider";
import { EntityIcon } from "./icons";
import { Badge, ProgressBar } from "./ui";

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: "neutral" | "good" | "warning" | "danger" }> = {
  aberta: { label: "Aberta", tone: "neutral" },
  futura: { label: "Futura", tone: "neutral" },
  fechada: { label: "Fechada", tone: "warning" },
  vencida: { label: "Vencida", tone: "danger" },
  paga: { label: "Paga", tone: "good" },
};

/** Barra "Usado / Total" do limite. Fica âmbar a partir de 80% e vermelha a partir de 100%. */
export function LimitBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  const ratio = limit > 0 ? used / limit : 0;
  return (
    <div>
      <ProgressBar value={ratio} color={ratio >= 1 ? "var(--expense)" : ratio >= 0.8 ? "var(--warning)" : undefined} label={label} />
      <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
        <span>
          Usado: <span className="num text-ink-2">{formatMoney(used)}</span>
        </span>
        <span>
          Total: <span className="num text-ink-2">{formatMoney(limit)}</span>
        </span>
      </div>
    </div>
  );
}

/** Fatura de um cartão: nome, vencimento, valor, situação e limite. Tocar abre a fatura. */
export function CardInvoiceBlock({ card, invoice, bare }: { card: CreditCard; invoice: InvoiceSummary; /** sem a moldura de vidro, dentro de outro bloco */ bare?: boolean }) {
  const { transactions } = useData();
  const status = INVOICE_STATUS[invoice.status];
  const empty = invoice.total <= 0 && invoice.paid <= 0;
  return (
    <Link href={`/cartoes/${card.id}`} className={`block ${bare ? "py-4" : "card p-4"}`}>
      <span className="flex items-center gap-3">
        <EntityIcon icon={card.icon} name={card.name} color={card.color} fallback={CardIcon} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{card.name}</span>
          <span className="block text-xs text-muted">Vence em {fullDate(invoice.dueDate)}</span>
        </span>
        {/* fatura sem compras não está "paga" nem "aberta": não há o que pagar */}
        <Badge tone={empty ? "neutral" : status.tone}>{empty ? "Sem compras" : status.label}</Badge>
      </span>
      <span className="num mt-3 mb-3 block text-2xl font-medium tracking-tight">{formatMoney(invoice.total)}</span>
      <LimitBar used={cardUsedLimit(card, transactions)} limit={card.limit_amount} label={`Limite usado do ${card.name}`} />
    </Link>
  );
}
