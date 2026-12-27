"use client";

import { Plus, Receipt } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { BillForm, BillRow, PayBillForm } from "@/components/company-forms";
import { CompanyOnly } from "@/components/company-only";
import { useData } from "@/components/data-provider";
import { Button, EmptyState, IconButton, PageHeader, Segmented, Sheet, StatStrip } from "@/components/ui";
import { billStatus, billTotals } from "@/lib/company";
import { formatMoney } from "@/lib/money";
import type { Bill } from "@/lib/types";

/** Quantas contas quitadas aparecem de início. */
const PAID_SHOWN = 10;

export default function ContasAPagarPage() {
  // useSearchParams exige um Suspense em volta para o build estático
  return (
    <CompanyOnly title="A pagar e a receber">
      <Suspense fallback={null}>
        <Bills />
      </Suspense>
    </CompanyOnly>
  );
}

function Bills() {
  const params = useSearchParams();
  const { bills, transactions } = useData();
  const [kind, setKind] = useState<Bill["kind"]>(params.get("tipo") === "receber" ? "income" : "expense");
  const [open, setOpen] = useState<{ bill: Bill | null; editing: boolean } | null>(params.get("nova") ? { bill: null, editing: true } : null);
  const [allPaid, setAllPaid] = useState(false);
  const close = () => setOpen(null);
  const pay = kind === "expense";

  const totals = useMemo(() => billTotals(bills, kind), [bills, kind]);
  const groups = useMemo(() => {
    const list = bills.filter((b) => b.kind === kind);
    const by = (status: string) => list.filter((b) => billStatus(b) === status);
    // vencidas e a vencer: a mais urgente primeiro; quitadas: a mais recente primeiro
    const asc = (l: Bill[]) => [...l].sort((a, b) => a.due_date.localeCompare(b.due_date));
    return { overdue: asc(by("overdue")), open: asc(by("open")), paid: by("paid") };
  }, [bills, kind]);
  const amounts = useMemo(() => new Map(transactions.map((t) => [t.id, t.amount])), [transactions]);

  const section = (title: string, list: Bill[], total?: number) =>
    list.length === 0 ? null : (
      <section aria-label={title}>
        <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-lg font-medium">{title}</h2>
          {total === undefined ? null : <span className="num text-sm text-muted">{formatMoney(total)}</span>}
        </div>
        <div className="card divide-y divide-line overflow-hidden">
          {list.map((b) => (
            <BillRow key={b.id} bill={b} paidAmount={b.transaction_id ? amounts.get(b.transaction_id) : undefined} onOpen={(bill) => setOpen({ bill, editing: false })} />
          ))}
        </div>
      </section>
    );

  return (
    <>
      <PageHeader
        title={pay ? "A pagar" : "A receber"}
        eye
        action={
          <IconButton label={pay ? "Nova conta a pagar" : "Nova conta a receber"} onClick={() => setOpen({ bill: null, editing: true })} className="fill shrink-0 !text-on-fill">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <div className="space-y-6">
        <Segmented<Bill["kind"]>
          label="Tipo de conta"
          value={kind}
          onChange={setKind}
          options={[
            { value: "expense", label: "A pagar" },
            { value: "income", label: "A receber" },
          ]}
        />
        <StatStrip
          label={pay ? "Resumo das contas a pagar" : "Resumo das contas a receber"}
          items={[
            { label: pay ? "Vencidas" : "Atrasadas", value: formatMoney(totals.overdue), tone: totals.overdue > 0 ? "expense" : undefined },
            { label: "30 dias", value: formatMoney(totals.next30) },
            { label: "Em aberto", value: formatMoney(totals.open) },
          ]}
        />
        {groups.overdue.length + groups.open.length + groups.paid.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Receipt className="size-6" />}
              title={pay ? "Nenhuma conta a pagar" : "Nenhuma conta a receber"}
              text={
                pay
                  ? "Cadastre boletos, impostos e aluguel com a data de vencimento. Ao marcar como paga, o lançamento entra sozinho."
                  : "Cadastre o que os clientes ainda vão pagar. Ao marcar como recebida, a receita entra sozinha."
              }
              action={
                <button type="button" className="font-semibold text-brand" onClick={() => setOpen({ bill: null, editing: true })}>
                  Criar conta
                </button>
              }
            />
          </div>
        ) : null}
        {section(pay ? "Vencidas" : "Atrasadas", groups.overdue, totals.overdue)}
        {section("A vencer", groups.open, totals.open - totals.overdue)}
        {section(pay ? "Pagas" : "Recebidas", allPaid ? groups.paid : groups.paid.slice(0, PAID_SHOWN))}
        {!allPaid && groups.paid.length > PAID_SHOWN ? (
          <Button variant="secondary" className="w-full" onClick={() => setAllPaid(true)}>
            Mostrar todas ({groups.paid.length})
          </Button>
        ) : null}
      </div>
      <Sheet
        open={open !== null}
        onClose={close}
        title={!open?.bill ? (pay ? "Nova conta a pagar" : "Nova conta a receber") : open.editing ? "Editar conta" : pay ? "Pagar conta" : "Receber conta"}
      >
        {!open ? null : open.bill && !open.editing ? (
          <PayBillForm bill={open.bill} onEdit={() => setOpen({ bill: open.bill, editing: true })} onDone={close} />
        ) : (
          <BillForm bill={open.bill ?? undefined} kind={kind} onDone={close} />
        )}
      </Sheet>
    </>
  );
}
