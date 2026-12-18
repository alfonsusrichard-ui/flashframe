begin;
alter table orders add column if not exists earn_step integer not null default 10000 check (earn_step >= 1000);
alter table orders add column if not exists point_value integer not null default 100 check (point_value >= 1);
alter table promos add column if not exists member_only boolean not null default false;
commit;
