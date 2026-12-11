"use client";

import { ChartNoAxesColumn, CreditCard, Home, ListOrdered, Plus, Target, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { readPendingInvite } from "@/lib/invite";
import { supabaseConfigured } from "@/lib/supabase";
import { useAuth } from "./auth-provider";
import { ConfigMissing } from "./config-missing";
import { DataProvider, useData } from "./data-provider";
import { LoadingScreen, useOpeningHold } from "./loading-screen";
import { Toaster } from "./toast";
import { Button, ErrorBox } from "./ui";

const NAV = [
  { href: "/inicio", label: "Início", icon: Home },
  { href: "/lancamentos", label: "Lançamentos", icon: ListOrdered },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/investimentos", label: "Investir", icon: ChartNoAxesColumn },
  { href: "/metas", label: "Metas", icon: Target },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const router = useRouter();
  const opening = useOpeningHold();

  useEffect(() => {
    if (supabaseConfigured && !loading && !session) router.replace("/entrar");
    // convite aberto antes de entrar: volta para ele depois do login
    else if (session && readPendingInvite()) router.replace("/convite");
  }, [loading, session, router]);

  if (!supabaseConfigured) return <ConfigMissing />;
  if (loading || !session) return <LoadingScreen />;

  return (
    <DataProvider>
      <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-32 pt-6 sm:px-6">
        <DataGate opening={opening}>{children}</DataGate>
      </div>
      <BottomNav />
      <Toaster />
    </DataProvider>
  );
}

/** Esboço da tela enquanto os dados chegam: mostra onde cada bloco vai aparecer. */
function PageSkeleton() {
  const block = "animate-pulse rounded-3xl bg-line";
  return (
    <div role="status" aria-busy="true" className="space-y-5">
      <span className="sr-only">Carregando seus dados…</span>
      <div className="flex items-center justify-between" aria-hidden>
        <div className="space-y-2">
          <div className="h-3.5 w-20 animate-pulse rounded-full bg-line" />
          <div className="h-8 w-48 animate-pulse rounded-xl bg-line" />
        </div>
        <div className="size-12 animate-pulse rounded-full bg-line" />
      </div>
      <div className={`${block} h-12 rounded-full`} aria-hidden />
      <div className={`${block} h-40`} aria-hidden />
      <div className={`${block} h-20`} aria-hidden />
      <div className={`${block} h-56`} aria-hidden />
    </div>
  );
}

function DataGate({ children, opening }: { children: ReactNode; opening: boolean }) {
  const { loading, ready, error, reload } = useData();
  // abrindo o app: tela de abertura; recarregando depois (trocar de finanças): esboço da tela
  if (opening || (loading && !ready)) return <LoadingScreen />;
  if (loading) return <PageSkeleton />;
  if (error)
    return (
      <div className="space-y-4 py-10">
        <ErrorBox>Não foi possível carregar seus dados: {error}</ErrorBox>
        <Button onClick={() => reload()}>Tentar de novo</Button>
      </div>
    );
  return (
    <>
      <SharedBanner />
      {children}
    </>
  );
}

/** Aviso fixo enquanto as finanças abertas são de outra pessoa. */
function SharedBanner() {
  const { session } = useAuth();
  const { ledger, switchLedger } = useData();
  if (!ledger.isShared || !session) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand">
      <Users className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        Finanças de <strong>{ledger.ownerName}</strong>
      </span>
      <button type="button" onClick={() => switchLedger(session.user.id)} className="shrink-0 font-semibold underline">
        Voltar às minhas
      </button>
    </div>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const left = NAV.slice(0, 2);
  const right = NAV.slice(2);
  // cada item parte da largura do próprio rótulo e divide o que sobrar
  const item = ({ href, label, icon: Icon }: (typeof NAV)[number]) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className="flex min-w-0 flex-auto flex-col items-center gap-0.5 py-2 text-micro font-medium text-muted aria-[current=page]:text-brand"
    >
      <Icon className="size-6" strokeWidth={isActive(href) ? 2.4 : 1.8} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
  return (
    <nav aria-label="Navegação principal" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center px-0.5">
        {left.map(item)}
        <div className="flex w-16 flex-none justify-center">
          <Link
            href="/lancamentos/novo"
            aria-label="Novo lançamento"
            className="-mt-6 flex size-14 items-center justify-center rounded-2xl bg-brand text-on-brand shadow-lg ring-4 ring-bg"
          >
            <Plus className="size-7" strokeWidth={2.5} />
          </Link>
        </div>
        {right.map(item)}
      </div>
    </nav>
  );
}
