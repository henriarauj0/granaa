import { afterEach, describe, expect, it } from "vitest";
import { buildRemindersCalendar } from "../ics";
import { installmentOverview, invoiceHistory, limitUsage, nextInvoiceDue } from "../invoices";
import { axisNumber, cents, centerMoney, exactMoney, formatMoney, setMoneyHidden, wholeMoney } from "../money";
import { analyzeSpending, cashFlow, periodFor, shiftPeriod, spendingInsights } from "../spending";
import type { Category, CreditCard, Transaction } from "../types";

let n = 0;
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`,
  kind: "expense",
  description: "x",
  amount: 10,
  date: "2026-11-10",
  category_id: null,
  account_id: null,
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
const cat = (id: string, name: string): Category => ({ id, name, kind: "expense", color: "#000000" });
const card = (id: string, p: Partial<CreditCard> = {}): CreditCard => ({
  id,
  name: id,
  limit_amount: 1000,
  closing_day: 1,
  due_day: 10,
  color: "#000000",
  archived: false,
  created_at: "",
  ...p,
});

describe("períodos", () => {
  it("semana vai de segunda a domingo, com a anterior logo antes", () => {
    const p = periodFor("semana", "2026-12-02");
    expect([p.start, p.end, p.previous.start, p.previous.end]).toEqual(["2026-11-30", "2026-12-06", "2026-11-23", "2026-11-29"]);
    expect(p.buckets.map((b) => b.label)).toEqual(["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]);
  });

  it("mês é dividido em blocos de 7 dias que cobrem o mês inteiro", () => {
    expect(periodFor("mes", "2026-12-15").buckets.map((b) => b.label)).toEqual(["1–7", "8–14", "15–21", "22–28", "29–31"]);
    expect(periodFor("mes", "2026-02-10").buckets.map((b) => b.label)).toEqual(["1–7", "8–14", "15–21", "22–28"]);
    expect(periodFor("mes", "2028-02-10").buckets.at(-1)?.label).toBe("29"); // ano bissexto
  });

  it("6 meses termina no mês escolhido e ano é o ano civil", () => {
    const s = periodFor("semestre", "2026-02-10");
    expect([s.start, s.end, s.previous.start, s.previous.end]).toEqual(["2025-09-01", "2026-02-28", "2025-03-01", "2025-08-31"]);
    const a = periodFor("ano", "2026-05-10");
    expect([a.start, a.end, a.previous.start, a.previous.end, a.buckets.length]).toEqual(["2026-01-01", "2026-12-31", "2025-01-01", "2025-12-31", 12]);
  });

  it.each(["semana", "mes", "semestre", "ano"] as const)("barras de %s não deixam dia de fora nem repetem", (range) => {
    const p = periodFor(range, "2026-12-15");
    expect(p.buckets[0].start).toBe(p.start);
    expect(p.buckets.at(-1)?.end).toBe(p.end);
    for (let i = 1; i < p.buckets.length; i++) {
      expect(Date.parse(p.buckets[i].start) - Date.parse(p.buckets[i - 1].end)).toBe(86_400_000);
    }
  });

  it("avança e volta um período", () => {
    expect(shiftPeriod("semana", "2026-12-28", 1)).toBe("2027-01-04");
    expect(shiftPeriod("semestre", "2026-12-01", -1)).toBe("2026-06-01");
  });
});

describe("análise de gastos", () => {
  const list = [
    tx({ amount: 100, date: "2026-12-01", description: "Mercado Sol", category_id: "m" }),
    tx({ amount: 50, date: "2026-12-02", card_id: "c1", description: "MERCADO SOL 2/3", category_id: "m" }), // cartão conta pela data da compra
    tx({ amount: 20, date: "2026-12-02", kind: "income", card_id: "c1", category_id: "m" }), // estorno abate
    tx({ amount: 300, date: "2026-12-20", description: "Curso" }), // agendada para depois de hoje
    tx({ amount: 5000, date: "2026-12-01", kind: "income", account_id: "a1" }), // salário não é gasto
    tx({ amount: 999, date: "2026-12-01", kind: "card_payment", account_id: "a1", card_id: "c1" }),
    tx({ amount: 80, date: "2026-11-01", description: "Farmácia", category_id: "s" }),
    tx({ amount: 40, date: "2026-11-02", category_id: "m" }),
    tx({ amount: 500, date: "2026-11-25" }),
  ];
  const cats = [cat("m", "Mercado"), cat("s", "Saúde")];

  it("no mês atual soma tudo e compara só até o mesmo dia", () => {
    const s = analyzeSpending(list, cats, periodFor("mes", "2026-12-02"), "2026-12-02");
    expect(s.total).toBe(430); // 100 + 50 - 20 + 300
    expect(s.count).toBe(3);
    expect(s.biggest).toBe(300);
    expect(s.income).toBe(5000);
    expect(s.dailyAverage).toBe(65); // (100 + 50 - 20) / 2 dias
    expect(s.buckets).toEqual([130, 0, 300, 0, 0]);
    expect(s.comparison).toEqual({ previous: 120, diff: 10, percent: 10 / 120, partial: true });
  });

  it("em mês passado compara o mês inteiro; sem gastos antes, não compara", () => {
    const s = analyzeSpending(list, cats, periodFor("mes", "2026-11-01"), "2026-12-02");
    expect(s.total).toBe(620);
    expect(s.dailyAverage).toBe(cents(620 / 30));
    expect(s.comparison).toBeNull();
  });

  it("no último dia do mês compara com o mês anterior inteiro, mesmo sendo mais longo", () => {
    const l = [tx({ amount: 10, date: "2026-11-30" }), tx({ amount: 70, date: "2026-10-31" })];
    expect(analyzeSpending(l, [], periodFor("mes", "2026-11-30"), "2026-11-30").comparison).toEqual({ previous: 70, diff: -60, percent: -60 / 70, partial: false });
  });

  it("período futuro não tem média", () => {
    expect(analyzeSpending(list, cats, periodFor("mes", "2027-01-01"), "2026-12-02").dailyAverage).toBeNull();
  });

  it("junta o mesmo estabelecimento apesar de maiúsculas e parcela", () => {
    const s = analyzeSpending(list, cats, periodFor("mes", "2026-12-02"), "2026-12-02");
    expect(s.merchants.map((m) => [m.name, m.total, m.count])).toEqual([
      ["Curso", 300, 1],
      ["Mercado Sol", 150, 2],
    ]);
  });

  it("as leituras citam alta, queda e limite, com o mesmo corte da comparação", () => {
    const p = periodFor("mes", "2026-12-02");
    const s = analyzeSpending(list, cats, p, "2026-12-02");
    const out = spendingInsights(s, p, cats, [{ category_id: "m", amount: 100 }]);
    expect(out.map((i) => i.id)).toEqual(["limite", "categoria", "alta", "baixa"]);
    expect(out.find((i) => i.id === "alta")?.text).toContain("Mercado subiu"); // e não "Sem categoria", que é a compra futura
    expect(out.find((i) => i.id === "baixa")?.text).toContain("Saúde caiu");
  });

  it("fluxo de caixa por mês é receita menos despesa", () => {
    expect(cashFlow(list, "2026-12-01", 2)).toEqual([
      { month: "2026-11-01", balance: -620 },
      { month: "2026-12-01", balance: 4570 },
    ]);
  });
});

describe("todos os cartões", () => {
  const a = card("a");
  const b = card("b", { due_day: 5, closing_day: 25 });
  const buy = (c: string, month: string, amount: number, p: Partial<Transaction> = {}) => tx({ card_id: c, invoice_month: month, amount, ...p });

  it("histórico soma os cartões por mês de vencimento e ignora pagamentos", () => {
    const list = [buy("a", "2026-11-01", 100), buy("b", "2026-11-01", 50), buy("a", "2026-11-01", 999, { kind: "card_payment" }), buy("b", "2026-12-01", 30)];
    expect(invoiceHistory([a, b], list, "2026-12-01", 3).map((m) => m.total)).toEqual([0, 150, 30]);
    expect(invoiceHistory([a], list, "2026-12-01", 2).map((m) => m.total)).toEqual([100, 0]);
  });

  it("próximo vencimento pula fatura paga", () => {
    const list = [buy("a", "2026-12-01", 100, { date: "2026-11-15" }), buy("b", "2026-12-01", 50, { date: "2026-11-10" })];
    expect(nextInvoiceDue([a, b], list, "2026-12-02")?.card.id).toBe("b");
    const paid = [...list, buy("b", "2026-12-01", 50, { kind: "card_payment" })];
    expect(nextInvoiceDue([a, b], paid, "2026-12-02")?.card.id).toBe("a");
  });

  it("parcelas: conta só o que ainda vai vencer", () => {
    const list = ["2026-11-01", "2026-12-01", "2027-01-01"].map((m, i) =>
      buy("a", m, 40, { description: "TV", installment_group: "g", installment_number: i + 1, installment_total: 3 }),
    );
    const o = installmentOverview([a], list, "2026-12-02", 3);
    expect(o.plans).toEqual([{ group: "g", description: "TV", cardId: "a", count: 3, next: 2, amount: 40, left: 2, remaining: 80, lastDue: "2027-01-10" }]);
    expect(o.months.map((m) => m.total)).toEqual([40, 40, 0]);
    expect(installmentOverview([b], list, "2026-12-02").plans).toEqual([]); // filtro por cartão
  });

  it("limite somado dos cartões", () => {
    expect(limitUsage([a, b], [buy("a", "2026-12-01", 500)])).toEqual({ used: 500, limit: 2000, available: 1500, ratio: 0.25 });
    expect(limitUsage([], []).ratio).toBe(0);
  });
});

describe("ocultar valores", () => {
  afterEach(() => setMoneyHidden(false));

  it("esconde todos os formatos da tela, mas não o valor exato", () => {
    setMoneyHidden(true);
    for (const text of [formatMoney(1234.5), wholeMoney(1234.5), centerMoney(1234.5), centerMoney(2_000_000), axisNumber(1234)]) {
      expect(text).not.toMatch(/\d/);
    }
    expect(exactMoney(1234.5)).toMatch(/1\.234,50/);
  });

  it("o arquivo de lembretes sai com o valor mesmo com a tela oculta", () => {
    setMoneyHidden(true);
    const ics = buildRemindersCalendar(
      [
        {
          id: "r1", kind: "expense", description: "Luz", amount: 45, day_of_month: 10, category_id: null, account_id: "a1", card_id: null,
          start_month: "2026-01-01", end_month: null, last_generated_month: null, active: true, notes: null, created_at: "",
        },
      ],
      [],
      "2026-12-02",
      "20261202T120000Z",
    );
    expect(ics).toMatch(/45\\,00/);
  });
});
