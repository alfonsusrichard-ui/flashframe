alter table products add column if not exists stock int;            -- kosong (null) = stok tak terbatas
alter table products add column if not exists need_email boolean default false;
alter table orders add column if not exists product_id int;
alter table orders add column if not exists customer_email text;
