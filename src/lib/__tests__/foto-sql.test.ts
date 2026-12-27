// Foto de perfil no banco: só o dono grava, só imagem pequena é aceita e quem não
// compartilha finanças não vê.
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { U1, U2, createDb } from "./pglite";

const FOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const SET = `update public.profiles set avatar = $2 where id = $1`;

describe("banco: foto de perfil", () => {
  it("o dono grava, troca e remove; os outros não leem nem alteram", async () => {
    const { as, one } = await createDb();
    const atual = async () => (await one(`select avatar from public.profiles where id = $1`, [U1])).avatar;

    await as(U1, SET, [U1, FOTO]);
    assert.equal(await atual(), FOTO);

    assert.equal((await as(U2, `select avatar from public.profiles where id = $1`, [U1])).rows.length, 0, "outro usuário não lê");
    await as(U2, SET, [U1, null]);
    assert.equal(await atual(), FOTO, "outro usuário não altera");
    await assert.rejects(as(null, `select avatar from public.profiles`), /permission denied/, "sem login não lê");

    await as(U1, SET, [U1, null]);
    assert.equal(await atual(), null);
  });

  it("recusa o que não é imagem embutida ou passa do tamanho", async () => {
    const { as } = await createDb();
    for (const ruim of [
      "https://exemplo.com/foto.jpg",
      "javascript:alert(1)",
      "data:text/html;base64,PGI+",
      "data:image/svg+xml;base64,PHN2Zz4=",
      `data:image/jpeg;base64,abc" onerror="x`,
      "data:image/jpeg;base64," + "A".repeat(80_000),
      "",
    ])
      await assert.rejects(as(U1, SET, [U1, ruim]), /profiles_avatar_formato/, ruim.slice(0, 40));
  });
});
