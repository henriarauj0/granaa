import { describe, expect, it } from "vitest";
import { billDues, billStatus, billTotals, contactSpending, costSummary, dueText, payrollRows } from "../company";
import type { Bill, Category, Contact, Transaction } from "../types";

const NOW = "2026-12-27";
const contact = (id: string, kind: Contact["kind"], p: Partial<Contact> = {}): Contact => ({
  id, kind, name: id, tax_id: null, role: null, salary: 0, charges: 0, benefits: 0, pay_day: 5, active: true, notes: null, created_at: "1", ...p,
});
const category = (id: string, name: string, cost_group: Category["cost_group"]): Category => ({ id, name, kind: "expense", color: "#000000", cost_group });
const tx = (id: string, amount: number, p: Partial<Transaction> = {}): Transaction => ({
  id, kind: "expense", description: id, amount, date: "2026-12-10", category_id: null, account_id: "a", card_id: null, to_account_id: null, invoice_month: null,
  installment_number: null, installment_total: null, installment_group: null, import_id: null, notes: null, created_at: "1", ...p,
});
const bill = (id: string, due_date: string, amount: number, p: Partial<Bill> = {}): Bill => ({
  id, kind: "expense", description: id, amount, due_date, category_id: null, contact_id: null, transaction_id: null, source_key: null, notes: null, created_at: "1", ...p,
});
const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));

describe("empresa: para onde foi o dinheiro", () => {
  const contacts = byId([contact("moinho", "supplier"), contact("ana", "employee")]);
  const cats = byId([category("imp", "Impostos", "taxes"), category("sal", "Salários", "staff"), category("nova", "Criada à mão", null)]);

  it("separa por grupo e por crédito ou conta, sem sobrar nem faltar", () => {
    const s = costSummary(
      [
        tx("farinha", 100.1, { contact_id: "moinho", category_id: "imp" }), // quem recebeu vale mais que a categoria
        tx("salario", 50, { contact_id: "ana" }),
        tx("das", 30, { category_id: "imp" }),
        tx("sem grupo", 7, { category_id: "nova" }),
        tx("cartao", 40, { contact_id: "moinho", card_id: "c", account_id: null }),
        tx("estorno", 10, { kind: "income", contact_id: "moinho", card_id: "c", account_id: null }),
        tx("venda", 900, { kind: "income" }),
        tx("fatura", 500, { kind: "card_payment", card_id: "c" }),
      ],
      contacts,
      cats,
    );
    expect(Object.fromEntries(s.groups.map((g) => [g.value, g.total]))).toEqual({ suppliers: 130.1, staff: 50, taxes: 30, owners: 0, other: 7 });
    expect([s.credit, s.debit]).toEqual([30, 187.1]);
    expect(s.groups.reduce((a, g) => a + g.total, 0)).toBeCloseTo(s.credit + s.debit, 2);
  });
});

describe("empresa: contas a pagar e a receber", () => {
  const bills = [
    bill("vencida", "2026-12-26", 10),
    bill("hoje", NOW, 20),
    bill("em 30 dias", "2027-01-26", 40),
    bill("depois", "2027-01-27", 80),
    bill("paga", "2026-12-01", 160, { transaction_id: "t" }),
    bill("a receber", "2026-12-28", 320, { kind: "income" }),
  ];

  it("vence hoje ainda não está vencida, e a paga nunca conta", () => {
    expect(bills.map((b) => billStatus(b, NOW))).toEqual(["overdue", "open", "open", "open", "paid", "open"]);
    expect(billTotals(bills, "expense", NOW)).toEqual({ overdue: 10, overdueCount: 1, next30: 60, open: 150 });
    expect(billTotals(bills, "income", NOW)).toEqual({ overdue: 0, overdueCount: 0, next30: 320, open: 320 });
  });

  it("avisa do que venceu e do que vence em 10 dias", () => {
    expect(billDues(bills, NOW).map((d) => [d.label, d.overdue])).toEqual([["vencida", true], ["hoje", false]]);
    expect(dueText(bills[1], NOW)).toBe("Vence hoje");
    expect(dueText(bills[0], NOW)).toMatch(/^Venceu em/);
  });
});

describe("empresa: fornecedores e folha", () => {
  it("soma o que foi gasto com o contato nos últimos 12 meses e no total", () => {
    const list = [tx("a", 10, { contact_id: "m" }), tx("b", 5, { contact_id: "m", date: "2025-12-27" }), tx("c", 3, { contact_id: "m", date: "2025-12-28" }), tx("d", 99)];
    expect(contactSpending("m", list, NOW)).toMatchObject({ year: 13, total: 18 });
  });

  it("gera uma conta por parte preenchida, só dos ativos, com vencimento dentro do mês", () => {
    const cats = [category("s", "Salários", "staff"), category("e", "Encargos trabalhistas", "staff")];
    const rows = payrollRows(
      [
        contact("ana", "employee", { salary: 2000, charges: 160, pay_day: 31 }),
        contact("bia", "employee", { salary: 1500, active: false }),
        contact("moinho", "supplier"),
      ],
      cats,
      "2027-02-01",
    );
    expect(rows.map((r) => [r.description, r.amount, r.due_date, r.category_id, r.source_key])).toEqual([
      ["Salário ana", 2000, "2027-02-28", "s", "folha:ana:2027-02:salario"],
      ["Encargos ana", 160, "2027-02-20", "e", "folha:ana:2027-02:encargos"],
    ]);
  });
});
