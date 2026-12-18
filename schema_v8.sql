begin;
alter table users add column if not exists username text;
alter table users add column if not exists avatar text;
create unique index if not exists users_username_unique on users(lower(username));
alter table orders add column if not exists points_used integer not null default 0;
alter table orders add column if not exists loyalty_eligible boolean not null default false;
create index if not exists orders_loyalty_user on orders(user_id) where loyalty_eligible;
commit;
