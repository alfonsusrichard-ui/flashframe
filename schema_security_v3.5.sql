-- Alfonstore V3.5: jalankan setelah schema_v10.sql dan migrasi sebelumnya.
-- Tidak menghapus data produk, pelanggan, pesanan, atau poin.
begin;
create table if not exists auth_sessions (
  id uuid primary key,
  principal text not null,
  role text not null check (role in ('admin','user')),
  user_id integer references users(id) on delete cascade,
  remember boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  idle_expires_at timestamptz not null,
  check ((role='admin' and user_id is null and remember=false) or (role='user' and user_id is not null))
);
create index if not exists auth_sessions_user_idx on auth_sessions(user_id);
create index if not exists auth_sessions_exp_idx on auth_sessions(expires_at);
create table if not exists auth_passkeys (
  credential_id text primary key,
  principal text not null,
  role text not null check (role in ('admin','user')),
  user_id integer references users(id) on delete cascade,
  public_key text not null,
  counter bigint not null default 0,
  transports jsonb not null default '[]',
  label text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  check ((role='admin' and user_id is null) or (role='user' and user_id is not null))
);
create index if not exists auth_passkeys_principal_idx on auth_passkeys(principal);
create table if not exists auth_challenges (
  id uuid primary key,
  role text not null check (role in ('admin','user')),
  purpose text not null check (purpose in ('register','login')),
  principal text,
  session_id uuid references auth_sessions(id) on delete cascade,
  challenge text not null,
  remember boolean not null default false,
  expires_at timestamptz not null default now()+interval '2 minutes'
);
create index if not exists auth_challenges_exp_idx on auth_challenges(expires_at);
commit;
