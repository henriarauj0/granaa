"use client";

import type { ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { barGradient } from "./ui";

export interface Bar {
  key: string;
  label: string;
  title: string;
  value: number;
}

/**
 * Barras em pílula. Período sem gasto aparece como um círculo vazio, para não
 * sumir do eixo. Com uma barra escolhida, as outras ficam apagadas.
 */
export function PillBars({
  bars,
  selected,
  onSelect,
  height = 168,
  label,
}: {
  bars: Bar[];
  selected: string | null;
  onSelect: (key: string) => void;
  height?: number;
  label: string;
}) {
  const max = Math.max(...bars.map((b) => b.value), 0.01);
  return (
    <div role="group" aria-label={label} className="flex items-end">
      {bars.map((b, i) => {
        const on = selected === b.key;
        const dim = selected !== null && !on;
        return (
          <button
            key={b.key}
            type="button"
            aria-pressed={on}
            aria-label={`${b.title}: ${formatMoney(b.value)}`}
            onClick={() => onSelect(b.key)}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl pb-1"
          >
            <span className="flex w-full items-end justify-center px-[14%]" style={{ height }}>
              {b.value > 0 ? (
                <span
                  className="pill-grow w-full max-w-9 rounded-full transition-[background] duration-300"
                  style={{
                    height: `max(${(b.value / max) * 100}%, 0.875rem)`,
                    background: dim ? "color-mix(in oklab, var(--bar-to) 34%, transparent)" : barGradient(undefined, 0),
                    animationDelay: `${i * 25}ms`,
                  }}
                />
              ) : (
                <span className="aspect-square w-full max-w-9 rounded-full border border-line bg-surface-2" />
              )}
            </span>
            <span className={`text-micro ${on ? "font-semibold text-brand" : "text-ink-2"}`}>{b.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Linha com área, sem eixos: só a forma da série. O número vai ao lado, em texto. */
export function AreaSpark({ values, id }: { values: number[]; id: string }) {
  const max = Math.max(...values, 0.01);
  const step = values.length > 1 ? 100 / (values.length - 1) : 100;
  const points = values.map((v, i) => `${(i * step).toFixed(2)} ${(38 - (Math.max(0, v) / max) * 34).toFixed(2)}`);
  const line = `M ${points.join(" L ")}`;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-16 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--bar-to)", stopOpacity: 0.75 }} />
          <stop offset="1" style={{ stopColor: "var(--bar-to)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <path d={`${line} L 100 40 L 0 40 Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" style={{ stroke: "var(--brand)" }} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Barrinhas de saldo: para cima e verdes quando sobrou, para baixo e vermelhas quando faltou. */
export function BalanceBars({ values }: { values: Array<{ key: string; value: number }> }) {
  const max = Math.max(...values.map((v) => Math.abs(v.value)), 0.01);
  const anyNegative = values.some((v) => v.value < -0.004);
  return (
    <div className="flex h-16 gap-1.5" aria-hidden>
      {values.map((v) => {
        const h = `max(${(Math.abs(v.value) / max) * 100}%, 0.375rem)`;
        return (
          <span key={v.key} className="flex max-w-6 flex-1 flex-col">
            <span className="flex min-h-0 flex-1 items-end">
              {v.value > 0.004 ? <span className="pill-grow w-full rounded-lg" style={{ height: h, background: barGradient(undefined, 0) }} /> : null}
              {Math.abs(v.value) <= 0.004 ? <span className="h-1.5 w-full rounded-full bg-surface-2" /> : null}
            </span>
            {anyNegative ? (
              <span className="flex min-h-0 flex-1 items-start pt-0.5">
                {v.value < -0.004 ? <span className="w-full rounded-lg" style={{ height: h, background: "var(--expense)" }} /> : null}
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

/** Medidor em meia-volta. O texto do meio diz o número; a cor muda quando passa do alerta. */
export function Gauge({ ratio, label, children, tone }: { ratio: number; label: string; children: ReactNode; tone?: "warning" | "expense" }) {
  const pct = Math.min(1, Math.max(0, ratio));
  const arc = "M 9 52 A 41 41 0 0 1 91 52";
  const length = Math.PI * 41;
  return (
    <div className="relative mx-auto w-full max-w-40" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
      <svg viewBox="0 0 100 60" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="medidor" x1="0" x2="1">
            <stop offset="0" style={{ stopColor: "var(--bar-from)" }} />
            <stop offset="1" style={{ stopColor: "var(--bar-to)" }} />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" style={{ stroke: "var(--surface-2)" }} strokeWidth="12" strokeLinecap="round" />
        {pct > 0 ? (
          <path
            d={arc}
            fill="none"
            stroke={tone ? `var(--${tone})` : "url(#medidor)"}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${length * pct} ${length}`}
          />
        ) : null}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center leading-tight">{children}</div>
    </div>
  );
}
