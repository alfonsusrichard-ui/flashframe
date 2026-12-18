alter table orders add column if not exists method text default 'midtrans';   -- 'manual' atau 'midtrans'
alter table orders add column if not exists unique_code int;
insert into settings values ('paymode','"manual"') on conflict do nothing;      -- mulai dengan pembayaran manual
