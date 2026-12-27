"use client";

import { Building2, ChevronRight, DatabaseZap, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { InviteLink, MemberList } from "@/components/access";
import { useAuth } from "@/components/auth-provider";
import { useData } from "@/components/data-provider";
import { toast } from "@/components/toast";
import { Button, EmptyState, ErrorBox, Field, PageHeader } from "@/components/ui";
import { COMPANY_MIGRATION, createCompany, deleteCompany, leaveLedger, listMembers, removeMember, updateCompany, type LedgerMember } from "@/lib/api";
import type { Company } from "@/lib/types";

export default function EmpresaPage() {
  // useSearchParams exige um Suspense em volta para o build estático
  return (
    <Suspense fallback={null}>
      <Empresa />
    </Suspense>
  );
}

function Empresa() {
  const { ledger } = useData();
  const creating = useSearchParams().get("nova") !== null;
  if (ledger.companies === null)
    return (
      <>
        <PageHeader title="Empresas" back="/inicio" />
        <div className="card">
          <EmptyState
            icon={<DatabaseZap className="size-6" />}
            title="Falta preparar o banco de dados"
            text={`Rode no SQL Editor do Supabase o arquivo ${COMPANY_MIGRATION}, depois das outras migrações pendentes, e abra esta tela de novo.`}
          />
        </div>
      </>
    );
  if (ledger.company && !creating) return <Manage key={ledger.company.id} company={ledger.company} />;
  return <ListAndCreate companies={ledger.companies} />;
}

function CompanyFields({ name, setName, taxId, setTaxId }: { name: string; setName: (v: string) => void; taxId: string; setTaxId: (v: string) => void }) {
  return (
    <>
      <Field label="Nome da empresa">{(id) => <input id={id} className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="CNPJ (opcional)">
        {(id) => <input id={id} className="field num" inputMode="numeric" maxLength={20} placeholder="00.000.000/0000-00" value={taxId} onChange={(e) => setTaxId(e.target.value)} />}
      </Field>
    </>
  );
}

function ListAndCreate({ companies }: { companies: Company[] }) {
  const router = useRouter();
  const { switchLedger } = useData();
  const [name, setName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openCompany(id: string) {
    switchLedger(id);
    router.push("/inicio");
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Informe o nome da empresa.");
    setBusy(true);
    setError(null);
    try {
      const id = await createCompany(name, taxId);
      toast("Empresa criada");
      openCompany(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar a empresa.");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Empresas" back="/inicio" />
      <div className="space-y-6">
        {companies.length > 0 ? (
          <div className="card divide-y divide-line overflow-hidden">
            {companies.map((c) => (
              <button key={c.id} type="button" onClick={() => openCompany(c.id)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-2">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Building2 className="size-5" />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <ChevronRight className="size-5 text-muted" aria-hidden />
              </button>
            ))}
          </div>
        ) : null}
        <form onSubmit={create} className="card space-y-4 p-5">
          <div>
            <h2 className="text-lg font-medium">Criar empresa</h2>
            <p className="mt-1 text-sm text-muted">
              A empresa tem contas, cartões e lançamentos próprios, separados das suas finanças pessoais. Você alterna entre os dois pelo nome, no topo do Início.
            </p>
          </div>
          <CompanyFields name={name} setName={setName} taxId={taxId} setTaxId={setTaxId} />
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" loading={busy} className="w-full">
            Criar empresa
          </Button>
        </form>
      </div>
    </>
  );
}

function Manage({ company }: { company: Company }) {
  const { session } = useAuth();
  const router = useRouter();
  const { switchLedger, reload } = useData();
  const myId = session?.user.id ?? "";
  // quem criou administra; se a conta dessa pessoa acabou, qualquer dono administra
  const admin = company.created_by === myId || company.created_by === null;
  const [name, setName] = useState(company.name);
  const [taxId, setTaxId] = useState(company.tax_id ?? "");
  const [members, setMembers] = useState<LedgerMember[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMembers(await listMembers(company.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar os donos.");
    }
  }, [company.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial da página
    load();
  }, [load]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  function backToPersonal() {
    switchLedger(myId);
    router.push("/inicio");
  }

  return (
    <>
      <PageHeader title="Empresa" back="/mais" />
      <div className="space-y-5">
        <ErrorBox>{error}</ErrorBox>
        {admin ? (
          <form
            className="card space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return setError("Informe o nome da empresa.");
              run(async () => {
                await updateCompany(company.id, name, taxId);
                await reload();
                toast("Empresa atualizada");
              });
            }}
          >
            <CompanyFields name={name} setName={setName} taxId={taxId} setTaxId={setTaxId} />
            <Button type="submit" variant="secondary" loading={busy} className="w-full">
              Salvar
            </Button>
          </form>
        ) : (
          <div className="card p-5">
            <p className="font-medium">{company.name}</p>
            {company.tax_id ? <p className="num text-sm text-muted">{company.tax_id}</p> : null}
          </div>
        )}

        <section className="card space-y-4 p-5">
          <div>
            <h2 className="text-lg font-medium">Donos</h2>
            <p className="mt-1 text-sm text-muted">
              Todos os donos veem e alteram tudo da empresa, inclusive os salários. Ninguém vê as finanças pessoais do outro.
              {admin ? " O link do convite serve uma única vez e vale 7 dias." : " Só quem criou a empresa convida ou tira donos."}
            </p>
          </div>
          <MemberList
            members={members}
            busy={busy}
            myId={myId}
            canRemove={(m) => admin && m.member_id !== myId}
            onRemove={(m) => {
              if (window.confirm(`Tirar o acesso de ${m.member_email}? A pessoa deixa de ver a empresa na hora.`))
                run(async () => {
                  await removeMember(company.id, m.member_id);
                  await load();
                });
            }}
          />
          {admin ? <InviteLink companyId={company.id} shareText={`Convite para acessar a empresa ${company.name} no Granaa`} /> : null}
        </section>

        {admin ? (
          <Button
            variant="danger"
            className="w-full"
            disabled={busy}
            onClick={() => {
              const typed = window.prompt(`Isto apaga para sempre os lançamentos, contas, fornecedores e funcionários da empresa, para todos os donos. Para confirmar, digite o nome: ${company.name}`);
              if (typed === null) return;
              if (typed.trim() !== company.name) return setError("O nome digitado não confere. A empresa não foi excluída.");
              run(async () => {
                await deleteCompany(company.id);
                backToPersonal();
              });
            }}
          >
            <Trash2 className="size-4" /> Excluir empresa
          </Button>
        ) : (
          <Button
            variant="danger"
            className="w-full"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Sair de ${company.name}? Para voltar, você precisa de outro convite.`))
                run(async () => {
                  await leaveLedger(company.id, myId);
                  backToPersonal();
                });
            }}
          >
            Sair da empresa
          </Button>
        )}
      </div>
    </>
  );
}
