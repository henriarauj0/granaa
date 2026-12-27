"use client";

import { ArrowLeftRight, Check, CreditCard, FileUp, Receipt, Repeat, Smartphone } from "lucide-react";
import Link from "next/link";
import { shortDate } from "@/lib/dates";
import { NO_CATEGORY, ORIGIN_LABEL, transactionOrigin, transactionSource, type TransactionOrigin } from "@/lib/finance";
import type { Transaction } from "@/lib/types";
import { useData } from "./data-provider";
import { EntityIcon, payeeIcon } from "./icons";
import { Money } from "./ui";

/**
 * Um lançamento. Tocar abre a edição (onde também dá para excluir).
 * Com `onToggle`, a linha vira uma caixa de seleção, usada na exclusão em lote.
 */
const ORIGIN_ICON: Record<TransactionOrigin, typeof Repeat> = { recorrente: Repeat, atalho: Smartphone, importado: FileUp };

/** Selo pequeno que mostra o que o app fez sozinho; o rótulo vai para leitores de tela. */
export function OriginMark({ origin }: { origin: TransactionOrigin }) {
  const Icon = ORIGIN_ICON[origin];
  return <Icon className="size-3 shrink-0" role="img" aria-label={ORIGIN_LABEL[origin]}>{<title>{ORIGIN_LABEL[origin]}</title>}</Icon>;
}

export function TransactionRow({
  t,
  showDate = false,
  hideContact = false,
  boxed = false,
  selected,
  onToggle,
}: {
  t: Transaction;
  showDate?: boolean;
  /** na tela do próprio fornecedor ou funcionário, o nome já está no título */
  hideContact?: boolean;
  /** cartão próprio, como na lista de Lançamentos */
  boxed?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const { categoryById, accountById, cardById, contactById } = useData();
  const contact = t.contact_id && !hideContact ? contactById.get(t.contact_id)?.name : null;
  const category = t.category_id ? categoryById.get(t.category_id) : null;
  const card = t.card_id ? cardById.get(t.card_id) : null;
  const where = transactionSource(t, (id) => accountById.get(id)?.name, (id) => cardById.get(id)?.name);

  const sign: "income" | "expense" | "neutral" =
    t.kind === "income" ? "income" : t.kind === "expense" ? "expense" : "neutral";
  const Icon = t.kind === "transfer" ? ArrowLeftRight : t.kind === "card_payment" ? Receipt : card ? CreditCard : null;
  const kindName = t.kind === "transfer" ? "Transferência" : t.kind === "card_payment" ? "Pagamento de fatura" : NO_CATEGORY;

  const origin = transactionOrigin(t);

  const selecting = onToggle !== undefined;
  const shell = `flex w-full items-center gap-3 text-left ${
    boxed ? "card px-3.5 py-3 hover:bg-surface-2" : "rounded-xl px-2 py-2.5 hover:bg-surface-2"
  } ${selected ? "ring-2 ring-brand" : ""}`;

  const body = (
    <>
      {selecting ? (
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? "border-brand bg-fill text-on-fill" : "border-line"
          }`}
          aria-hidden
        >
          {selected ? <Check className="size-5" strokeWidth={3} /> : null}
        </span>
      ) : (
        <EntityIcon
          icon={payeeIcon(t.description, category?.icon)}
          name={category?.name ?? t.description}
          color={category?.color ?? "var(--muted)"}
          fallback={category ? null : Icon}
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {t.description}
          {t.installment_total ? (
            <span className="ml-1 text-xs font-normal text-muted">
              {t.installment_number}/{t.installment_total}
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-1 text-xs text-muted">
          {card && t.kind !== "card_payment" ? <CreditCard className="size-3 shrink-0" aria-label="Cartão" /> : null}
          {origin ? <OriginMark origin={origin} /> : null}
          <span className="truncate">{[showDate ? shortDate(t.date) : null, contact && !t.description.includes(contact) ? contact : null, category?.name ?? kindName, where].filter(Boolean).join(" · ")}</span>
        </span>
      </span>
      <Money value={t.amount} kind={sign} className="text-sm font-semibold" />
    </>
  );

  if (selecting) {
    return (
      <button type="button" role="checkbox" aria-checked={!!selected} onClick={() => onToggle(t.id)} className={shell}>
        {body}
      </button>
    );
  }
  return (
    <Link href={`/lancamentos/${t.id}`} className={shell}>
      {body}
    </Link>
  );
}
