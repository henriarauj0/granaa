"use client";

import { Pencil, Receipt, SearchX } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BillForm, BillRow, ContactForm, PayBillForm } from "@/components/company-forms";
import { CompanyOnly } from "@/components/company-only";
import { useData } from "@/components/data-provider";
import { TransactionRow } from "@/components/transaction-row";
import { Button, EmptyState, IconButton, PageHeader, Sheet, StatStrip } from "@/components/ui";
import { contactSpending, monthlyCost } from "@/lib/company";
import { formatMoney } from "@/lib/money";
import type { Bill, Contact } from "@/lib/types";

/** Fornecedor ou funcionário: quanto já custou, o que está em aberto e o histórico. */
export default function ContatoPage() {
  const { id } = useParams<{ id: string }>();
  const { contactById } = useData();
  const contact = contactById.get(id);
  return (
    <CompanyOnly title="Cadastro">
      {contact ? (
        <ContactDetail key={contact.id} contact={contact} />
      ) : (
        <>
          <PageHeader title="Cadastro" back="/inicio" />
          <EmptyState icon={<SearchX className="size-6" />} title="Cadastro não encontrado" />
        </>
      )}
    </CompanyOnly>
  );
}

type Panel = { type: "editar" } | { type: "nova" } | { type: "pagar"; bill: Bill } | { type: "conta"; bill: Bill };

function ContactDetail({ contact: c }: { contact: Contact }) {
  const router = useRouter();
  const { transactions, bills } = useData();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [shown, setShown] = useState(20);
  const close = () => setPanel(null);
  const employee = c.kind === "employee";
  const back = employee ? "/equipe" : "/fornecedores";

  const s = useMemo(() => contactSpending(c.id, transactions), [c.id, transactions]);
  const open = bills.filter((b) => b.contact_id === c.id && !b.transaction_id).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const openTotal = open.reduce((sum, b) => sum + b.amount, 0);
  const titles = { editar: "Editar cadastro", nova: "Nova conta a pagar", pagar: "Pagar conta", conta: "Editar conta" };

  return (
    <>
      <PageHeader
        title={c.name}
        back={back}
        subtitle={[c.active ? null : "Inativo", c.role, c.tax_id].filter(Boolean).join(" · ") || undefined}
        action={
          <IconButton label="Editar cadastro" onClick={() => setPanel({ type: "editar" })}>
            <Pencil className="size-5" />
          </IconButton>
        }
      />
      <div className="space-y-6">
        <StatStrip
          label="Resumo"
          items={[
            { label: "12 meses", value: formatMoney(s.year) },
            { label: "Em aberto", value: formatMoney(openTotal) },
            employee ? { label: "Por mês", value: formatMoney(monthlyCost(c)) } : { label: "Desde o início", value: formatMoney(s.total) },
          ]}
        />
        {c.notes ? <p className="card p-4 text-sm text-ink-2">{c.notes}</p> : null}
        {open.length > 0 ? (
          <section aria-labelledby="aberto-h">
            <h2 id="aberto-h" className="mb-2 px-1 text-lg font-medium">
              Em aberto
            </h2>
            <div className="card divide-y divide-line overflow-hidden">
              {open.map((b) => (
                <BillRow key={b.id} bill={b} onOpen={(bill) => setPanel({ type: "pagar", bill })} />
              ))}
            </div>
          </section>
        ) : null}
        <Button variant="secondary" className="w-full" onClick={() => setPanel({ type: "nova" })}>
          <Receipt className="size-4" /> Nova conta a pagar
        </Button>
        <section aria-labelledby="hist-h">
          <h2 id="hist-h" className="mb-2 px-1 text-lg font-medium">
            Histórico
          </h2>
          <div className="card p-2">
            {s.items.length === 0 ? (
              <EmptyState icon={<Receipt className="size-6" />} title="Nenhum pagamento ainda" text="As despesas ligadas a este cadastro aparecem aqui." />
            ) : (
              s.items.slice(0, shown).map((t) => <TransactionRow key={t.id} t={t} showDate hideContact />)
            )}
          </div>
          {s.items.length > shown ? (
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setShown(shown + 50)}>
              Mostrar mais
            </Button>
          ) : null}
        </section>
      </div>
      <Sheet open={panel !== null} onClose={close} title={panel ? titles[panel.type] : ""}>
        {panel?.type === "editar" ? (
          <ContactForm contact={c} kind={c.kind} onDone={close} onDeleted={() => router.replace(back)} />
        ) : panel?.type === "nova" ? (
          <BillForm kind="expense" contactId={c.id} onDone={close} />
        ) : panel?.type === "pagar" ? (
          <PayBillForm bill={panel.bill} onEdit={() => setPanel({ type: "conta", bill: panel.bill })} onDone={close} />
        ) : panel?.type === "conta" ? (
          <BillForm bill={panel.bill} kind={panel.bill.kind} onDone={close} />
        ) : null}
      </Sheet>
    </>
  );
}
