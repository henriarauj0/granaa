"use client";

import { CalendarPlus, ChevronRight, HandCoins, IdCard, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ContactForm, PayrollForm, ProLaboreForm } from "@/components/company-forms";
import { CompanyOnly } from "@/components/company-only";
import { useData } from "@/components/data-provider";
import { EmptyState, IconButton, PageHeader, Sheet, StatStrip } from "@/components/ui";
import { monthlyCost } from "@/lib/company";
import { formatMoney } from "@/lib/money";

type Panel = "novo" | "folha" | "pro-labore";

export default function EquipePage() {
  return (
    <CompanyOnly title="Equipe">
      <Team />
    </CompanyOnly>
  );
}

function Team() {
  const { contacts } = useData();
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => setPanel(null);
  const staff = contacts.filter((c) => c.kind === "employee").sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const active = staff.filter((c) => c.active);
  const sum = (pick: (c: (typeof staff)[number]) => number) => active.reduce((acc, c) => acc + pick(c), 0);

  return (
    <>
      <PageHeader
        title="Equipe"
        subtitle={active.length === 0 ? undefined : <span className="num">{formatMoney(sum(monthlyCost))} por mês</span>}
        eye
        action={
          <IconButton label="Novo funcionário" onClick={() => setPanel("novo")} className="fill shrink-0 !text-on-fill">
            <Plus className="size-5" />
          </IconButton>
        }
      />
      <div className="space-y-6">
        {active.length > 0 ? (
          <StatStrip
            label="Custo mensal da equipe"
            items={[
              { label: "Salários", value: formatMoney(sum((c) => c.salary)) },
              { label: "Encargos", value: formatMoney(sum((c) => c.charges)) },
              { label: "Benefícios", value: formatMoney(sum((c) => c.benefits)) },
            ]}
          />
        ) : null}
        <div className="card divide-y divide-line overflow-hidden">
          {active.length > 0 ? (
            <Action icon={<CalendarPlus className="size-5" />} title="Gerar a folha do mês" text="Cria as contas a pagar de cada funcionário" onClick={() => setPanel("folha")} />
          ) : null}
          <Action icon={<HandCoins className="size-5" />} title="Registrar pró-labore" text="Sai da empresa e entra no seu perfil pessoal" onClick={() => setPanel("pro-labore")} />
        </div>
        <div className="card divide-y divide-line overflow-hidden">
          {staff.length === 0 ? (
            <EmptyState
              icon={<IdCard className="size-6" />}
              title="Nenhum funcionário"
              text="Cadastre salário, encargos e benefícios para saber quanto a equipe custa por mês."
              action={
                <button type="button" className="font-semibold text-brand" onClick={() => setPanel("novo")}>
                  Cadastrar funcionário
                </button>
              }
            />
          ) : (
            staff.map((c) => (
              <Link key={c.id} href={`/contatos/${c.id}`} className={`flex items-center gap-3 p-4 hover:bg-surface-2 ${c.active ? "" : "text-muted"}`}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-medium text-brand" aria-hidden>
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-xs text-muted">{[c.role, c.active ? `Recebe dia ${c.pay_day}` : "Inativo"].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="num shrink-0 text-sm font-semibold">{formatMoney(monthlyCost(c))}</span>
                <ChevronRight className="-mr-1 size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            ))
          )}
        </div>
        <p className="px-1 text-xs text-muted">O app soma os valores que você informa. Ele não calcula folha, INSS nem FGTS.</p>
      </div>
      <Sheet open={panel !== null} onClose={close} title={panel === "novo" ? "Novo funcionário" : panel === "folha" ? "Folha do mês" : "Pró-labore"}>
        {panel === "novo" ? <ContactForm kind="employee" onDone={close} /> : panel === "folha" ? <PayrollForm onDone={close} /> : <ProLaboreForm onDone={close} />}
      </Sheet>
    </>
  );
}

function Action({ icon, title, text, onClick }: { icon: ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-xs text-muted">{text}</span>
      </span>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </button>
  );
}
