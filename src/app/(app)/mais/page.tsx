"use client";

import { Building2, ChevronRight, CreditCard, Landmark, LogOut, Repeat, Smartphone, Tags, Upload, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Avatar } from "@/components/avatar";
import { useData } from "@/components/data-provider";
import { ThemePicker } from "@/components/theme-picker";
import { toast } from "@/components/toast";
import { Button, ErrorBox, Field, PageHeader } from "@/components/ui";
import { updateProfileName, updateProfilePhoto } from "@/lib/api";
import { preparePhoto } from "@/lib/photo";
import { getSupabase } from "@/lib/supabase";

const LINKS = [
  { href: "/contas", label: "Contas", text: "Bancos, carteira e poupança", icon: Landmark },
  { href: "/recorrentes", label: "Recorrentes", text: "Contas fixas, assinaturas e lembretes", icon: Repeat },
  { href: "/categorias", label: "Categorias", text: "Organize receitas, despesas e limites por mês", icon: Tags },
  { href: "/importar", label: "Importar extrato", text: "Arquivos OFX, CSV ou XLS do banco", icon: Upload },
  { href: "/apple-pay", label: "Apple Pay", text: "Registrar compras por aproximação no iPhone", icon: Smartphone },
  { href: "/compartilhar", label: "Compartilhar", text: "Dar acesso às suas finanças a outra pessoa", icon: Users },
  { href: "/empresa", label: "Empresas", text: "Finanças da sua empresa, separadas das pessoais", icon: Building2 },
];

// o Apple Pay e o compartilhamento pessoal não valem para a empresa
const COMPANY_LINKS = [
  { href: "/empresa", label: "Empresa", text: "Dados da empresa e donos", icon: Building2 },
  { href: "/cartoes", label: "Cartões", text: "Faturas e limites dos cartões da empresa", icon: CreditCard },
  ...LINKS.filter((l) => ["/contas", "/recorrentes", "/categorias", "/importar"].includes(l.href)),
];

export default function MaisPage() {
  const { session } = useAuth();
  const { profile, photoReady, reload, ledger } = useData();
  const company = ledger.company !== null;
  const router = useRouter();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!session || !name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      await updateProfileName(session.user.id, name);
      await reload();
      setMsg("Nome atualizado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro.");
    } finally {
      setBusy(false);
    }
  }

  /** Troca a foto pelo arquivo escolhido ou, sem arquivo, remove a atual. */
  async function changePhoto(file: File | null) {
    if (!session) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await updateProfilePhoto(session.user.id, file ? await preparePhoto(file) : null);
      await reload();
      toast(file ? "Foto atualizada" : "Foto removida");
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Não foi possível salvar a foto.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function signOut() {
    await getSupabase().auth.signOut();
    router.replace("/entrar");
  }

  return (
    <>
      <PageHeader title="Mais" back="/inicio" />
      <div className="card divide-y divide-line overflow-hidden">
        {(company ? COMPANY_LINKS : LINKS).map(({ href, label, text, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 p-4 hover:bg-surface-2">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block font-medium">{label}</span>
              <span className="text-xs text-muted">{text}</span>
            </span>
            <ChevronRight className="size-5 text-muted" />
          </Link>
        ))}
      </div>

      <section className="card mt-6 p-5">
        <h2 className="mb-1 font-medium">Aparência</h2>
        {company ? (
          <p className="text-sm text-muted">O perfil da empresa é sempre preto. Para mudar o tema do seu perfil pessoal, volte para ele.</p>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">No automático, o app segue o modo claro ou escuro do aparelho.</p>
            <ThemePicker />
          </>
        )}
      </section>

      <section id="perfil" className="card mt-6 scroll-mt-6 p-5">
        <h2 className="mb-1 font-medium">Seu perfil</h2>
        <p className="mb-4 text-sm text-muted">{session?.user.email}</p>
        <div className="mb-5 flex items-center gap-4">
          <Avatar photo={profile?.avatar} name={profile?.full_name ?? ""} className="size-20 text-3xl" />
          {photoReady ? (
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label="Escolher foto de perfil"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // permite escolher o mesmo arquivo de novo
                  if (file) void changePhoto(file);
                }}
              />
              <Button type="button" variant="secondary" loading={photoBusy} onClick={() => fileInput.current?.click()}>
                {profile?.avatar ? "Trocar foto" : "Adicionar foto"}
              </Button>
              {profile?.avatar ? (
                <Button type="button" variant="ghost" disabled={photoBusy} onClick={() => changePhoto(null)}>
                  Remover
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="min-w-0 flex-1 text-sm text-muted">
              Para usar uma foto, rode no SQL Editor do Supabase o arquivo <span className="break-all">supabase/migrations/20261227000000_foto_perfil.sql</span>.
            </p>
          )}
        </div>
        <ErrorBox>{photoError}</ErrorBox>
        <form onSubmit={saveName} className="mt-3 space-y-3">
          <Field label="Nome">{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          {msg ? <p className="text-sm text-income">{msg}</p> : null}
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" variant="secondary" loading={busy} className="w-full">
            Salvar nome
          </Button>
        </form>
      </section>

      <Button variant="ghost" className="mt-6 w-full" onClick={signOut}>
        <LogOut className="size-5" /> Sair
      </Button>
    </>
  );
}
