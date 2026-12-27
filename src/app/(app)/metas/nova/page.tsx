"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { useData } from "@/components/data-provider";
import { GoalArt, type GoalArtKind } from "@/components/goal-art";
import { EntityIcon, IconPicker, suggestIcon } from "@/components/icons";
import { toast } from "@/components/toast";
import { Button, ColorPicker, ErrorBox, Field, MoneyInput, ProgressBar, ROUND } from "@/components/ui";
import { saveGoal } from "@/lib/api";
import { addMonths, fullDate, isValidISODate, today } from "@/lib/dates";
import { monthlyNeeded } from "@/lib/finance";
import { formatMoney } from "@/lib/money";

const TEMPLATES: Array<{ kind: GoalArtKind; title: string; text: string; name: string; color: string }> = [
  { kind: "reserva", title: "Reserva de emergência", text: "Dinheiro guardado para imprevistos", name: "Reserva de emergência", color: "#0B6B45" },
  { kind: "casa", title: "Casa própria", text: "Entrada, compra ou reforma do imóvel", name: "Casa própria", color: "#2F6FB0" },
  { kind: "liberdade", title: "Liberdade financeira", text: "Patrimônio para viver de renda", name: "Liberdade financeira", color: "#B87D00" },
  { kind: "viagem", title: "Viagem", text: "Passagens, hospedagem e passeios", name: "Viagem", color: "#3A8F8F" },
  { kind: "carro", title: "Carro", text: "Compra à vista ou entrada", name: "Carro", color: "#7A4FB0" },
  { kind: "estudos", title: "Estudos", text: "Curso, faculdade ou pós-graduação", name: "Estudos", color: "#C2412D" },
  { kind: "outra", title: "Outra meta", text: "Comece do zero, com o nome que quiser", name: "", color: "#0B6B45" },
];
const STEPS = 5;

/** Criação de meta em cinco passos: sugestão, nome, valor, quanto já existe e prazo. */
export default function NovaMetaPage() {
  const router = useRouter();
  const { reload } = useData();
  const [step, setStep] = useState(1);
  const [index, setIndex] = useState(0);
  const [name, setName] = useState("");
  const [color, setColor] = useState(TEMPLATES[0].color);
  const [icon, setIcon] = useState<string | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const rail = useRef<HTMLDivElement>(null);

  const template = TEMPLATES[index];
  const already = Math.max(0, saved ?? 0);
  const perMonth = target && isValidISODate(deadline) ? monthlyNeeded(already, target, deadline) : null;

  function back() {
    setError(null);
    if (step > 1) setStep(step - 1);
    else router.push("/metas");
  }

  async function next(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (step === 1) {
      setName(template.name);
      setColor(template.color);
      setIcon(null);
    }
    if (step === 2 && !name.trim()) return setError("Dê um nome para a meta.");
    if (step === 3 && (!target || target <= 0)) return setError("Informe o valor-alvo.");
    if (step < STEPS) return setStep(step + 1);

    if (deadline && (!isValidISODate(deadline) || deadline < today())) return setError("Escolha um prazo a partir de hoje ou deixe em branco.");
    setBusy(true);
    try {
      await saveGoal({ name: name.trim(), target_amount: target ?? 0, saved_amount: already, deadline: deadline || null, color, ...(icon ? { icon } : {}) });
      await reload();
      toast("Meta criada");
      router.replace("/metas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
      setBusy(false);
    }
  }

  /** Leva o carrossel até um cartão; o índice é atualizado pela própria rolagem. */
  function goTo(i: number) {
    const el = rail.current?.children[i] as HTMLElement | undefined;
    if (el && rail.current) rail.current.scrollTo({ left: el.offsetLeft - (rail.current.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }

  function onScroll() {
    const r = rail.current;
    if (!r) return;
    const center = r.scrollLeft + r.clientWidth / 2;
    let best = 0;
    let distance = Infinity;
    [...r.children].forEach((c, i) => {
      const el = c as HTMLElement;
      const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - center);
      if (d < distance) [best, distance] = [i, d];
    });
    if (best !== index) setIndex(best);
  }

  return (
    <form onSubmit={next} onInput={() => setError(null)} className="-mb-30 flex min-h-[calc(100dvh-3rem)] flex-col pb-[max(env(safe-area-inset-bottom),0.75rem)]" noValidate>
      <header className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label={step > 1 ? "Passo anterior" : "Voltar para Metas"} className={`size-11 ${ROUND}`}>
          <ChevronLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <ProgressBar value={step / STEPS} label="Andamento da criação da meta" thin />
        </div>
        <span className="shrink-0 text-sm text-ink-2">
          Passo {step} de {STEPS}
        </span>
      </header>

      <div className="flex flex-1 flex-col pt-6">
        {step === 1 ? (
          <>
            <Title text="Comece com uma sugestão pronta ou personalize do zero.">Qual é a sua meta?</Title>
            <div
              ref={rail}
              onScroll={onScroll}
              role="radiogroup"
              aria-label="Sugestões de meta"
              className="relative -mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[max(1rem,calc(50%-8rem))] pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-[calc(50%-7.5rem)]"
            >
              {TEMPLATES.map((t, i) => (
                <button
                  key={t.kind}
                  type="button"
                  role="radio"
                  aria-checked={i === index}
                  onClick={() => goTo(i)}
                  className={`hero scope-dark !shadow-none flex w-full max-w-72 shrink-0 snap-center flex-col items-center rounded-[28px] border border-line px-4 pt-6 pb-8 text-center transition-opacity duration-300 ${i === index ? "" : "opacity-50"}`}
                >
                  <GoalArt kind={t.kind} />
                  <span className="mt-4 text-xl font-medium">{t.title}</span>
                  <span className="mt-1 text-sm text-ink-2">{t.text}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-center" aria-hidden>
              {TEMPLATES.map((t, i) => (
                <span key={t.kind} className={`mx-1 size-2 rounded-full transition-colors ${i === index ? "bg-ink" : "bg-ink/20"}`} />
              ))}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <Title text="É o nome que aparece na lista de metas.">Como ela se chama?</Title>
            <div className="flex justify-center">
              <span className="glass-round rounded-full p-4">
                <EntityIcon icon={icon} name={name || "Meta"} color={color} />
              </span>
            </div>
            <Field label="Nome da meta">
              {(id) => <input id={id} className="field" maxLength={60} placeholder="Ex.: Reforma da cozinha" value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label="Cor">{() => <ColorPicker value={color} onChange={setColor} />}</Field>
            <details className="card group px-4">
              <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium">Trocar o ícone</summary>
              <div className="pb-4">
                <IconPicker value={icon} onChange={setIcon} color={color} suggested={suggestIcon(name) ?? "meta"} />
              </div>
            </details>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-6">
            <Title text="O total que você quer acumular. Dá para mudar depois.">Quanto você precisa?</Title>
            <Field label="Valor-alvo">{(id) => <MoneyInput id={id} value={target} onChange={setTarget} autoFocus large />}</Field>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-6">
            <Title text="Some o que já existe para esta meta, em qualquer conta ou investimento. Se ainda não começou, deixe em branco.">Quanto você já tem?</Title>
            <Field label="Valor já acumulado">{(id) => <MoneyInput id={id} value={saved} onChange={setSaved} autoFocus large />}</Field>
            {target ? <ProgressBar value={already / target} color={color} label="Quanto da meta já existe" /> : null}
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-6">
            <Title text="Com prazo, o Granaa calcula quanto acumular por mês. Pode deixar em branco.">Até quando?</Title>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                { label: "6 meses", months: 6 },
                { label: "1 ano", months: 12 },
                { label: "2 anos", months: 24 },
                { label: "5 anos", months: 60 },
              ].map((o) => {
                const date = addMonths(today(), o.months);
                return (
                  <button
                    key={o.months}
                    type="button"
                    aria-pressed={deadline === date}
                    onClick={() => setDeadline(deadline === date ? "" : date)}
                    className={`min-h-11 rounded-full px-4 text-sm font-medium ${deadline === date ? "fill" : "glass-round text-ink-2"}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <Field label="Prazo (opcional)">
              {(id) => <input id={id} type="date" className="field" min={today()} value={deadline} onChange={(e) => setDeadline(e.target.value)} />}
            </Field>
            <div className="card p-4">
              <div className="flex items-center gap-3">
                <EntityIcon icon={icon} name={name} color={color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{name}</p>
                  <p className="text-xs text-muted">{deadline && isValidISODate(deadline) ? `Até ${fullDate(deadline)}` : "Sem prazo"}</p>
                </div>
                <p className="num font-medium">{formatMoney(target ?? 0)}</p>
              </div>
              <p className="mt-3 border-t border-line pt-3 text-sm text-ink-2">
                {perMonth === null
                  ? `Faltam ${formatMoney(Math.max(0, (target ?? 0) - already))}.`
                  : perMonth > 0
                    ? `Acumule ${formatMoney(perMonth)} por mês para chegar no prazo.`
                    : "Você já tem o valor desta meta."}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-3 pt-6">
        <ErrorBox>{error}</ErrorBox>
        <Button type="submit" loading={busy} className="min-h-14 w-full">
          {step === 1 ? `Escolher ${template.title.toLowerCase()}` : step === STEPS ? "Criar meta" : "Continuar"}
        </Button>
      </div>
    </form>
  );
}

function Title({ children, text }: { children: ReactNode; text: string }) {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-medium tracking-tight">{children}</h1>
      <p className="mx-auto mt-2 max-w-xs text-sm text-balance text-ink-2">{text}</p>
    </div>
  );
}
