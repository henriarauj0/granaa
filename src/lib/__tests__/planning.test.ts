import { describe, expect, it } from "vitest";
import { budgetLevel, budgetStatuses } from "../budgets";
import { buildRemindersCalendar, foldLine, icsText, monthlyRule } from "../ics";
import { formatMoney } from "../money";
import { dueOccurrences, monthlyFixed, nextOccurrence, recurringImportId, upcomingDues } from "../recurring";
import type { Category, CreditCard, RecurringTransaction, Transaction } from "../types";

const rec = (p: Partial<RecurringTransaction>): RecurringTransaction => ({
  id: "r1",
  kind: "expense",
  description: "Aluguel",
  amount: 1500,
  day_of_month: 10,
  category_id: null,
  account_id: "a1",
  card_id: null,
  start_month: "2026-10-01",
  end_month: null,
  last_generated_month: null,
  active: true,
  notes: null,
  created_at: "",
  ...p,
});

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: "expense",
  description: "x",
  amount: 10,
  date: "2026-12-05",
  category_id: null,
  account_id: "a1",
  card_id: null,
  to_account_id: null,
  invoice_month: null,
  installment_number: null,
  installment_total: null,
  installment_group: null,
  import_id: null,
  notes: null,
  created_at: "",
  ...p,
});

const card: CreditCard = { id: "c1", name: "Nubank", limit_amount: 5000, closing_day: 3, due_day: 10, color: "#14201A", archived: false, created_at: "" };

describe("lançamentos recorrentes", () => {
  it("lança os meses que já chegaram e para no dia ainda futuro", () => {
    expect(dueOccurrences(rec({}), "2026-12-09")).toEqual([
      { month: "2026-10-01", date: "2026-10-10" },
      { month: "2026-11-01", date: "2026-11-10" },
    ]);
    expect(dueOccurrences(rec({}), "2026-12-10").map((o) => o.date)).toContain("2026-12-10");
  });

  it("não refaz meses já lançados (nem os que a pessoa apagou) e respeita o fim", () => {
    expect(dueOccurrences(rec({ last_generated_month: "2026-11-01" }), "2026-12-20")).toEqual([{ month: "2026-12-01", date: "2026-12-10" }]);
    expect(dueOccurrences(rec({ end_month: "2026-10-01" }), "2026-12-20")).toHaveLength(1);
    expect(dueOccurrences(rec({ active: false }), "2026-12-20")).toEqual([]);
  });

  it("dia 31 cai no último dia dos meses curtos", () => {
    expect(dueOccurrences(rec({ day_of_month: 31, start_month: "2027-02-01" }), "2027-04-30").map((o) => o.date)).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("calcula a próxima data e a marca de importação", () => {
    expect(nextOccurrence(rec({ last_generated_month: "2026-11-01" }), "2026-12-02")).toBe("2026-12-10");
    expect(nextOccurrence(rec({ last_generated_month: "2026-12-01" }), "2026-12-11")).toBe("2027-01-10");
    expect(nextOccurrence(rec({ end_month: "2026-12-01", last_generated_month: "2026-12-01" }), "2026-12-11")).toBeNull();
    expect(recurringImportId("abc", "2026-12-01")).toBe("rec:abc:2026-12");
  });

  it("soma o que é fixo por mês", () => {
    const list = [rec({}), rec({ id: "r2", amount: 39.9 }), rec({ id: "r3", kind: "income", amount: 6000 }), rec({ id: "r4", active: false, amount: 99 })];
    expect(monthlyFixed(list, "2026-12-11")).toEqual({ expense: 1539.9, income: 6000 });
  });

  it("lista contas e faturas que vencem nos próximos dias", () => {
    const list = [rec({ last_generated_month: "2026-11-01" }), rec({ id: "r2", description: "Academia", day_of_month: 25, last_generated_month: "2026-11-01" })];
    // compra de 2/12 cai na fatura que fecha em 3/12 e vence em 10/12
    const items = upcomingDues(list, [card], [tx({ card_id: "c1", account_id: null, date: "2026-12-02", amount: 300, invoice_month: "2026-12-01" })], "2026-12-05", 10);
    expect(items.map((i) => [i.date, i.label, i.amount])).toEqual([
      ["2026-12-10", "Aluguel", 1500],
      ["2026-12-10", "Fatura Nubank", 300],
    ]);
  });
});

describe("limite por categoria", () => {
  const cats: Category[] = [
    { id: "m", name: "Mercado", kind: "expense", color: "#2F6FB0" },
    { id: "l", name: "Lazer", kind: "expense", color: "#E07A2E" },
  ];
  it("calcula o gasto do mês e a faixa", () => {
    const list = [
      tx({ category_id: "m", amount: 450 }),
      tx({ category_id: "m", amount: 50, kind: "income", card_id: "c1", account_id: null, invoice_month: "2027-01-01" }), // estorno abate
      tx({ category_id: "l", amount: 210 }),
      tx({ category_id: "l", amount: 999, date: "2026-11-30" }), // outro mês
    ];
    const s = budgetStatuses([{ category_id: "m", amount: 500 }, { category_id: "l", amount: 200 }], cats, list, "2026-12-01");
    expect(s.map((b) => [b.category.name, b.spent, b.level])).toEqual([
      ["Lazer", 210, "estourado"],
      ["Mercado", 400, "alerta"],
    ]);
    expect(budgetLevel(0.79)).toBe("ok");
  });
});

describe("calendário de lembretes", () => {
  it("monta regras mensais que funcionam em meses curtos", () => {
    expect(monthlyRule(10)).toBe("FREQ=MONTHLY;BYMONTHDAY=10");
    expect(monthlyRule(31, "2027-06-30")).toBe("FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1;UNTIL=20270630");
  });

  it("escapa texto e quebra linhas longas", () => {
    expect(icsText("Água, luz; gás\\x")).toBe("Água\\, luz\\; gás\\\\x");
    const folded = foldLine("SUMMARY:" + "á".repeat(60));
    expect(folded.split("\r\n ").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "á".repeat(60));
  });

  it("gera um evento por fatura e por conta fixa, com aviso na véspera", () => {
    const ics = buildRemindersCalendar([rec({ last_generated_month: "2026-12-01" }), rec({ id: "r9", kind: "income" })], [card], "2026-12-11", "20261211T120000Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2); // receita não vira lembrete
    expect(ics).toContain("UID:fatura-c1@granaa\r\nDTSTAMP:20261211T120000Z\r\nDTSTART;VALUE=DATE:20270110");
    expect(ics).toContain(`SUMMARY:Vence: Aluguel (${icsText(formatMoney(1500))})`);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270110\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=10");
    expect(ics).toContain("TRIGGER:-PT15H");
  });
});

describe("lançamentos gerados pela recorrência", () => {
  it("usa a fatura certa no cartão e marca o mês para não duplicar", async () => {
    const { buildRecurringRows } = await import("../api");
    const rows = buildRecurringRows(rec({ id: "net", description: "Netflix", amount: 55.9, day_of_month: 5, account_id: null, card_id: "c1" }), card, "2026-11-20");
    expect(rows.map((r) => [r.date, r.invoice_month, r.import_id, r.card_id, r.account_id])).toEqual([
      ["2026-10-05", "2026-11-01", "rec:net:2026-10", "c1", null], // depois do fechamento (dia 3): fatura de novembro
      ["2026-11-05", "2026-12-01", "rec:net:2026-11", "c1", null],
    ]);
    expect(rows[0].amount).toBe(55.9);
  });
});

describe("origem do lançamento", () => {
  it("reconhece recorrência, atalho do Apple Pay e importação; o resto é manual", async () => {
    const { transactionOrigin } = await import("../finance");
    expect(transactionOrigin({ import_id: "rec:abc:2026-12", notes: null })).toBe("recorrente");
    expect(transactionOrigin({ import_id: "acc1:fit:123", notes: null })).toBe("importado");
    expect(transactionOrigin({ import_id: null, notes: "Registrado pelo atalho do Apple Pay" })).toBe("atalho");
    expect(transactionOrigin({ import_id: null, notes: "Almoço com a equipe" })).toBeNull();
    expect(transactionOrigin({ import_id: null, notes: null })).toBeNull();
  });
});

describe("categoria sugerida pela descrição", () => {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const valid = new Set(["merc", "rest", "sal"]);
  const list = [
    tx({ description: "Padaria Pão Quente", category_id: "rest", date: "2026-11-02" }),
    tx({ description: "padaria pao quente", category_id: "merc", date: "2026-12-01" }), // mais recente vence
    tx({ description: "Uber", category_id: "gone", date: "2026-12-02" }), // categoria que não existe mais
    tx({ description: "Salário", kind: "income", category_id: "sal", date: "2026-12-01" }),
    tx({ description: "Café", category_id: null, date: "2026-12-03" }),
  ];
  it("usa a do lançamento mais recente com a mesma descrição e o mesmo tipo", async () => {
    const { suggestCategoryId } = await import("../finance");
    expect(suggestCategoryId(list, "PADARIA pão quente ", "expense", norm, valid)).toBe("merc");
    expect(suggestCategoryId(list, "Salario", "income", norm, valid)).toBe("sal");
    expect(suggestCategoryId(list, "Salario", "expense", norm, valid)).toBeNull(); // tipo diferente
    expect(suggestCategoryId(list, "Uber", "expense", norm, valid)).toBeNull(); // categoria apagada
    expect(suggestCategoryId(list, "Café", "expense", norm, valid)).toBeNull(); // sem categoria
    expect(suggestCategoryId(list, "P", "expense", norm, valid)).toBeNull(); // curto demais
  });
});
