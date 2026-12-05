-- Esquema para migrar a persistência para Supabase/Postgres.
-- O servidor continua sendo o único a escrever (service role no servidor, nunca no navegador).

create table if not exists public.content (
  collection text primary key check (collection in ('destinations','stays','packages','services','testimonials','promotions','places','settings')),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  protocolo text unique not null,
  status text not null default 'novo' check (status in ('novo','em-atendimento','cotacao-enviada','fechado','perdido')),
  nome text not null check (char_length(nome) between 2 and 120),
  email text,
  whatsapp text,
  servico text not null check (servico in ('voo','hotel','combo','pacote','outro')),
  origem text, destino text, ida date, volta date,
  adultos int not null default 1 check (adultos between 1 and 50),
  criancas int not null default 0 check (criancas between 0 and 50),
  orcamento text, mensagem text, planejamento jsonb, nota text default '',
  consentimento_em timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  constraint contato_obrigatorio check (coalesce(email,'') <> '' or coalesce(whatsapp,'') <> '')
);
create index if not exists quotes_created_idx on public.quotes (created_at desc);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.content enable row level security;
alter table public.quotes  enable row level security;
alter table public.admins  enable row level security;

-- Conteúdo: leitura pública; escrita só para administradores.
create policy content_read on public.content for select using (true);
create policy content_write on public.content for all
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Solicitações: ninguém lê ou escreve pelo navegador anônimo; só administradores.
-- Inserções públicas passam pelo servidor (service role), que valida e limita envios.
create policy quotes_admin on public.quotes for all
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

create policy admins_self on public.admins for select using (user_id = auth.uid());

-- Retenção (LGPD): agende diariamente (pg_cron) ajustando o prazo.
-- delete from public.quotes where created_at < now() - interval '365 days';
