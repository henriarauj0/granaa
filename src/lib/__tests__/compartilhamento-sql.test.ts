// Compartilhamento das finanças: o João (U2) convida a Maria (U1) por link.
// Um terceiro (U3) nunca enxerga nada, e o acesso some quando é desfeito.
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { U1, U2, createDb } from "./pglite";

const U3 = "33333333-3333-3333-3333-333333333333";

describe("banco: compartilhamento de finanças", () => {
  it("dá acesso só a quem aceitou o convite e só enquanto durar", async () => {
    const { db, as, one } = await createDb();
    await db.exec(`insert into auth.users (id, email) values ('${U3}', 'intruso@exemplo.com');`);

    const contaJoao = await one(`select id from public.accounts where user_id = $1 limit 1`, [U2]);
    await one(
      `insert into public.transactions (user_id, kind, description, amount, date, account_id) values ($1, 'expense', 'Mercado do João', 80, '2026-12-01', $2) returning id`,
      [U2, contaJoao.id],
    );
    await as(U2, `select public.gerar_chave_atalho($1)`, [contaJoao.id]);
    await as(U2, `update public.profiles set full_name = 'João Pereira' where id = $1`, [U2]);

    // antes do convite, a Maria não vê nada do João
    assert.equal((await as(U1, `select * from public.transactions where user_id = $1`, [U2])).rows.length, 0);

    // ninguém cria convite nem membro direto na tabela
    await assert.rejects(as(U1, `insert into public.ledger_members (owner_id, member_id, member_email) values ($1, $2, 'x')`, [U2, U1]), /permission denied/);
    await assert.rejects(as(U1, `insert into public.ledger_invites (owner_id, token_hash) values ($1, 'x')`, [U2]), /permission denied/);
    await assert.rejects(as(null, `select public.criar_convite()`), /permission denied/, "anon não convida");

    // o João gera o convite; o banco guarda só o hash
    const codigo = (await as(U2, `select public.criar_convite() as c`)).rows[0].c as string;
    assert.match(codigo, /^[0-9a-f]{64}$/);
    assert.equal((await one(`select count(*)::int n from public.ledger_invites where token_hash = $1`, [codigo])).n, 0);

    // ver o convite mostra só o primeiro nome do dono
    const visto = (await as(U1, `select public.ver_convite($1) as v`, [codigo])).rows[0].v;
    assert.deepEqual(visto, { dono: "João", proprio: false, empresa: false });
    await assert.rejects(as(U1, `select public.ver_convite('errado')`), /Convite inválido/);
    await assert.rejects(as(U2, `select public.aceitar_convite($1)`, [codigo]), /Este convite é seu/);

    // a Maria aceita
    await as(U1, `select public.aceitar_convite($1)`, [codigo]);
    const membro = await one(`select member_email from public.ledger_members where owner_id = $1 and member_id = $2`, [U2, U1]);
    assert.equal(membro.member_email, "maria@exemplo.com", "o dono vê quem entrou");

    // o mesmo link não serve de novo, nem para um terceiro
    await assert.rejects(as(U3, `select public.aceitar_convite($1)`, [codigo]), /Convite inválido/);

    // agora a Maria vê e edita as finanças do João, gravando em nome dele
    assert.equal((await as(U1, `select * from public.transactions where user_id = $1`, [U2])).rows.length, 1);
    await as(
      U1,
      `insert into public.transactions (user_id, kind, description, amount, date, account_id) values ($1, 'expense', 'Farmácia (lançada pela Maria)', 30, '2026-12-02', $2)`,
      [U2, contaJoao.id],
    );
    assert.equal((await one(`select count(*)::int n from public.transactions where user_id = $1`, [U2])).n, 2);
    assert.equal((await as(U1, `select full_name from public.profiles where id = $1`, [U2])).rows[0].full_name, "João Pereira");

    // mas não lança na conta do João dentro das próprias finanças (chaves compostas)
    await assert.rejects(
      as(U1, `insert into public.transactions (kind, description, amount, date, account_id) values ('expense', 'x', 1, '2026-12-02', $1)`, [contaJoao.id]),
      /foreign key|violates/,
    );
    // nem vê a chave do Apple Pay do João
    assert.equal((await as(U1, `select * from public.shortcut_keys where user_id = $1`, [U2])).rows.length, 0);
    // nem convida outras pessoas para as finanças do João: o convite dela é para as finanças dela
    const daMaria = (await as(U1, `select public.criar_convite() as c`)).rows[0].c;
    await as(U3, `select public.aceitar_convite($1)`, [daMaria]);
    assert.equal((await as(U3, `select * from public.transactions where user_id = $1`, [U2])).rows.length, 0, "o terceiro não vê o João");
    assert.equal((await one(`select count(*)::int n from public.ledger_members where owner_id = $1 and member_id = $2`, [U1, U3])).n, 1);
    // e não tira ninguém das finanças do João além dela mesma
    await as(U3, `delete from public.ledger_members where owner_id = $1`, [U2]);
    assert.equal((await one(`select count(*)::int n from public.ledger_members where owner_id = $1`, [U2])).n, 1);

    // o terceiro sem convite do João continua sem acesso a nada dele
    for (const t of ["accounts", "transactions", "categories", "credit_cards", "goals", "recurring_transactions", "category_budgets"]) {
      assert.equal((await as(U3, `select * from public.${t} where user_id = $1`, [U2])).rows.length, 0, `${t}: terceiro`);
    }

    // convite vencido não serve
    const vencido = (await as(U2, `select public.criar_convite() as c`)).rows[0].c;
    await db.query(`update public.ledger_invites set expires_at = now() - interval '1 minute' where used_at is null and owner_id = $1`, [U2]);
    await assert.rejects(as(U3, `select public.aceitar_convite($1)`, [vencido]), /Convite inválido ou expirado/);

    // o João tira o acesso: a Maria deixa de ver na hora
    await as(U2, `delete from public.ledger_members where member_id = $1`, [U1]);
    assert.equal((await as(U1, `select * from public.transactions where user_id = $1`, [U2])).rows.length, 0);
    await assert.rejects(
      as(U1, `insert into public.transactions (user_id, kind, description, amount, date, account_id) values ($1, 'expense', 'x', 1, '2026-12-02', $2)`, [U2, contaJoao.id]),
      /row-level security/,
    );
    assert.equal((await as(U1, `select * from public.profiles where id = $1`, [U2])).rows.length, 0, "nem o nome");

    // a Maria pode sair das finanças em que entrou
    await as(U3, `delete from public.ledger_members where member_id = $1`, [U3]);
    assert.equal((await one(`select count(*)::int n from public.ledger_members where member_id = $1`, [U3])).n, 0);
  }, 60_000);
});
