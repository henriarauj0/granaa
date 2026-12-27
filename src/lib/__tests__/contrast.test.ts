// Contraste das cores do app (WCAG 2.2): 4,5:1 para texto pequeno e 3:1 para
// as marcas dos gráficos. Lê os valores direto de globals.css, para um ajuste de
// cor que piore a leitura falhar aqui antes de ir ao ar.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../../app/globals.css", import.meta.url)), "utf8");

type Color = { rgb: number[]; alpha: number };

/** Cores em #rrggbb ou rgb(r g b / a) do bloco que começa em `selector`. */
function tokens(selector: string): Record<string, Color> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`bloco não encontrado: ${selector}`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const out: Record<string, Color> = {};
  for (const [, name, hex] of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    out[name] = { rgb: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), alpha: 1 };
  }
  for (const [, name, r, g, b, a] of body.matchAll(/--([a-z0-9-]+):\s*rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)\s*;/g)) {
    out[name] = { rgb: [r, g, b].map(Number), alpha: Number(a) };
  }
  return out;
}

const light = tokens(":root {");
const dark = { ...light, ...tokens(':root[data-theme="dark"],\n.scope-dark {') };
const company = { ...dark, ...tokens(':root[data-space="company"],\n:root[data-space="company"] .scope-dark {') };

/** Soma as camadas translúcidas, da de baixo para a de cima. */
const stack = (...layers: Color[]) =>
  layers.reduce<number[]>((under, l) => under.map((c, i) => l.rgb[i] * l.alpha + c * (1 - l.alpha)), [0, 0, 0]);

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SERIES = ["series-1", "series-2", "series-3", "series-4", "series-5", "series-6", "series-7", "series-8", "series-other", "chart-amber", "chart-brick"];

describe.each([
  ["claro", light],
  ["escuro", dark],
  ["da empresa", company],
])("contraste no tema %s", (_name, t) => {
  // o vidro deixa ver o fundo, que varia entre --bg e --bg-peak: confere os dois extremos,
  // com e sem o bloco cinza por cima, e a superfície opaca das folhas
  const backgrounds: Record<string, number[]> = { surface: stack(t.surface), "surface + bloco": stack(t.surface, t["surface-2"]) };
  for (const bg of ["bg", "bg-peak"]) {
    backgrounds[bg] = stack(t[bg]);
    backgrounds[`${bg} + bloco`] = stack(t[bg], t["surface-2"]);
    for (const glass of ["glass", "glass-hi"]) {
      backgrounds[`${bg} + ${glass}`] = stack(t[bg], t[glass]);
      backgrounds[`${bg} + ${glass} + bloco`] = stack(t[bg], t[glass], t["surface-2"]);
    }
  }

  it("todos os textos passam de 4,5:1 em qualquer camada de vidro", () => {
    for (const c of ["ink", "ink-2", "muted", "brand", "income", "expense", "warning"]) {
      for (const [name, bg] of Object.entries(backgrounds)) {
        expect(ratio(stack(t[c]), bg), `${c} sobre ${name}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("selos coloridos e botões cheios passam de 4,5:1", () => {
    for (const [text, soft] of [["brand", "brand-soft"], ["warning", "warning-soft"], ["expense", "danger-soft"]]) {
      for (const under of [[t.surface], [t.bg, t.glass], [t["bg-peak"], t.glass], [t["bg-peak"], t["glass-hi"]]]) {
        expect(ratio(stack(t[text]), stack(...under, t[soft])), `${text} sobre ${soft}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const fill of ["fill", "fill-hi"]) expect(ratio(stack(t["on-fill"]), stack(t[fill])), fill).toBeGreaterThanOrEqual(4.5);
    expect(ratio(stack(t["on-raised"]), stack(t.raised)), "raised").toBeGreaterThanOrEqual(4.5);
  });

  it("cores dos gráficos passam de 3:1 em qualquer camada de vidro", () => {
    for (const s of SERIES) {
      for (const [name, bg] of Object.entries(backgrounds)) {
        expect(ratio(stack(t[s]), bg), `${s} sobre ${name}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

it.each([
  ["verde", "\n  .hero {", dark],
  ["da empresa", '[data-space="company"] .hero {', company],
])("texto do topo %s do Início passa de 4,5:1 em toda a extensão do degradê", (_name, selector, t) => {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThan(0);
  const stops = [...css.slice(start, css.indexOf("}", start)).matchAll(/#[0-9a-f]{6}/gi)].map(([hex]) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  expect(stops.length).toBeGreaterThan(2);
  for (const bg of stops) {
    for (const c of ["ink", "ink-2"]) expect(ratio(stack(t[c]), bg), c).toBeGreaterThanOrEqual(4.5);
  }
});
