"use client";

import { ChartNoAxesColumn, CreditCard, Home, IdCard, ListOrdered, Plus, Receipt, Target, Truck, Users } from "lucide-react";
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

const COMPANY_NAV = [
  { href: "/inicio", label: "Início", icon: Home },
  { href: "/lancamentos", label: "Lançamentos", icon: ListOrdered },
  { href: "/a-pagar", label: "A pagar", icon: Receipt },
  { href: "/fornecedores", label: "Fornecedores", icon: Truck },
  { href: "/equipe", label: "Equipe", icon: IdCard },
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
      <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-36 pt-6 sm:px-6">
        <DataGate opening={opening}>{children}</DataGate>
      </div>
      <BottomNav />
      <Toaster />
    </DataProvider>
  );
}

/** Esboço da tela enquanto os dados chegam: mostra onde cada bloco vai aparecer. */
function PageSkeleton() {
  const block = "animate-pulse rounded-3xl bg-surface-2";
  return (
    <div role="status" aria-busy="true" className="space-y-5">
      <span className="sr-only">Carregando seus dados…</span>
      <div className="flex items-center justify-between" aria-hidden>
        <div className="space-y-2">
          <div className="h-3.5 w-20 animate-pulse rounded-full bg-surface-2" />
          <div className="h-8 w-48 animate-pulse rounded-xl bg-surface-2" />
        </div>
        <div className="size-12 animate-pulse rounded-full bg-surface-2" />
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
  const items = useData().ledger.company ? COMPANY_NAV : NAV;
  // nestas telas o botão de continuar ou salvar ocupa o pé, e a barra o cobriria
  if (pathname === "/metas/nova" || pathname === "/lancamentos/novo") return null;
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const left = items.slice(0, 2);
  const right = items.slice(2);
  // cada item parte da largura do próprio rótulo e divide o que sobrar;
  // o teto em vw evita rótulos cortados com texto muito grande
  const item = ({ href, label, icon: Icon }: (typeof NAV)[number]) => (
    <Link
      key={href}
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className="flex min-w-11 flex-auto flex-col items-center gap-0.5 py-2 text-[min(0.6875rem,3vw)] font-medium text-ink-2 aria-[current=page]:text-brand"
    >
      <Icon className="size-5.5" strokeWidth={isActive(href) ? 2.3 : 1.6} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
  return (
    // barra de vidro flutuante; o espaço em volta deixa passar o toque para a tela
    <nav aria-label="Navegação principal" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[max(env(safe-area-inset-bottom),0.625rem)]">
      <div className="glass pointer-events-auto mx-auto flex max-w-xl items-center rounded-full px-2.5 py-1">
        {left.map(item)}
        <div className="flex w-15 flex-none justify-center">
          <Link
            href="/lancamentos/novo"
            aria-label="Novo lançamento"
            className="fill flex size-13 items-center justify-center rounded-full"
          >
            <Plus className="size-6" strokeWidth={2.2} />
          </Link>
        </div>
        {right.map(item)}
      </div>
    </nav>
  );
}
