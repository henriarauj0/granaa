// Perfil Empresa no banco: separado do pessoal, aberto só aos donos, com contas a
// pagar que viram lançamento uma única vez.
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { U1, U2, createDb } from "./pglite";

const U3 = "33333333-3333-3333-3333-333333333333";
const PESSOAIS = ["accounts", "categories", "transactions", "contacts", "bills"];

async function comEmpresa() {
  const ctx = await createDb();
  await ctx.db.exec(`insert into auth.users (id, email) values ('${U3}', 'intruso@exemplo.com');`);
  const empresa = (await ctx.as(U1, `select public.criar_empresa('  Padaria Sol  ', '12.345.678/0001-90') id`)).rows[0].id as string;
  const conta = (await ctx.one(`select id from public.accounts where user_id = $1`, [empresa])).id as string;
  const fornecedor = (await ctx.as(U1, `insert into public.contacts (user_id, kind, name) values ($1, 'supplier', 'Moinho Real') returning id`, [empresa])).rows[0].id as string;
  return { ...ctx, empresa, conta, fornecedor };
}

describe("banco: perfil empresa", () => {
  it("cria a empresa separada das finanças pessoais e fechada para os outros", async () => {
    const { as, one, empresa, conta } = await comEmpresa();
    assert.deepEqual(await one(`select name, tax_id, kind from public.ledgers where id = $1`, [empresa]), { name: "Padaria Sol", tax_id: "12.345.678/0001-90", kind: "company" });
    assert.equal((await one(`select count(*)::int n from public.categories where user_id = $1`, [empresa])).n, 22);
    const pessoais = await one(`select count(*)::int n from public.categories where user_id = $1 and cost_group is not null`, [U1]);
    assert.equal(pessoais.n, 0, "categorias pessoais não mudam");

    for (const t of PESSOAIS) assert.equal((await as(U2, `select * from public.${t} where user_id = $1`, [empresa])).rows.length, 0, t);
    assert.equal((await as(U2, `select * from public.ledgers where kind = 'company'`)).rows.length, 0);
    await assert.rejects(as(U2, `insert into public.accounts (user_id, name) values ($1, 'x')`, [empresa]), /row-level security/);
    await assert.rejects(as(U2, `insert into public.contacts (user_id, kind, name) values ($1, 'supplier', 'x')`, [empresa]), /row-level security/);
    await assert.rejects(as(U1, `insert into public.ledgers (kind, name) values ('company', 'x')`), /permission denied/, "só pela função");
    await assert.rejects(as(null, `select public.criar_empresa('x')`), /permission denied/);

    // conta da empresa não serve num lançamento pessoal, nem o contrário
    await assert.rejects(
      as(U1, `insert into public.transactions (user_id, kind, description, amount, date, account_id) values ($1, 'expense', 'x', 1, '2026-12-01', $2)`, [U1, conta]),
      /foreign key/,
    );
  }, 60_000);

  it("conta a pagar vira lançamento uma vez e reabre se ele for apagado", async () => {
    const { as, one, empresa, conta, fornecedor } = await comEmpresa();
    const cat = (await one(`select id from public.categories where user_id = $1 and name = 'Mercadorias e insumos'`, [empresa])).id;
    const bill = (
      await as(U1, `insert into public.bills (user_id, kind, description, amount, due_date, category_id, contact_id) values ($1, 'expense', 'Farinha', 900, '2026-12-20', $2, $3) returning id`, [empresa, cat, fornecedor])
    ).rows[0].id;
    const pagar = `select public.quitar_conta($1, '2026-12-22', 915.5, $2) id`;

    await assert.rejects(as(U2, pagar, [bill, conta]), /não encontrada/);
    const tx = (await as(U1, pagar, [bill, conta])).rows[0].id;
    const row = await one(`select amount::float amount, contact_id, category_id, user_id from public.transactions where id = $1`, [tx]);
    assert.deepEqual(row, { amount: 915.5, contact_id: fornecedor, category_id: cat, user_id: empresa });
    await assert.rejects(as(U1, pagar, [bill, conta]), /já foi quitada/);

    await as(U1, `delete from public.transactions where id = $1`, [tx]);
    assert.equal((await one(`select transaction_id from public.bills where id = $1`, [bill])).transaction_id, null);

    // falha no lançamento não deixa a conta marcada como paga
    await assert.rejects(as(U1, `select public.quitar_conta($1, '2026-12-22', 0, $2)`, [bill, conta]), /check constraint/);
    assert.equal((await one(`select transaction_id from public.bills where id = $1`, [bill])).transaction_id, null);

    // apagar o fornecedor mantém o histórico
    const outro = (await as(U1, pagar, [bill, conta])).rows[0].id;
    await as(U1, `delete from public.contacts where id = $1`, [fornecedor]);
    assert.equal((await one(`select contact_id from public.transactions where id = $1`, [outro])).contact_id, null);

    // a mesma folha não entra duas vezes
    const folha = `insert into public.bills (user_id, kind, description, amount, due_date, source_key) values ($1, 'expense', 'Salário', 1, '2026-12-05', 'folha:a:2026-12:salario') on conflict (user_id, source_key) do nothing returning id`;
    assert.equal((await as(U1, folha, [empresa])).rows.length, 1);
    assert.equal((await as(U1, folha, [empresa])).rows.length, 0);
  }, 60_000);

  it("pró-labore sai da empresa e entra nas finanças pessoais", async () => {
    const { as, one, empresa, conta } = await comEmpresa();
    const minha = (await one(`select id from public.accounts where user_id = $1`, [U1])).id;
    const dela = (await one(`select id from public.accounts where user_id = $1`, [U2])).id;
    const sql = `select public.registrar_pro_labore($1, 5000, '2026-12-05', $2, $3)`;
    await as(U1, sql, [empresa, conta, minha]);
    const linha = (dono: string) => one(`select t.kind, t.description, t.amount::float amount, c.name cat from public.transactions t left join public.categories c on c.id = t.category_id where t.user_id = $1`, [dono]);
    assert.deepEqual(await linha(empresa), { kind: "expense", description: "Pró-labore", amount: 5000, cat: "Pró-labore" });
    assert.deepEqual(await linha(U1), { kind: "income", description: "Pró-labore Padaria Sol", amount: 5000, cat: "Salário" });

    await assert.rejects(as(U1, sql, [empresa, conta, dela]), /foreign key/, "conta de outra pessoa");
    assert.equal((await one(`select count(*)::int n from public.transactions where user_id = $1`, [empresa])).n, 1, "nada pela metade");
    await assert.rejects(as(U2, sql, [empresa, conta, dela]), /não encontrada/);
  }, 60_000);

  it("donos entram por convite; só quem criou administra", async () => {
    const { db, as, one, empresa } = await comEmpresa();
    const codigo = (await as(U1, `select public.criar_convite($1) c`, [empresa])).rows[0].c;
    assert.deepEqual((await as(U2, `select public.ver_convite($1) v`, [codigo])).rows[0].v, { dono: "Padaria Sol", proprio: false, empresa: true });
    await assert.rejects(as(U1, `select public.aceitar_convite($1)`, [codigo]), /convite é seu/);
    await as(U2, `select public.aceitar_convite($1)`, [codigo]);

    // o novo dono vê e lança na empresa, e continua sem ver as finanças pessoais do outro
    assert.equal((await as(U2, `select * from public.accounts where user_id = $1`, [empresa])).rows.length, 1);
    assert.equal((await as(U2, `select * from public.accounts where user_id = $1`, [U1])).rows.length, 0);
    assert.equal((await as(U2, `select * from public.ledger_members where owner_id = $1`, [empresa])).rows.length, 2);

    assert.equal((await as(U3, `select * from public.ledger_members`)).rows.length, 0, "terceiro não vê os donos");
    assert.equal((await as(U3, `select * from public.ledgers where kind = 'company'`)).rows.length, 0);

    // mas não convida, não tira ninguém, não renomeia nem exclui
    await assert.rejects(as(U2, `select public.criar_convite($1)`, [empresa]), /Só quem criou/);
    await as(U2, `delete from public.ledger_members where owner_id = $1 and member_id = $2`, [empresa, U1]);
    await as(U2, `delete from public.ledgers where id = $1`, [empresa]);
    await as(U2, `update public.ledgers set name = 'Tomada' where id = $1`, [empresa]);
    await assert.rejects(as(U2, `update public.ledgers set created_by = $2 where id = $1`, [empresa, U2]), /permission denied/);
    assert.equal((await one(`select name from public.ledgers where id = $1`, [empresa])).name, "Padaria Sol");
    // quem administra não sai deixando a empresa sem administração
    await as(U1, `delete from public.ledger_members where owner_id = $1 and member_id = $2`, [empresa, U1]);
    assert.equal((await one(`select count(*)::int n from public.ledger_members where owner_id = $1`, [empresa])).n, 2);

    // a conta de quem criou é apagada: a empresa fica com o outro dono, que passa a administrar
    await db.query(`delete from auth.users where id = $1`, [U1]);
    assert.equal((await one(`select count(*)::int n from public.ledgers where id = $1`, [U1])).n, 0, "o pessoal some junto");
    await as(U2, `select public.criar_convite($1)`, [empresa]);
    // sem nenhum dono, a empresa é apagada
    await db.query(`delete from auth.users where id = $1`, [U2]);
    assert.equal((await one(`select count(*)::int n from public.ledgers where id = $1`, [empresa])).n, 0);
    assert.equal((await one(`select count(*)::int n from public.accounts where user_id = $1`, [empresa])).n, 0);
  }, 60_000);

  it("quem criou exclui a empresa sem tocar no pessoal", async () => {
    const { as, one, empresa } = await comEmpresa();
    const antes = (await one(`select count(*)::int n from public.categories where user_id = $1`, [U1])).n;
    await as(U1, `delete from public.ledgers where id = $1`, [U1]);
    await as(U1, `delete from public.ledgers where id = $1`, [empresa]);
    assert.equal((await one(`select count(*)::int n from public.ledgers where id = $1`, [empresa])).n, 0);
    assert.equal((await one(`select count(*)::int n from public.contacts where user_id = $1`, [empresa])).n, 0);
    assert.equal((await one(`select count(*)::int n from public.categories where user_id = $1`, [U1])).n, antes);
  }, 60_000);
});
