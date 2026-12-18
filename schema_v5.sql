create table if not exists users(
 id serial primary key, email text unique not null, name text not null, wa text,
 pass_hash text not null, created_at timestamptz default now());
alter table orders add column if not exists user_id int;
create table if not exists login_attempts(id serial primary key, k text not null, at timestamptz default now());
create index if not exists login_attempts_k on login_attempts(k, at);
insert into settings values ('maintenance','{"on":false,"msg":""}') on conflict do nothing;
