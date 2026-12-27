"use client";

import { Building2, Check, ChevronDown, Plus, User, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "./auth-provider";
import { useData } from "./data-provider";
import { Sheet } from "./ui";

/** Nome do perfil aberto; tocar mostra os outros: pessoal, empresas e finanças compartilhadas. */
export function LedgerSwitch() {
  const { session } = useAuth();
  const { profile, ledger, switchLedger } = useData();
  const [open, setOpen] = useState(false);
  const myId = session?.user.id ?? "";
  const current = ledger.company?.name ?? (ledger.isShared ? `Finanças de ${ledger.ownerName}` : profile?.full_name || "Granaa");

  const options = [
    { id: myId, name: "Pessoal", text: profile?.full_name || "Suas finanças", icon: User },
    ...(ledger.companies ?? []).map((c) => ({ id: c.id, name: c.name, text: "Empresa", icon: Building2 })),
    ...ledger.shared.map((l) => ({ id: l.owner_id, name: `Finanças de ${l.name}`, text: "Compartilhada com você", icon: Users })),
  ];
  const row = "flex min-h-16 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-surface-2";
  const badge = "flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Trocar de perfil. Aberto: ${current}`}
        aria-haspopup="dialog"
        className="-my-2 flex min-h-11 max-w-full items-center gap-1 font-medium"
      >
        <span className="truncate">{current}</span>
        <ChevronDown className="size-4 shrink-0 text-ink-2" aria-hidden />
      </button>
      {/* fora do topo, que é escuro nos dois temas e corta o que passa da borda */}
      {open
        ? createPortal(
            <Sheet open onClose={() => setOpen(false)} title="Trocar de perfil">
              <div className="-mx-2 space-y-1">
                {options.map(({ id, name, text, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === ledger.owner}
                    className={row}
                    onClick={() => {
                      setOpen(false);
                      if (id !== ledger.owner) switchLedger(id);
                    }}
                  >
                    <span className={badge}>
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{name}</span>
                      <span className="block truncate text-xs text-muted">{text}</span>
                    </span>
                    {id === ledger.owner ? <Check className="size-5 text-brand" aria-hidden /> : null}
                  </button>
                ))}
                <Link href="/empresa?nova=1" className={row}>
                  <span className={badge}>
                    <Plus className="size-5" />
                  </span>
                  <span className="font-medium">Criar empresa</span>
                </Link>
              </div>
            </Sheet>,
            document.body,
          )
        : null}
    </>
  );
}
