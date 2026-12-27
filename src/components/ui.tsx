"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Eye, EyeOff, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { addMonths, monthLabel } from "@/lib/dates";
import { formatAmount, formatMoney, parseMoney } from "@/lib/money";
import { useData } from "./data-provider";

// ---------------------------------------------------------------------------
// Botões
// ---------------------------------------------------------------------------

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "fill",
  secondary: "glass-round text-ink hover:bg-surface-2",
  ghost: "text-ink-2 hover:bg-surface-2",
  danger: "bg-danger-soft text-expense hover:brightness-110",
};

/** Classe dos botões redondos com borda do cabeçalho e da fileira de ações. */
export const ROUND = "glass-round inline-flex shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-ink";

/** Classes do botão, para links que precisam parecer botões. */
export function buttonClass(variant: Variant = "primary", className = ""): string {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold transition disabled:opacity-50 ${variants[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  className = "",
  loading,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={buttonClass(variant, className)}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}

export function IconButton({
  label,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...props}
      className={`inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 ${className}`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Campos
// ---------------------------------------------------------------------------

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-2">
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-sm text-expense">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Campo de valor em reais. Guarda o texto digitado e devolve o número. */
export function MoneyInput({
  id,
  value,
  onChange,
  autoFocus,
  allowNegative,
  placeholder = "0,00",
  large,
}: {
  id?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  autoFocus?: boolean;
  allowNegative?: boolean;
  placeholder?: string;
  large?: boolean;
}) {
  const [text, setText] = useState(value == null ? "" : formatAmount(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    // valor alterado por fora (ex.: ao abrir edição)
    setLastValue(value);
    if (value !== parseMoney(text)) setText(value == null ? "" : formatAmount(value));
  }
  return (
    <div className="relative">
      <span className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted ${large ? "text-xl" : ""}`}>
        R$
      </span>
      <input
        id={id}
        className={`field num ${large ? "min-h-16 pl-14 text-2xl font-semibold" : "pl-11"}`}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          const raw = e.target.value.replace(allowNegative ? /[^\d.,-]/g : /[^\d.,]/g, "");
          setText(raw);
          const parsed = parseMoney(raw);
          setLastValue(parsed);
          onChange(parsed);
        }}
        onBlur={() => {
          const parsed = parseMoney(text);
          if (parsed != null) setText(formatAmount(parsed));
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Estrutura de página
// ---------------------------------------------------------------------------

export function PageHeader({
  title,
  back,
  action,
  subtitle,
  eye,
}: {
  title: string;
  back?: string;
  action?: ReactNode;
  subtitle?: ReactNode;
  /** mostra o olho que oculta os valores do app */
  eye?: boolean;
}) {
  return (
    <header className="mb-5 flex items-center gap-2">
      {back ? (
        <Link href={back} aria-label="Voltar" className={`mr-1 size-11 ${ROUND}`}>
          <ChevronLeft className="size-5" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-title font-medium tracking-tight">{title}</h1>
        {subtitle ? <p className="text-sm text-muted">{subtitle}</p> : null}
      </div>
      {eye ? <EyeButton /> : null}
      {action}
    </header>
  );
}

/** Olho: troca todos os valores em reais do app por "••••". A escolha fica no aparelho. */
export function EyeButton({ className = `size-11 ${ROUND}` }: { className?: string }) {
  const { valuesHidden, toggleValues } = useData();
  const Icon = valuesHidden ? EyeOff : Eye;
  const label = valuesHidden ? "Mostrar valores" : "Ocultar valores";
  return (
    <button type="button" onClick={toggleValues} aria-label={label} title={label} className={className}>
      <Icon className="size-5" />
    </button>
  );
}

/**
 * Bloco que mostra só uma linha-resumo e se abre com um toque (<details> nativo:
 * funciona com teclado e leitor de tela, sem JavaScript).
 */
export function Collapsible({
  title,
  summary,
  href,
  hrefLabel = "Ver tudo",
  children,
}: {
  title: string;
  /** o número ou a frase que importa, visível mesmo fechado */
  summary: ReactNode;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
}) {
  return (
    <details className="card group overflow-hidden">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 marker:hidden [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-medium">{title}</span>
          <span className="block truncate text-sm text-muted">{summary}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-line">
        {children}
        {href ? (
          <Link href={href} className="flex min-h-11 items-center justify-center gap-1 border-t border-line text-sm font-semibold text-brand">
            {hrefLabel} <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>
    </details>
  );
}

/** Barra com setas para voltar e avançar um período (mês, semana ou dia). */
export function PeriodSwitcher({
  label,
  unit,
  onPrev,
  onNext,
}: {
  label: string;
  /** "mês", "semana" ou "dia", para os rótulos das setas */
  unit: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="glass-round flex items-center justify-between rounded-full p-1">
      <IconButton label={unit === "semana" ? "Semana anterior" : unit === "dia" ? "Dia anterior" : "Mês anterior"} onClick={onPrev}>
        <ChevronLeft className="size-5" />
      </IconButton>
      <span className="truncate px-2 text-sm font-semibold">{label}</span>
      <IconButton label={unit === "semana" ? "Próxima semana" : `Próximo ${unit}`} onClick={onNext}>
        <ChevronRight className="size-5" />
      </IconButton>
    </div>
  );
}

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <PeriodSwitcher
      label={monthLabel(month)}
      unit="mês"
      onPrev={() => onChange(addMonths(month, -1))}
      onNext={() => onChange(addMonths(month, 1))}
    />
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  /** cor do valor: verde quando positivo, vermelho quando negativo */
  tone?: "income" | "expense";
}

/**
 * Faixa de três números no topo das telas (ex.: Receitas | Balanço | Despesas).
 * Em três colunas quando cabe; com texto grande ou tela estreita, empilha com o
 * rótulo à esquerda e o valor à direita. O valor nunca é cortado.
 * O limite é em rem (20rem = 320px com letra padrão): quanto maior o texto, maior
 * ele fica em pixels e antes a faixa empilha.
 */
export function StatStrip({ items, label }: { items: Stat[]; label: string }) {
  return (
    <div className="@container">
      <section
        className="card grid grid-cols-3 divide-x divide-line py-3.5 text-center @max-xs:grid-cols-1 @max-xs:divide-x-0 @max-xs:divide-y @max-xs:py-1 @max-xs:text-left"
        aria-label={label}
      >
        {items.map((s) => (
          <div key={s.label} className="min-w-0 px-1.5 @max-xs:flex @max-xs:items-center @max-xs:justify-between @max-xs:gap-3 @max-xs:px-4 @max-xs:py-2.5">
            <p className="flex items-center justify-center gap-1 text-xs text-muted @max-xs:justify-start">
              {s.icon}
              {s.label}
            </p>
            <p
              className={`num mt-0.5 whitespace-nowrap text-stat font-semibold @max-xs:mt-0 ${
                s.tone === "income" ? "text-income" : s.tone === "expense" ? "text-expense" : ""
              }`}
            >
              {s.value}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}

/** Faixa Receitas | Balanço | Despesas, usada no painel e em Lançamentos. */
export function SummaryStrip({ income, expense, balance }: { income: number; expense: number; balance: number }) {
  return (
    <StatStrip
      label="Resumo do período"
      items={[
        { label: "Receitas", icon: <ArrowUpRight className="size-3.5 text-income" />, value: formatMoney(income) },
        {
          label: "Balanço",
          value: formatMoney(balance),
          tone: balance > 0.004 ? "income" : balance < -0.004 ? "expense" : undefined,
        },
        { label: "Despesas", icon: <ArrowDownRight className="size-3.5 text-expense" />, value: formatMoney(expense) },
      ]}
    />
  );
}

/** Ação redonda com rótulo embaixo, como "Filtros" e "Exportar". */
export function RoundAction({
  label,
  icon,
  onClick,
  active,
  primary,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  active?: boolean;
  primary?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <span
        className={`size-14 ${
          primary
            ? "fill inline-flex items-center justify-center rounded-full"
            : `${ROUND} ${active ? "border-brand text-brand" : ""}`
        }`}
      >
        {icon}
      </span>
      <span className="max-w-full truncate text-xs text-ink-2">{label}</span>
    </button>
  );
}

/** Filtro em pílulas: uma opção ativa por vez. */
export function Pills<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  label: string;
}) {
  return (
    // flow-root: o respiro da sombra se anula aqui dentro e não mexe no espaço dado pela tela
    <div className="flow-root">
      <div role="radiogroup" aria-label={label} className="-mx-4 -mt-3 -mb-6 flex gap-2 overflow-x-auto px-4 pt-3 pb-6 [scrollbar-width:none]">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`min-h-11 shrink-0 rounded-full px-5 text-sm font-medium ${value === o.value ? "fill" : "glass-round text-ink-2"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="glass-round mb-3 flex size-14 items-center justify-center rounded-full text-brand">{icon}</div>
      <p className="font-semibold">{title}</p>
      {text ? <p className="mt-1 max-w-xs text-sm text-muted">{text}</p> : null}
      {action ? <div className="mt-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11">{action}</div> : null}
    </div>
  );
}

export function Money({ value, kind, className = "" }: { value: number; kind?: "income" | "expense" | "neutral"; className?: string }) {
  const color = kind === "income" ? "text-income" : kind === "expense" ? "text-expense" : "";
  const sign = kind === "income" ? "+ " : kind === "expense" ? "− " : "";
  return <span className={`num whitespace-nowrap ${color} ${className}`}>{sign}{formatMoney(kind && kind !== "neutral" ? Math.abs(value) : value)}</span>;
}

/** Degradê das barras: do claro ao tom cheio; com cor própria, clareia a própria cor. */
export function barGradient(color?: string, angle = 90): string {
  return color
    ? `linear-gradient(${angle}deg, color-mix(in oklab, ${color} 55%, white), ${color})`
    : `linear-gradient(${angle}deg, var(--bar-from), var(--bar-to))`;
}

export function ProgressBar({ value, color, label, thin }: { value: number; color?: string; label: string; thin?: boolean }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className={`${thin ? "h-1.5" : "h-2"} w-full overflow-hidden rounded-full bg-surface-2`}>
      <div className="bar-fill h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: barGradient(color) }} />
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warning" | "danger" }) {
  const tones = {
    neutral: "bg-surface-2 text-ink-2",
    good: "bg-brand-soft text-brand",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-expense",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function ErrorBox({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-expense">
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Painel inferior (modal)
// ---------------------------------------------------------------------------

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fechar" className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div className="sheet-in safe-bottom relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[32px] border border-line bg-surface p-5 shadow-2xl sm:rounded-[32px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">{title}</h2>
          <IconButton label="Fechar" onClick={onClose} className="-mr-2">
            <X className="size-5" />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

export const SWATCHES = ["#0B6B45", "#2F6FB0", "#7A4FB0", "#C2412D", "#E07A2E", "#B87D00", "#3A8F8F", "#D2486B", "#14201A", "#8C9690"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c.toLowerCase()}
          aria-label={`Cor ${c}`}
          onClick={() => onChange(c)}
          className="size-11 rounded-full ring-offset-2 ring-offset-surface aria-checked:ring-2 aria-checked:ring-ink"
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  accent,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  label: string;
  /** opção ativa em verde (escolha de período) em vez de clara (abas) */
  accent?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="glass-round grid auto-cols-fr grid-flow-col gap-1 rounded-full p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-full px-2 text-sm font-medium transition-colors ${
            value === o.value ? (accent ? "fill" : "bg-raised text-on-raised") : "text-ink-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
