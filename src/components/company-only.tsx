"use client";

import { Building2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useData } from "./data-provider";
import { EmptyState, PageHeader } from "./ui";

/** Telas que só existem na empresa: nas finanças pessoais, explica como abrir. */
export function CompanyOnly({ title, children }: { title: string; children: ReactNode }) {
  if (useData().ledger.company) return children;
  return (
    <>
      <PageHeader title={title} back="/inicio" />
      <div className="card">
        <EmptyState
          icon={<Building2 className="size-6" />}
          title="Esta tela é do perfil de empresa"
          text="Para abrir ou criar uma empresa, toque no seu nome, no topo do Início."
          action={
            <Link href="/empresa" className="font-semibold text-brand">
              Ver empresas
            </Link>
          }
        />
      </div>
    </>
  );
}
