"use client";

import { Check, Copy, DatabaseZap, Link2, Share2, UserMinus, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { useData } from "@/components/data-provider";
import { Button, EmptyState, ErrorBox, PageHeader } from "@/components/ui";
import { cancelInvites, createInvite, leaveLedger, listMembers, removeMember, type LedgerMember } from "@/lib/api";
import { fullDate } from "@/lib/dates";
import { inviteLink } from "@/lib/invite";

export default function CompartilharPage() {
  const { session } = useAuth();
  const { ledger, switchLedger, reload } = useData();
  const myId = session?.user.id ?? "";
  const [members, setMembers] = useState<LedgerMember[] | null>(null);
  const [ready, setReady] = useState(true);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!myId) return;
    try {
      setMembers(await listMembers(myId));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (/migração|does not exist|schema cache/i.test(msg)) setReady(false);
      else setError(msg || "Não foi possível carregar.");
    }
  }, [myId]);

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

  if (!ready) {
    return (
      <>
        <PageHeader title="Compartilhar" back="/mais" />
        <div className="card">
          <EmptyState
            icon={<DatabaseZap className="size-6" />}
            title="Falta preparar o banco de dados"
            text="Rode no SQL Editor do Supabase o arquivo supabase/migrations/20261212000000_compartilhamento.sql e abra esta tela de novo."
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Compartilhar" back="/mais" subtitle="Dê acesso às suas finanças a quem divide as contas com você" />

      <div className="space-y-5">
        <section className="card space-y-4 p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Users className="size-5" />
            </span>
            <p className="text-sm text-ink-2">
              Quem aceitar o convite vê e edita suas contas, cartões, lançamentos, metas e investimentos, como você. O atalho do
              Apple Pay continua só seu. O link serve uma única vez e vale 7 dias. Mande só para quem você confia.
            </p>
          </div>

          {link ? (
            <div className="space-y-2 rounded-2xl border border-brand p-4">
              <p className="text-sm font-semibold">Link do convite (aparece só agora)</p>
              <div className="flex items-center gap-2 rounded-xl bg-surface-2 p-2 pl-3">
                <code className="min-w-0 flex-1 break-all text-xs">{link}</code>
                <button
                  type="button"
                  aria-label="Copiar"
                  title="Copiar"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      // sem permissão: o texto continua visível para copiar à mão
                    }
                  }}
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-2"
                >
                  {copied ? <Check className="size-4 text-income" /> : <Copy className="size-4" />}
                </button>
              </div>
              {typeof navigator !== "undefined" && "share" in navigator ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => navigator.share({ title: "Granaa", text: "Convite para acessar minhas finanças no Granaa", url: link }).catch(() => undefined)}
                >
                  <Share2 className="size-4" /> Enviar pelo WhatsApp ou outro app
                </Button>
              ) : null}
            </div>
          ) : null}

          <ErrorBox>{error}</ErrorBox>

          <div className="grid gap-2">
            <Button
              loading={busy}
              onClick={() =>
                run(async () => {
                  const code = await createInvite();
                  setLink(inviteLink(window.location.origin, code));
                })
              }
            >
              <Link2 className="size-4" /> {link ? "Gerar outro link" : "Gerar link de convite"}
            </Button>
            {link ? (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await cancelInvites(myId);
                    setLink(null);
                  })
                }
              >
                Cancelar convites não usados
              </Button>
            ) : null}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Quem acessa suas finanças</h2>
          {members === null ? (
            <p className="text-sm text-muted">Carregando…</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted">Ninguém por enquanto.</p>
          ) : (
            <ul className="divide-y divide-line">
              {members.map((m) => (
                <li key={m.member_id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.member_email || "Sem e-mail"}</span>
                    <span className="text-xs text-muted">Desde {fullDate(m.created_at.slice(0, 10))}</span>
                  </span>
                  <Button
                    variant="danger"
                    className="min-h-10 px-3 text-sm"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Tirar o acesso de ${m.member_email}? A pessoa deixa de ver suas finanças na hora.`))
                        run(async () => {
                          await removeMember(myId, m.member_id);
                          await load();
                        });
                    }}
                  >
                    <UserMinus className="size-4" /> Tirar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Compartilhadas com você</h2>
          {ledger.shared.length === 0 ? (
            <p className="text-sm text-muted">Quando alguém compartilhar as finanças com você, elas aparecem aqui.</p>
          ) : (
            <ul className="divide-y divide-line">
              {ledger.shared.map((l) => (
                <li key={l.owner_id} className="flex items-center gap-2 py-3">
                  <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
                  {ledger.owner === l.owner_id ? (
                    <span className="text-xs font-semibold text-brand">Aberta agora</span>
                  ) : (
                    <Button variant="secondary" className="min-h-10 px-3 text-sm" onClick={() => switchLedger(l.owner_id)}>
                      Abrir
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="min-h-10 px-3 text-sm"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Sair das finanças de ${l.name}? Para voltar, a pessoa precisa mandar outro convite.`))
                        run(async () => {
                          await leaveLedger(l.owner_id, myId);
                          if (ledger.owner === l.owner_id) switchLedger(myId);
                          else await reload();
                        });
                    }}
                  >
                    Sair
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
