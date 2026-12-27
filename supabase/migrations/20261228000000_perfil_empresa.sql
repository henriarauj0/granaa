-- Perfil Empresa: um mesmo login alterna entre as finanças pessoais e as de uma
-- ou mais empresas.
--
-- Cada conjunto de finanças vira um "espaço" na tabela ledgers. O espaço pessoal
-- tem o mesmo id do usuário; o da empresa, um id próprio. A coluna user_id das
-- tabelas passa a apontar para o espaço. Assim as regras de acesso, as chaves
-- compostas e as telas que já existem valem também para a empresa, e nada da
-- empresa se mistura com o que é pessoal.
--
-- Rode depois de 20261212000000_compartilhamento.sql.

-- ---------------------------------------------------------------------------
-- Espaços
-- ---------------------------------------------------------------------------
create table public.ledgers (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('personal', 'company')),
  name text not null default '' check (char_length(name) <= 80),
  -- CNPJ, opcional
  tax_id text check (char_length(tax_id) <= 20),
  -- dono do espaço pessoal (igual ao id); vazio nas empresas
  person_id uuid unique references auth.users (id) on delete cascade,
  -- quem criou a empresa e administra os donos
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint ledgers_shape check (
    case kind
      when 'personal' then person_id is not null and person_id = id
      else person_id is null and char_length(btrim(name)) > 0
    end
  )
);

insert into public.ledgers (id, kind, person_id) select id, 'personal', id from auth.users;

create function public.criar_espaco_pessoal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ledgers (id, kind, person_id) values (new.id, 'personal', new.id);
  return new;
end;
$$;
revoke all on function public.criar_espaco_pessoal() from public, anon, authenticated;

-- gatilhos rodam em ordem alfabética: o espaço precisa existir antes de
-- on_auth_user_created criar a primeira conta e as categorias
create trigger a_criar_espaco_pessoal
  after insert on auth.users
  for each row execute function public.criar_espaco_pessoal();

alter table public.accounts drop constraint accounts_user_id_fkey,
  add constraint accounts_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.credit_cards drop constraint credit_cards_user_id_fkey,
  add constraint credit_cards_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.categories drop constraint categories_user_id_fkey,
  add constraint categories_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.transactions drop constraint transactions_user_id_fkey,
  add constraint transactions_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.goals drop constraint goals_user_id_fkey,
  add constraint goals_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.investments drop constraint investments_user_id_fkey,
  add constraint investments_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.investment_movements drop constraint investment_movements_user_id_fkey,
  add constraint investment_movements_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.recurring_transactions drop constraint recurring_transactions_user_id_fkey,
  add constraint recurring_transactions_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.category_budgets drop constraint category_budgets_user_id_fkey,
  add constraint category_budgets_user_id_fkey foreign key (user_id) references public.ledgers (id) on delete cascade;
alter table public.ledger_members drop constraint ledger_members_owner_id_fkey,
  add constraint ledger_members_owner_id_fkey foreign key (owner_id) references public.ledgers (id) on delete cascade;
alter table public.ledger_invites drop constraint ledger_invites_owner_id_fkey,
  add constraint ledger_invites_owner_id_fkey foreign key (owner_id) references public.ledgers (id) on delete cascade;

-- Quem convida, tira pessoas e exclui: o próprio usuário no espaço pessoal; na
-- empresa, quem a criou (ou os donos que restaram, se a conta de quem criou acabou).
create function public.pode_administrar(espaco uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select espaco = auth.uid()
    or exists (
      select 1 from public.ledgers l
      join public.ledger_members m on m.owner_id = l.id and m.member_id = auth.uid()
      where l.id = espaco and l.kind = 'company' and (l.created_by = auth.uid() or l.created_by is null)
    );
$$;
revoke all on function public.pode_administrar(uuid) from public, anon;
grant execute on function public.pode_administrar(uuid) to authenticated;

alter table public.ledgers enable row level security;
create policy "espaços a que tenho acesso: ver" on public.ledgers
  for select to authenticated using (public.pode_acessar(id));
create policy "empresa: alterar" on public.ledgers
  for update to authenticated
  using (kind = 'company' and public.pode_administrar(id))
  with check (kind = 'company' and public.pode_administrar(id));
create policy "empresa: excluir" on public.ledgers
  for delete to authenticated using (kind = 'company' and public.pode_administrar(id));
revoke all on public.ledgers from anon, authenticated;
grant select, delete on public.ledgers to authenticated;
grant update (name, tax_id) on public.ledgers to authenticated;

-- Na empresa, os donos veem quem mais tem acesso; só quem administra tira alguém,
-- e quem administra não sai (exclui a empresa, se for o caso).
drop policy "compartilhamento: ver" on public.ledger_members;
drop policy "compartilhamento: desfazer" on public.ledger_members;
create policy "compartilhamento: ver" on public.ledger_members
  for select to authenticated
  using (
    member_id = (select auth.uid())
    or public.pode_administrar(owner_id)
    or exists (select 1 from public.ledgers l where l.id = owner_id and l.kind = 'company')
  );
create policy "compartilhamento: desfazer" on public.ledger_members
  for delete to authenticated
  using ((member_id = (select auth.uid())) <> public.pode_administrar(owner_id));

drop policy "convites próprios: ver" on public.ledger_invites;
drop policy "convites próprios: cancelar" on public.ledger_invites;
create policy "convites próprios: ver" on public.ledger_invites
  for select to authenticated using (public.pode_administrar(owner_id));
create policy "convites próprios: cancelar" on public.ledger_invites
  for delete to authenticated using (public.pode_administrar(owner_id));

-- Empresa sem nenhum dono (todas as contas foram apagadas) não fica guardada.
create function public.limpar_empresa_sem_dono()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.ledgers l
  where l.id = old.owner_id and l.kind = 'company'
    and not exists (select 1 from public.ledger_members m where m.owner_id = l.id);
  return null;
end;
$$;
revoke all on function public.limpar_empresa_sem_dono() from public, anon, authenticated;
create trigger limpar_empresa_sem_dono
  after delete on public.ledger_members
  for each row execute function public.limpar_empresa_sem_dono();

-- ---------------------------------------------------------------------------
-- Grupo de custo das categorias (usado no Início da empresa)
-- ---------------------------------------------------------------------------
alter table public.categories add column cost_group text
  constraint categories_cost_group check (cost_group in ('suppliers', 'staff', 'taxes', 'owners', 'other'));

-- ---------------------------------------------------------------------------
-- Fornecedores e funcionários
-- ---------------------------------------------------------------------------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('supplier', 'employee')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  -- CNPJ ou CPF do fornecedor, opcional
  tax_id text check (char_length(tax_id) <= 20),
  -- cargo do funcionário ou o que o fornecedor vende
  role text check (char_length(role) <= 60),
  -- custo mensal do funcionário, informado por quem usa (o app não calcula folha)
  salary numeric(14, 2) not null default 0 check (salary >= 0),
  charges numeric(14, 2) not null default 0 check (charges >= 0),
  benefits numeric(14, 2) not null default 0 check (benefits >= 0),
  pay_day smallint not null default 5 check (pay_day between 1 and 31),
  active boolean not null default true,
  notes text check (char_length(notes) <= 280),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index contacts_user_idx on public.contacts (user_id);

alter table public.transactions
  add column contact_id uuid,
  add constraint transactions_id_user_id_key unique (id, user_id),
  add constraint transactions_contact_fkey foreign key (contact_id, user_id)
    references public.contacts (id, user_id) on delete set null (contact_id);
create index transactions_contact_idx on public.transactions (contact_id) where contact_id is not null;

-- ---------------------------------------------------------------------------
-- Contas a pagar e a receber
-- ---------------------------------------------------------------------------
-- A conta em aberto não entra em saldo nem em relatório. Ao ser paga, cria um
-- lançamento e guarda o id dele; se o lançamento for apagado, volta a ficar aberta.
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.ledgers (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  description text not null check (char_length(btrim(description)) between 1 and 140),
  amount numeric(14, 2) not null check (amount > 0),
  due_date date not null,
  category_id uuid,
  contact_id uuid,
  transaction_id uuid,
  -- 'folha:<funcionário>:<AAAA-MM>:<parte>': impede gerar a mesma folha duas vezes
  source_key text check (char_length(source_key) <= 80),
  notes text check (char_length(notes) <= 280),
  created_at timestamptz not null default now(),
  unique (user_id, source_key),
  unique (transaction_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id),
  foreign key (contact_id, user_id) references public.contacts (id, user_id) on delete set null (contact_id),
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete set null (transaction_id)
);
create index bills_user_due_idx on public.bills (user_id, due_date);
create index bills_contact_idx on public.bills (contact_id) where contact_id is not null;

alter table public.contacts enable row level security;
alter table public.bills enable row level security;
create policy "contatos do espaço" on public.contacts
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
create policy "contas a pagar e a receber do espaço" on public.bills
  for all to authenticated using (public.pode_acessar(user_id)) with check (public.pode_acessar(user_id));
revoke all on public.contacts, public.bills from anon, authenticated;
grant select, insert, update, delete on public.contacts, public.bills to authenticated;

-- Marca a conta como paga (ou recebida) e cria o lançamento, tudo ou nada. A trava
-- na linha impede que dois donos paguem a mesma conta ao mesmo tempo.
-- Roda com as permissões de quem chama: valem as regras de acesso das tabelas.
create function public.quitar_conta(
  conta uuid,
  data date,
  valor numeric,
  da_conta uuid default null,
  do_cartao uuid default null,
  mes_fatura date default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  b public.bills%rowtype;
  novo uuid;
begin
  select * into b from public.bills where id = conta for update;
  if not found then
    raise exception 'Conta não encontrada.';
  end if;
  if b.transaction_id is not null then
    raise exception 'Esta conta já foi quitada.';
  end if;
  insert into public.transactions
    (user_id, kind, description, amount, date, category_id, contact_id, account_id, card_id, invoice_month, notes)
  values
    (b.user_id, b.kind, b.description, valor, data, b.category_id, b.contact_id, da_conta, do_cartao, mes_fatura, b.notes)
  returning id into novo;
  update public.bills set transaction_id = novo where id = b.id;
  return novo;
end;
$$;
revoke all on function public.quitar_conta(uuid, date, numeric, uuid, uuid, date) from public, anon;
grant execute on function public.quitar_conta(uuid, date, numeric, uuid, uuid, date) to authenticated;

-- Pró-labore: a mesma quantia sai da empresa e entra nas finanças pessoais de quem
-- registra. São dois lançamentos independentes depois de criados.
create function public.registrar_pro_labore(
  empresa uuid,
  valor numeric,
  data date,
  conta_empresa uuid,
  conta_pessoal uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  nome text;
begin
  select l.name into nome from public.ledgers l where l.id = empresa and l.kind = 'company';
  if not found then
    raise exception 'Empresa não encontrada.';
  end if;
  insert into public.transactions (user_id, kind, description, amount, date, account_id, category_id)
  values (empresa, 'expense', 'Pró-labore', valor, data, conta_empresa,
    (select c.id from public.categories c where c.user_id = empresa and c.kind = 'expense' and c.name = 'Pró-labore'));
  insert into public.transactions (user_id, kind, description, amount, date, account_id, category_id)
  values (uid, 'income', left('Pró-labore ' || nome, 140), valor, data, conta_pessoal,
    (select c.id from public.categories c where c.user_id = uid and c.kind = 'income' and c.name in ('Pró-labore', 'Salário') order by c.name limit 1));
end;
$$;
revoke all on function public.registrar_pro_labore(uuid, numeric, date, uuid, uuid) from public, anon;
grant execute on function public.registrar_pro_labore(uuid, numeric, date, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Criar empresa e convidar donos
-- ---------------------------------------------------------------------------
create function public.criar_empresa(nome text, cnpj text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  novo uuid;
begin
  if uid is null then
    raise exception 'Entre no app para criar a empresa.';
  end if;
  if char_length(btrim(coalesce(nome, ''))) not between 1 and 80 then
    raise exception 'Informe o nome da empresa, com até 80 letras.';
  end if;
  if (select count(*) from public.ledgers where created_by = uid) >= 10 then
    raise exception 'Você já criou 10 empresas. Exclua alguma antes de criar outra.';
  end if;

  insert into public.ledgers (kind, name, tax_id, created_by)
  values ('company', btrim(nome), nullif(btrim(coalesce(cnpj, '')), ''), uid)
  returning id into novo;
  insert into public.ledger_members (owner_id, member_id, member_email)
  values (novo, uid, coalesce((select u.email from auth.users u where u.id = uid), ''));
  insert into public.accounts (user_id, name, type, color) values (novo, 'Conta da empresa', 'corrente', '#8C9690');
  insert into public.categories (user_id, name, kind, color, cost_group)
  select novo, c.name, c.kind, c.color, c.cost_group
  from (values
    ('Mercadorias e insumos',        'expense', '#E07A2E', 'suppliers'),
    ('Serviços contratados',         'expense', '#7A4FB0', 'suppliers'),
    ('Salários',                     'expense', '#2F6FB0', 'staff'),
    ('Encargos trabalhistas',        'expense', '#4B5BC8', 'staff'),
    ('Benefícios',                   'expense', '#3A8F8F', 'staff'),
    ('Impostos',                     'expense', '#C2412D', 'taxes'),
    ('Pró-labore',                   'expense', '#B87D00', 'owners'),
    ('Distribuição de lucros',       'expense', '#D9A21B', 'owners'),
    ('Aluguel',                      'expense', '#8A5A2B', 'other'),
    ('Energia, água e internet',     'expense', '#1F8A70', 'other'),
    ('Contabilidade',                'expense', '#6B7D2A', 'other'),
    ('Marketing',                    'expense', '#D2486B', 'other'),
    ('Software e assinaturas',       'expense', '#5A8AB0', 'other'),
    ('Equipamentos e manutenção',    'expense', '#9A4A3A', 'other'),
    ('Transporte e combustível',     'expense', '#B0507A', 'other'),
    ('Tarifas bancárias',            'expense', '#7A7A5A', 'other'),
    ('Empréstimos e financiamentos', 'expense', '#6B6B6B', 'other'),
    ('Outros custos',                'expense', '#8C9690', 'other'),
    ('Vendas',                       'income',  '#0E7A4F', null),
    ('Serviços prestados',           'income',  '#3E9B5F', null),
    ('Aporte dos sócios',            'income',  '#7A9A3A', null),
    ('Outras receitas',              'income',  '#8C9690', null)
  ) as c (name, kind, color, cost_group);
  return novo;
end;
$$;
revoke all on function public.criar_empresa(text, text) from public, anon;
grant execute on function public.criar_empresa(text, text) to authenticated;

-- Convite para o espaço informado; sem ele, para as finanças pessoais, como antes.
drop function public.criar_convite();
create function public.criar_convite(espaco uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alvo uuid := coalesce(espaco, auth.uid());
  codigo text;
begin
  if auth.uid() is null then
    raise exception 'Entre no app para convidar.';
  end if;
  if not public.pode_administrar(alvo) then
    raise exception 'Só quem criou a empresa pode convidar.';
  end if;
  delete from public.ledger_invites where owner_id = alvo and (expires_at < now() or used_at is not null);
  if (select count(*) from public.ledger_invites where owner_id = alvo) >= 5 then
    raise exception 'Você já tem 5 convites em aberto. Cancele algum antes de gerar outro.';
  end if;
  if (select count(*) from public.ledger_members where owner_id = alvo and member_id <> auth.uid()) >= 5 then
    raise exception 'Já há 5 pessoas com acesso.';
  end if;
  codigo := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.ledger_invites (owner_id, token_hash)
  values (alvo, encode(sha256(convert_to(codigo, 'UTF8')), 'hex'));
  return codigo;
end;
$$;

-- Mostra de quem é o convite antes de aceitar: primeiro nome da pessoa ou a empresa.
create or replace function public.ver_convite(codigo text)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  i public.ledger_invites%rowtype;
  l public.ledgers%rowtype;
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
  select * into l from public.ledgers where id = i.owner_id;
  if l.kind = 'company' then
    nome := l.name;
  else
    select split_part(coalesce(nullif(trim(p.full_name), ''), 'Alguém'), ' ', 1) into nome
    from public.profiles p where p.id = i.owner_id;
  end if;
  return json_build_object('dono', coalesce(nome, 'Alguém'), 'proprio', public.pode_administrar(i.owner_id), 'empresa', l.kind = 'company');
end;
$$;

create or replace function public.aceitar_convite(codigo text)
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
  if public.pode_administrar(i.owner_id) then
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

revoke all on function public.criar_convite(uuid) from public, anon, authenticated;
revoke all on function public.ver_convite(text) from public, anon, authenticated;
revoke all on function public.aceitar_convite(text) from public, anon, authenticated;
grant execute on function public.criar_convite(uuid) to authenticated;
grant execute on function public.ver_convite(text) to authenticated;
grant execute on function public.aceitar_convite(text) to authenticated;
