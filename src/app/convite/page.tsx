"use client";

import { Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Logo } from "@/components/logo";
import { Button, buttonClass, ErrorBox, Spinner } from "@/components/ui";
import { acceptInvite, viewInvite } from "@/lib/api";
import { inviteCodeFromHash, readPendingInvite, setPendingInvite } from "@/lib/invite";

// Página aberta pelo link de convite (/convite#c=...). Fica fora da área logada
// para funcionar também para quem ainda não entrou: o código fica guardado neste
// aparelho e o app volta para cá depois do login.

type View = { state: "carregando" } | { state: "sem-codigo" } | { state: "entrar" } | { state: "pronto"; dono: string; empresa: boolean } | { state: "erro"; msg: string };

export default function ConvitePage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [view, setView] = useState<View>({ state: "carregando" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromHash = inviteCodeFromHash(window.location.hash);
    if (fromHash) {
      setPendingInvite(fromHash);
      // tira o código da barra de endereço
      window.history.replaceState(window.history.state, "", "/convite");
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do link ao abrir
    setCode(fromHash ?? readPendingInvite());
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!code) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reflete o código lido acima
      setView({ state: "sem-codigo" });
      return;
    }
    if (!session) {
      setView({ state: "entrar" });
      return;
    }
    viewInvite(code)
      .then((v) => {
        if (v.proprio) {
          setPendingInvite(null);
          setView({ state: "erro", msg: "Este convite é seu. Mande o link para a pessoa que vai ter acesso." });
        } else setView({ state: "pronto", dono: v.dono, empresa: v.empresa === true });
      })
      .catch((e) => {
        setPendingInvite(null);
        setView({ state: "erro", msg: e instanceof Error ? e.message : "Convite inválido." });
      });
  }, [code, session, loading]);

  async function accept() {
    if (!code || !session) return;
    setBusy(true);
    setError(null);
    try {
      const owner = await acceptInvite(code);
      setPendingInvite(null);
      try {
        localStorage.setItem(`granaa-financas:${session.user.id}`, owner);
      } catch {
        // sem armazenamento local: as finanças podem ser abertas em Mais → Compartilhar
      }
      router.replace("/inicio");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível aceitar.");
      setBusy(false);
    }
  }

  function decline() {
    setPendingInvite(null);
    router.replace(session ? "/inicio" : "/entrar");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-10">
      <div className="mb-10">
        <Logo />
      </div>
      <h1 className="text-3xl leading-tight font-medium tracking-tight">Convite</h1>
      <div className="mt-8">
        {view.state === "carregando" ? (
          <Spinner />
        ) : view.state === "sem-codigo" ? (
          <p className="text-ink-2">Este link de convite está incompleto. Peça um novo para quem convidou você.</p>
        ) : view.state === "entrar" ? (
          <div className="space-y-4">
            <p className="text-ink-2">Alguém convidou você para acompanhar finanças no Granaa. Entre ou crie sua conta para ver o convite.</p>
            <Link href="/entrar" className={buttonClass("primary", "w-full")}>
              Entrar
            </Link>
            <Link href="/cadastro" className={buttonClass("secondary", "w-full")}>
              Criar conta
            </Link>
          </div>
        ) : view.state === "erro" ? (
          <div className="space-y-4">
            <ErrorBox>{view.msg}</ErrorBox>
            <Link href="/inicio" className="font-semibold text-brand">
              Ir para o início
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="card flex items-start gap-3 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Users className="size-5" />
              </span>
              <div className="space-y-2 text-sm text-ink-2">
                <p className="text-base font-semibold text-ink">
                  {view.empresa ? `Convite para ser um dos donos de ${view.dono} no Granaa.` : `${view.dono} quer compartilhar as finanças com você.`}
                </p>
                {view.empresa ? (
                  <p>
                    Ao aceitar, você vê e altera tudo da empresa, e os outros donos veem o e-mail da sua conta. Suas finanças pessoais
                    continuam separadas e só suas. Você troca entre os perfis pelo nome, no topo do Início, e pode sair quando quiser.
                  </p>
                ) : (
                <p>
                  Ao aceitar, você vê e edita as contas, cartões e lançamentos de {view.dono}, e {view.dono} vê o e-mail da sua
                  conta. Suas próprias finanças continuam separadas. Você troca entre as duas no início e pode sair quando quiser.
                </p>
                )}
              </div>
            </div>
            <ErrorBox>{error}</ErrorBox>
            <Button className="w-full" loading={busy} onClick={accept}>
              Aceitar
            </Button>
            <Button variant="ghost" className="w-full" disabled={busy} onClick={decline}>
              Recusar
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
