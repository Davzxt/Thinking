-- Thinking: esquema do banco (Postgres 15+)
-- Rodar com: npm run db:migrate  (é idempotente)

create extension if not exists pgcrypto;

-- ───────────── Contas e sessões ─────────────
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  handle        text unique not null,
  name          text not null default '',
  bio           text not null default '',
  avatar_url    text,
  github_id     text unique,
  role          text not null default 'user' check (role in ('user','moderator','admin')),
  plan          text not null default 'free' check (plan in ('free','pro','team','school')),
  reputation    integer not null default 0,
  banned        boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists sessions (
  token_hash  text primary key,                     -- sha256 do token do cookie
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  user_agent  text,
  ip          text
);
create index if not exists sessions_user on sessions(user_id);



-- Limite de taxa simples (janela fixa) para rotas sensíveis
create table if not exists rate_limits (
  key         text primary key,
  window_start timestamptz not null,
  count       integer not null
);

-- ───────────── Datasets (só uso comercial) ─────────────
create table if not exists datasets (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  name          text not null,
  modality      text not null check (modality in ('text','code','image','audio','video','timeseries','multimodal')),
  description   text not null,
  license_spdx  text not null,
  license_url   text not null,
  source_url    text not null,
  attribution   text not null default '',
  size_label    text not null default '',
  languages     text[] not null default '{}',
  verified_at   date,
  verified_by   text,
  status        text not null default 'review' check (status in ('review','approved','rejected','private')),
  owner_id      uuid references users(id) on delete set null,  -- null = catálogo oficial
  storage_prefix text,                                          -- prefixo dos blocos no armazenamento
  created_at    timestamptz not null default now()
);

-- ───────────── Arquiteturas, forks e social ─────────────
create table if not exists architectures (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  owner_id      uuid not null references users(id) on delete cascade,
  name          text not null,
  description   text not null default '',
  modality      text not null default 'text',
  config        jsonb not null,
  params        bigint not null default 0,
  visibility    text not null default 'private' check (visibility in ('private','public')),
  forked_from   uuid references architectures(id) on delete set null,
  version       integer not null default 1,
  best_score    double precision,          -- melhor métrica (bpc / bits por dim), menor é melhor
  stars_count   integer not null default 0,
  forks_count   integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists arch_owner on architectures(owner_id);
create index if not exists arch_public on architectures(visibility, modality, best_score);

create table if not exists architecture_versions (
  arch_id    uuid not null references architectures(id) on delete cascade,
  version    integer not null,
  config     jsonb not null,
  note       text not null default '',
  created_at timestamptz not null default now(),
  primary key (arch_id, version)
);

create table if not exists stars (
  user_id  uuid not null references users(id) on delete cascade,
  arch_id  uuid not null references architectures(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, arch_id)
);

create table if not exists follows (
  follower_id uuid not null references users(id) on delete cascade,
  followee_id uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table if not exists comments (
  id         uuid primary key default gen_random_uuid(),
  arch_id    uuid not null references architectures(id) on delete cascade,
  author_id  uuid not null references users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 4000),
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_arch on comments(arch_id, created_at);

create table if not exists reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references users(id) on delete cascade,
  target_type text not null check (target_type in ('architecture','comment','user','dataset')),
  target_id   uuid not null,
  reason      text not null,
  status      text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at  timestamptz not null default now()
);

create table if not exists activity (
  id         bigserial primary key,
  actor_id   uuid not null references users(id) on delete cascade,
  kind       text not null,             -- created, forked, starred, trained, commented, challenge
  arch_id    uuid references architectures(id) on delete cascade,
  data       jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists activity_actor on activity(actor_id, created_at desc);
create index if not exists activity_time on activity(created_at desc);

create table if not exists challenges (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  title       text not null,
  description text not null,
  modality    text not null,
  dataset_slug text not null,
  max_params  bigint not null,
  prize       text not null default '',
  starts_at   timestamptz not null,
  ends_at     timestamptz not null
);

-- ───────────── Fila das VPS: conferência de treinos e geração ─────────────
create table if not exists workers (
  id            uuid primary key default gen_random_uuid(),
  name          text unique not null,
  token_hash    text not null,
  capabilities  jsonb not null default '{}',   -- {cpus:4, max_params:30000000}
  priority      integer not null default 0,     -- maior = preferido
  last_seen     timestamptz,
  enabled       boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists jobs (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('verify','infer','eval','rag','adapt')),
  user_id       uuid not null references users(id) on delete cascade,
  arch_id       uuid references architectures(id) on delete cascade,
  arch_version  integer,
  dataset_slug  text,
  params        jsonb not null default '{}',    -- passos, lr, lote, prompt...
  priority      integer not null default 0,
  status        text not null default 'queued' check (status in ('queued','running','done','failed','canceled')),
  worker_id     uuid references workers(id) on delete set null,
  claimed_at    timestamptz,
  heartbeat_at  timestamptz,
  started_at    timestamptz,
  finished_at   timestamptz,
  progress      real not null default 0,
  result        jsonb,
  error         text,
  attempts      integer not null default 0,
  challenge_id  uuid references challenges(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists jobs_queue on jobs(status, priority desc, created_at);
create index if not exists jobs_user on jobs(user_id, created_at desc);

create table if not exists job_metrics (
  job_id  uuid not null references jobs(id) on delete cascade,
  step    integer not null,
  loss    real,
  score   real,      -- bpc / bits por dim no conjunto de validação
  lr      real,
  tokens_per_s real,
  at      timestamptz not null default now(),
  primary key (job_id, step)
);

create table if not exists checkpoints (
  id          uuid primary key default gen_random_uuid(),
  arch_id     uuid not null references architectures(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  job_id      uuid references jobs(id) on delete set null,
  source      text not null default 'local' check (source = 'local'),
  storage_key text not null,
  sha256      text not null,
  step        integer not null,
  test_score  double precision,
  status      text not null default 'pending' check (status in ('pending','verified','rejected')),
  reject_reason text,
  created_at  timestamptz not null default now()
);

-- ───────────── Treino local: aparelhos, cota diária e leases ─────────────
create table if not exists devices (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  name         text not null,
  public_key   text not null unique,      -- Ed25519, base64url (32 bytes)
  hardware     jsonb not null default '{}',
  revoked      boolean not null default false,
  created_at   timestamptz not null default now(),
  last_seen    timestamptz
);

create table if not exists local_quota (
  user_id      uuid not null references users(id) on delete cascade,
  day          date not null,              -- dia em America/Sao_Paulo, pelo relógio do servidor
  seconds_used integer not null default 0 check (seconds_used >= 0 and seconds_used <= 3600),
  primary key (user_id, day)
);

create table if not exists local_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  device_id    uuid not null references devices(id) on delete cascade,
  arch_id      uuid not null references architectures(id) on delete cascade,
  arch_version integer not null,
  dataset_slug text not null,
  seed         bigint not null,
  trainer_version text not null,
  batch        integer not null default 16,
  lr           real not null default 0.003,
  train_shards integer not null default 1,
  status       text not null default 'active' check (status in ('active','closed','rejected')),
  created_at   timestamptz not null default now()
);

create table if not exists leases (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references local_sessions(id) on delete cascade,
  seq          integer not null,
  issued_at    timestamptz not null default now(),
  expires_at   timestamptz not null,
  seconds      integer not null,
  prev_log_hash text not null,             -- hash do registro encadeado recebido na renovação
  log          jsonb not null default '[]',
  unique (session_id, seq)
);

-- ───────────── Auditoria ─────────────
create table if not exists audit_log (
  id         bigserial primary key,
  actor_id   uuid,
  action     text not null,
  target     text,
  data       jsonb not null default '{}',
  ip         text,
  created_at timestamptz not null default now()
);
-- O log de auditoria só aceita inserções
create or replace function audit_log_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit_log é somente inserção'; end $$;
drop trigger if exists audit_log_no_update on audit_log;
create trigger audit_log_no_update before update or delete on audit_log
  for each row execute function audit_log_immutable();

-- Códigos de pareamento do app de treino local (válidos por 10 minutos)
create table if not exists pair_codes (
  code_hash  text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used       boolean not null default false
);

-- Colunas acrescentadas depois da primeira versão (idempotente)
alter table checkpoints add column if not exists arch_version integer not null default 1;
alter table local_sessions add column if not exists parent_key text;
alter table datasets add column if not exists benchmark boolean not null default false;
alter table users add column if not exists password_hash text;

-- ───────────── Cérebros: criações, curtidas, comentários e recordes ─────────────
create table if not exists brains (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  owner_id      uuid not null references users(id) on delete cascade,
  kind          text not null,
  world         text not null default '',           -- em qual mundo o cérebro foi treinado
  name          text not null,
  description   text not null default '',
  data          jsonb not null,
  size          integer not null default 0,         -- tamanho calculado pelo servidor (menor é melhor)
  neurons       integer not null default 0,
  links         integer not null default 0,
  score         real,                               -- nota da prova feita pelo servidor, de 0 a 1
  visibility    text not null default 'private' check (visibility in ('private','public')),
  remixable     boolean not null default true,
  forked_from   uuid references brains(id) on delete set null,
  likes_count   integer not null default 0,
  remixes_count integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists brains_owner on brains(owner_id, updated_at desc);
create index if not exists brains_public on brains(visibility, created_at desc);
create index if not exists brains_parent on brains(forked_from);

create table if not exists brain_likes (
  user_id    uuid not null references users(id) on delete cascade,
  brain_id   uuid not null references brains(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, brain_id)
);
create index if not exists brain_likes_brain on brain_likes(brain_id, created_at desc);

create table if not exists brain_comments (
  id         uuid primary key default gen_random_uuid(),
  brain_id   uuid not null references brains(id) on delete cascade,
  author_id  uuid not null references users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists brain_comments_brain on brain_comments(brain_id, created_at);

-- board: 'dia:2026-12-29' (desafio do dia) ou 'mundo:labirinto' (recorde de sempre)
create table if not exists brain_records (
  board      text not null,
  user_id    uuid not null references users(id) on delete cascade,
  data       jsonb not null,
  size       integer not null,
  neurons    integer not null,
  links      integer not null,
  score      real not null,
  created_at timestamptz not null default now(),
  primary key (board, user_id)
);
create index if not exists brain_records_rank on brain_records(board, size, created_at);
create index if not exists brain_records_user on brain_records(user_id);

alter table brains drop constraint if exists brains_kind_check;
alter table brains add constraint brains_kind_check check (kind in ('cerebro','vida','mundo','llm'));

-- Texto secreto de cada conjunto, usado para conferir as LLMs (baixado do Hugging Face pelo servidor)
create table if not exists llm_provas (
  ds         text primary key,
  texto      text not null,
  criado_em  timestamptz not null default now()
);

alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('architecture','comment','user','dataset','brain','brain_comment'));
