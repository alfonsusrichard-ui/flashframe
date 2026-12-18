create table if not exists media(id serial primary key, mime text not null, data text not null, created_at timestamptz default now());
create table if not exists banners(
 id serial primary key, title text default '', subtitle text default '', link text default '',
 image_id int, starts_at date, ends_at date, active boolean default true, sort int default 0);
