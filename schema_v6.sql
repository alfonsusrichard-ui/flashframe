create table if not exists password_resets(id serial primary key, user_id int not null, token_hash text not null, expires_at timestamptz not null, used boolean default false);
create index if not exists password_resets_hash on password_resets(token_hash);
create table if not exists reviews(
 id serial primary key, order_id text unique not null, name text, product text,
 rating int default 5, text text, approved boolean default false, created_at timestamptz default now());
create table if not exists promos(
 id serial primary key, code text unique not null, kind text default 'percent', value int default 0,
 min_amount int default 0, max_uses int, starts_at date, ends_at date, active boolean default true);
alter table orders add column if not exists promo_code text;
alter table orders add column if not exists discount int default 0;
