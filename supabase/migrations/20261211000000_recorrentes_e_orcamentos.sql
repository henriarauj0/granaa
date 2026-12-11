-- Lançamentos recorrentes (contas fixas, assinaturas, salário) e limite mensal
-- por categoria.
--
-- Recorrentes: o app cria o lançamento de cada mês quando chega o dia, com
-- import_id 'rec:<id>:<AAAA-MM>'. O índice único (user_id, import_id) da tabela
-- de lançamentos impede duplicar o mesmo mês, mesmo com dois aparelhos abertos.
-- last_generated_month guarda até que mês já foi criado: se a pessoa apagar o
-- lançamento de um mês, ele não volta.

create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  description text not null check (char_length(description) between 1 and 140),
  amount numeric(14, 2) not null check (amount > 0),
  day_of_month smallint not null check (day_of_month between 1 and 31),
  category_id uuid,
  account_id uuid,
  card_id uuid,
  -- primeiro e último mês (dia 1); sem último mês, repete até ser desligado
  start_month date not null check (extract(day from start_month) = 1),
  end_month date check (end_month is null or (extract(day from end_month) = 1 and end_month >= start_month)),
  last_generated_month date check (last_generated_month is null or extract(day from last_generated_month) = 1),
  active boolean not null default true,
  notes text check (char_length(notes) <= 280),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  -- sai de uma conta ou de um cartão; receita só em conta
  constraint recurring_source check ((account_id is not null) <> (card_id is not null)),
  constraint recurring_income_account check (kind = 'expense' or card_id is null),
  -- chaves compostas: só contas, cartões e categorias do próprio dono
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (card_id, user_id) references public.credit_cards (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id)
);

create index recurring_transactions_user_idx on public.recurring_transactions (user_id);

create table public.category_budgets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, category_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

alter table public.recurring_transactions enable row level security;
alter table public.category_budgets enable row level security;

create policy "recorrentes próprios" on public.recurring_transactions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "orçamentos próprios" on public.category_budgets
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.recurring_transactions, public.category_budgets from anon;
grant select, insert, update, delete on public.recurring_transactions, public.category_budgets to authenticated;
