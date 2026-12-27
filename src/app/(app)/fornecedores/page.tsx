"use client";

import { ChevronRight, Plus, Truck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ContactForm } from "@/components/company-forms";
import { CompanyOnly } from "@/components/company-only";
import { useData } from "@/components/data-provider";
import { EntityIcon, payeeIcon } from "@/components/icons";
import { EmptyState, IconButton, PageHeader, ProgressBar, Sheet } from "@/components/ui";
import { contactSpending } from "@/lib/company";
import { formatMoney } from "@/lib/money";

export default function FornecedoresPage() {
  return (
    <CompanyOnly title="Fornecedores">
      <Suppliers />
    </CompanyOnly>
  );
}

function Suppliers() {
  const { contacts, transactions, bills } = useData();
  const [adding, setAdding] = useState(false);
  const rows = useMemo(
    () =>
      contacts
        .filter((c) => c.kind === "supplier")
        .map((c) => ({
          contact: c,
          year: contactSpending(c.id, transactions).year,
          open: bills.filter((b) => b.contact_id === c.id && !b.transaction_id && b.kind === "expense").reduce((sum, b) => sum + b.amount, 0),
        }))
        .sort((a, b) => Number(b.contact.active) - Number(a.contact.active) || b.year - a.year || a.contact.name.localeCompare(b.contact.name)),
    [contacts, transactions, bills],
  );
  const total = rows.reduce((sum, r) => sum + r.year, 0);

  return (
    <>
      <PageHeader
        title="Fornecedores"
        subtitle={total > 0 ? <span className="num">{formatMoney(total)} em 12 meses</span> : undefined}
        eye
        action={
          <IconButton label="Novo fornecedor" onClick={() => setAdding(true)} className="fill shrink-0 !text-on-fill">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <div className="card divide-y divide-line overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Truck className="size-6" />}
            title="Nenhum fornecedor"
            text="Cadastre de quem a empresa compra para ver quanto gasta com cada um."
            action={
              <button type="button" className="font-semibold text-brand" onClick={() => setAdding(true)}>
                Cadastrar fornecedor
              </button>
            }
          />
        ) : (
          rows.map(({ contact: c, year, open }) => (
            <Link key={c.id} href={`/contatos/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-surface-2">
              <EntityIcon icon={payeeIcon(c.name)} name={c.name} color="var(--muted)" fallback={Truck} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="num shrink-0 text-sm font-semibold">{formatMoney(year)}</span>
                </span>
                <span className="mb-2 block truncate text-xs text-muted">
                  {[c.active ? null : "Inativo", c.role, open > 0 ? `${formatMoney(open)} em aberto` : null].filter(Boolean).join(" · ") || "Nada em aberto"}
                </span>
                <ProgressBar thin value={total > 0 ? year / total : 0} label={`Participação de ${c.name}`} />
              </span>
              <ChevronRight className="-mr-1 size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          ))
        )}
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Novo fornecedor">
        <ContactForm kind="supplier" onDone={() => setAdding(false)} />
      </Sheet>
    </>
  );
}
