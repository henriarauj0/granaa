import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BRAND_GROUPS, brandByIcon, brandFor, brandIcon } from "../brands";
import { centerSquare } from "../photo";

const DIR = fileURLToPath(new URL("../../../public/marcas", import.meta.url));
const all = BRAND_GROUPS.flatMap((g) => g.brands);
const key = (name: string) => brandFor(name)?.key ?? null;

describe("marcas", () => {
  it("toda marca tem um arquivo, e nenhum arquivo sobra", () => {
    expect(new Set(all.map((b) => b.key)).size).toBe(all.length);
    for (const b of all) expect(existsSync(`${DIR}/${b.key}.svg`), b.key).toBe(true);
    expect(readdirSync(DIR).sort()).toEqual(all.map((b) => `${b.key}.svg`).sort());
  });

  it("os arquivos não têm código nem endereço externo", () => {
    for (const f of readdirSync(DIR)) {
      const svg = readFileSync(`${DIR}/${f}`, "utf8");
      expect(svg, f).not.toMatch(/<script|<foreignObject|<image|\son[a-z]+\s*=|href="(?!#)|url\((?!#)/i);
    }
  });

  it("toda marca é reconhecida pelo próprio nome", () => {
    // nestas, o nome sozinho é ambíguo e pede uma palavra a mais
    const contexto: Record<string, string> = { porto: "Porto Bank", marisa: "Lojas Marisa", caju: "Cartão Caju", flash: "Flash Benefícios", ticket: "Ticket Restaurante", cea: "C&A Modas" };
    for (const b of all) expect(key(contexto[b.key] ?? b.label), b.label).toBe(b.key);
  });

  it("reconhece a marca como ela vem na fatura e nos nomes de cartão", () => {
    const casos: Array<[string, string]> = [
      ["NETFLIX.COM", "netflix"],
      ["Amazon Prime Video", "amazonprime"],
      ["AMZN Mktp BR", "amazon"],
      ["AMAZON BR SAO PAULO", "amazon"],
      ["IFD*Restaurante Mata Nativa", "ifood"],
      ["UBER *TRIP HELP", "uber"],
      ["99 App Corrida", "99pay"],
      ["Disney+", "disneyplus"],
      ["MERCADOLIVRE*3PRODUTOS", "mercadolivre"],
      ["Fatura Itaú Black", "itau"],
      ["Inter Platinum Prime", "inter"],
      ["C6 Carbon", "c6bank"],
      ["Caixa", "caixa"],
      ["Cartão Caixa", "caixa"],
      ["Cartão BB", "bancodobrasil"],
      ["Nubank conta", "nubank"],
      ["Nubank Ultravioleta", "nubankultravioleta"],
    ];
    for (const [nome, esperado] of casos) expect(key(nome), nome).toBe(esperado);
  });

  it("palavras comuns não viram marca", () => {
    for (const nome of [
      "Caixa eletrônico",
      "Caixa de som",
      "Transferência interna",
      "Curso internacional",
      "Suco de caju",
      "Ticket estacionamento",
      "Viagem a Porto Alegre",
      "Tinta azul",
      "Maria Marisa Souza",
      "Rico Barbearia",
      "Festa neon",
      "Ao vivo no parque",
      "Visita ao médico",
      "Supermercado São Luiz",
      "Aluguel",
      "Apple Pay",
      "Pan-americano",
      "Aula de zoom fotográfico",
      "Energia Amazonas",
      "Restaurante Amazônia",
      "Hotel em Uberlândia",
      "Posto Uberaba",
    ])
      expect(key(nome), nome).toBeNull();
  });

  it("o logotipo escolhido é gravado com um prefixo e cabe na coluna de 40 caracteres", () => {
    for (const b of all) {
      expect(brandIcon(b).length).toBeLessThanOrEqual(40);
      expect(brandByIcon(brandIcon(b))).toBe(b);
    }
    expect(brandByIcon("mercado")).toBeNull();
    expect(brandByIcon("marca:inexistente")).toBeNull();
    expect(brandByIcon(null)).toBeNull();
  });
});

describe("foto de perfil", () => {
  it("corta o quadrado do meio da imagem", () => {
    expect(centerSquare(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 });
    expect(centerSquare(300, 900)).toEqual({ x: 0, y: 300, side: 300 });
  });
});
