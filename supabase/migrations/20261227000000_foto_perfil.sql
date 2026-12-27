-- Foto de perfil, opcional.
-- O app corta e reduz a foto no aparelho (256 x 256) e grava aqui a imagem pronta
-- como texto. Assim ela fica sob a mesma regra de acesso do perfil: só o dono e
-- quem compartilha finanças com ele conseguem ler, sem endereço público de arquivo.
-- Rode depois de 20261128000000_seguranca_auditoria.sql, que refaz as permissões.

alter table public.profiles add column if not exists avatar text
  constraint profiles_avatar_formato check (
    char_length(avatar) <= 80000
    and avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
  );

grant update (avatar) on public.profiles to authenticated;
