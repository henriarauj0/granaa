-- Compartilhar as finanças com outra pessoa (cônjuge, sócio, colega de casa).
--
-- Como funciona:
--   * o dono gera um link de convite (uso único, vale 7 dias) e manda para a
--     pessoa por fora do app; o banco guarda só o hash do código
--   * quem abre o link logado aceita e passa a ver e editar as finanças do dono
--   * o dono vê o e-mail de quem aceitou e pode tirar o acesso; o membro pode sair
--   * o membro não convida outras pessoas para as finanças do dono e não vê a
--     chave do atalho do Apple Pay, que continua pessoal
--
-- O convite é por link, e não por e-mail, para não depender da confirmação de
-- e-mail do Supabase: sem ela, alguém poderia criar conta com o e-mail do
-- convidado e aceitar no lugar dele.

create table public.ledger_members (
  owner_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  -- e-mail de quem aceitou, para o dono conferir quem entrou
  member_email text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, member_id),
  check (owner_id <> member_id)
);

create index ledger_members_member_idx on public.ledger_members (member_id);

create table public.ledger_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);

alter table public.ledger_members enable row level security;
alter table public.ledger_invites enable row level security;

-- dono e membro veem a ligação entre os dois; os dois podem desfazê-la
create policy "compartilhamento: ver" on public.ledger_members
  for select to authenticated
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));
create policy "compartilhamento: desfazer" on public.ledger_members
  for delete to authenticated
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));

-- o dono vê e cancela os próprios convites; criar e aceitar só pelas funções abaixo
create policy "convites próprios: ver" on public.ledger_invites
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "convites próprios: cancelar" on public.ledger_invites
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.ledger_members, public.ledger_invites from anon, authenticated;
grant select, delete on public.ledger_members, public.ledger_invites to authenticated;

-- ---------------------------------------------------------------------------
-- Quem pode mexer nas finanças de `dono`: o próprio dono ou um membro aceito.
-- security definer para ler ledger_members sem passar pela RLS dela.
-- ---------------------------------------------------------------------------
create function public.pode_acessar(dono uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select dono = auth.uid()
    or exists (select 1 from public.ledger_members m where m.owner_id = dono and m.member_id = auth.uid());
$$;

revoke all on function public.pode_acessar(uuid) from public, anon;
grant execute on function public.pode_acessar(uuid) to authenticated;

-- as regras de cada tabela passam a aceitar também os membros
drop policy "contas próprias" on public.accounts;
drop policy "cartões próprios" on public.credit_cards;
drop policy "categorias próprias" on public.categories;
drop policy "lançamentos próprios" on public.transactions;
drop policy "metas próprias" on public.goals;
drop policy "investimentos próprios" on public.investments;
drop policy "movimentações de investimento próprias" on public.investment_movements;
drop policy "recorrentes próprios" on public.recurring_transactions;
drop policy "orçamentos próprios" on public.category_budgets;

create policy "contas do dono ou compartilhadas" on public.accounts
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "cartões do dono ou compartilhados" on public.credit_cards
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "categorias do dono ou compartilhadas" on public.categories
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "lançamentos do dono ou compartilhados" on public.transactions
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "metas do dono ou compartilhadas" on public.goals
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "investimentos do dono ou compartilhados" on public.investments
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "movimentações do dono ou compartilhadas" on public.investment_movements
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "recorrentes do dono ou compartilhados" on public.recurring_transactions
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "orçamentos do dono ou compartilhados" on public.category_budgets
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));

-- dono e membro veem o nome um do outro
create policy "perfil de quem compartilha: ler" on public.profiles
  for select to authenticated
  using (exists (
    select 1 from public.ledger_members m
    where (m.owner_id = id and m.member_id = (select auth.uid()))
       or (m.member_id = id and m.owner_id = (select auth.uid()))
  ));

-- ---------------------------------------------------------------------------
-- Convites
-- ---------------------------------------------------------------------------

-- Gera um convite e devolve o código uma única vez.
create function public.criar_convite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  codigo text;
begin
  if uid is null then
    raise exception 'Entre no app para convidar.';
  end if;
  delete from public.ledger_invites where owner_id = uid and (expires_at < now() or used_at is not null);
  if (select count(*) from public.ledger_invites where owner_id = uid) >= 5 then
    raise exception 'Você já tem 5 convites em aberto. Cancele algum antes de gerar outro.';
  end if;
  if (select count(*) from public.ledger_members where owner_id = uid) >= 5 then
    raise exception 'Suas finanças já estão compartilhadas com 5 pessoas.';
  end if;
  codigo := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.ledger_invites (owner_id, token_hash)
  values (uid, encode(sha256(convert_to(codigo, 'UTF8')), 'hex'));
  return codigo;
end;
$$;

-- Mostra de quem é o convite antes de aceitar (primeiro nome do dono).
create function public.ver_convite(codigo text)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  i public.ledger_invites%rowtype;
  nome text;
begin
  if auth.uid() is null then
    raise exception 'Entre no app para ver o convite.';
  end if;
  select * into i from public.ledger_invites
  where token_hash = encode(sha256(convert_to(coalesce(codigo, ''), 'UTF8')), 'hex');
  if not found or i.used_at is not null or i.expires_at < now() then
    raise exception 'Convite inválido ou expirado. Peça um novo link.';
  end if;
  select split_part(coalesce(nullif(trim(p.full_name), ''), 'Alguém'), ' ', 1) into nome
  from public.profiles p where p.id = i.owner_id;
  return json_build_object('dono', coalesce(nome, 'Alguém'), 'proprio', i.owner_id = auth.uid());
end;
$$;

-- Aceita o convite: quem está logado passa a acessar as finanças do dono.
create function public.aceitar_convite(codigo text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  i public.ledger_invites%rowtype;
  email text;
begin
  if uid is null then
    raise exception 'Entre no app para aceitar o convite.';
  end if;
  select * into i from public.ledger_invites
  where token_hash = encode(sha256(convert_to(coalesce(codigo, ''), 'UTF8')), 'hex')
  for update;
  if not found or i.used_at is not null or i.expires_at < now() then
    raise exception 'Convite inválido ou expirado. Peça um novo link.';
  end if;
  if i.owner_id = uid then
    raise exception 'Este convite é seu. Mande o link para a pessoa que vai acessar.';
  end if;
  select u.email into email from auth.users u where u.id = uid;
  insert into public.ledger_members (owner_id, member_id, member_email)
  values (i.owner_id, uid, coalesce(email, ''))
  on conflict (owner_id, member_id) do nothing;
  update public.ledger_invites set used_at = now(), used_by = uid where id = i.id;
  return json_build_object('ok', true, 'dono_id', i.owner_id);
end;
$$;

revoke all on function public.criar_convite() from public, anon, authenticated;
revoke all on function public.ver_convite(text) from public, anon, authenticated;
revoke all on function public.aceitar_convite(text) from public, anon, authenticated;
grant execute on function public.criar_convite() to authenticated;
grant execute on function public.ver_convite(text) to authenticated;
grant execute on function public.aceitar_convite(text) to authenticated;
