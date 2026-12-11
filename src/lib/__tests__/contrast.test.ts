// Contraste das cores do app (WCAG 2.2): 4,5:1 para texto pequeno e 3:1 para
// as marcas dos gráficos. Lê os valores direto de globals.css, para um ajuste de
// cor que piore a leitura falhar aqui antes de ir ao ar.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector + " {");
  const body = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]));
}

const light = tokens(":root");
const dark = { ...light, ...tokens(':root[data-theme="dark"]') };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SERIES = ["series-1", "series-2", "series-3", "series-4", "series-5", "series-6", "series-7", "series-8", "series-other", "chart-amber", "chart-brick"];

describe.each([
  ["claro", light],
  ["escuro", dark],
])("contraste no tema %s", (_name, t) => {
  it("texto secundário e de aviso passam de 4,5:1 em todos os fundos", () => {
    for (const bg of ["bg", "surface", "surface-2"]) {
      expect(ratio(t["muted"], t[bg]), `muted sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // sobre o verde claro dos ícones só vai o próprio verde da marca
    expect(ratio(t["brand"], t["brand-soft"]), "brand sobre brand-soft").toBeGreaterThanOrEqual(4.5);
    for (const bg of ["surface", "warning-soft"]) {
      expect(ratio(t["warning"], t[bg]), `warning sobre ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const c of ["ink", "ink-2", "brand", "income", "expense"]) {
      expect(ratio(t[c], t["surface"]), `${c} sobre surface`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("cores dos gráficos passam de 3:1 sobre o cartão e o bloco cinza", () => {
    for (const s of SERIES) {
      for (const bg of ["surface", "surface-2"]) {
        expect(ratio(t[s], t[bg]), `${s} sobre ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
