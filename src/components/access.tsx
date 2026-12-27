"use client";

// Convite por link e lista de quem tem acesso: usados em Compartilhar (finanças
// pessoais) e em Empresa (donos).

import { Check, Copy, Link2, Share2, UserMinus } from "lucide-react";
import { useState } from "react";
import { cancelInvites, createInvite, type LedgerMember } from "@/lib/api";
import { fullDate } from "@/lib/dates";
import { inviteLink } from "@/lib/invite";
import { useAuth } from "./auth-provider";
import { Button, ErrorBox } from "./ui";

/** Gera o link de uso único. Sem `companyId`, o convite é para as finanças pessoais. */
export function InviteLink({ companyId, shareText }: { companyId?: string; shareText: string }) {
  const { session } = useAuth();
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <>
      {link ? (
        <div className="space-y-2 rounded-2xl border border-brand p-4">
          <p className="text-sm font-semibold">Link do convite (aparece só agora)</p>
          <div className="flex items-center gap-2 rounded-2xl bg-surface-2 p-2 pl-3">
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
              className="inline-flex size-11 shrink-0 items-center justify-center glass-round rounded-full text-ink-2"
            >
              {copied ? <Check className="size-4 text-income" /> : <Copy className="size-4" />}
            </button>
          </div>
          {typeof navigator !== "undefined" && "share" in navigator ? (
            <Button variant="secondary" className="w-full" onClick={() => navigator.share({ title: "Granaa", text: shareText, url: link }).catch(() => undefined)}>
              <Share2 className="size-4" /> Enviar pelo WhatsApp ou outro app
            </Button>
          ) : null}
        </div>
      ) : null}
      <ErrorBox>{error}</ErrorBox>
      <div className="grid gap-2">
        <Button loading={busy} onClick={() => run(async () => setLink(inviteLink(window.location.origin, await createInvite(companyId))))}>
          <Link2 className="size-4" /> {link ? "Gerar outro link" : "Gerar link de convite"}
        </Button>
        {link ? (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await cancelInvites(companyId ?? session?.user.id ?? "");
                setLink(null);
              })
            }
          >
            Cancelar convites não usados
          </Button>
        ) : null}
      </div>
    </>
  );
}

export function MemberList({
  members,
  busy,
  myId,
  canRemove,
  onRemove,
}: {
  /** null enquanto carrega */
  members: LedgerMember[] | null;
  busy: boolean;
  /** marca com "você" a própria pessoa */
  myId?: string;
  canRemove: (m: LedgerMember) => boolean;
  onRemove: (m: LedgerMember) => void;
}) {
  if (members === null) return <p className="text-sm text-muted">Carregando…</p>;
  if (members.length === 0) return <p className="text-sm text-muted">Ninguém por enquanto.</p>;
  return (
    <ul className="divide-y divide-line">
      {members.map((m) => (
        <li key={m.member_id} className="flex items-center gap-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{m.member_email || "Sem e-mail"}</span>
            <span className="text-xs text-muted">
              Desde {fullDate(m.created_at.slice(0, 10))}
              {m.member_id === myId ? " · você" : ""}
            </span>
          </span>
          {canRemove(m) ? (
            <Button variant="danger" className="min-h-11 px-3 text-sm" disabled={busy} onClick={() => onRemove(m)}>
              <UserMinus className="size-4" /> Tirar
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
