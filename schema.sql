create table if not exists products(
 id serial primary key, name text not null, badge text default '', color text default '#FF791F', letter text default '★',
 available boolean default true, description text default '', features jsonb default '[]', activation text default '',
 plans jsonb default '[]', sort int default 0);
create table if not exists orders(
 id text primary key, product_name text, plan text, amount int, customer_name text, customer_wa text,
 status text default 'pending', created_at timestamptz default now(), paid_at timestamptz);
create table if not exists testimonials(
 id serial primary key, name text, product text, rating int default 5, text text);
create table if not exists settings(key text primary key, value jsonb);
insert into settings values
 ('banner','"Promo Spesial Bulan Ini!"'),('wa','"6281234567890"'),
 ('pay','[{"n":"QRIS","on":true},{"n":"Transfer Bank","on":true},{"n":"E-Wallet","on":true}]')
 on conflict do nothing;
insert into products(name,badge,color,letter,description,features,activation,plans,sort) values
('YouTube Premium','BEST SELLER','#E62117','▶','Nonton video tanpa iklan, bisa diputar di latar belakang dan unduh offline.','["Bebas iklan","Background play","Unduh video","YouTube Music"]','Aktivasi sesuai ketentuan resmi YouTube. Detail diberikan admin saat pemesanan.','[{"d":"1 Bulan","p":25000},{"d":"3 Bulan","p":65000}]',1),
('Canva Pro','PROMO','#7D2AE8','C','Akses template, elemen, dan fitur desain premium untuk semua kebutuhan kontenmu.','["Template premium","Background remover","Brand kit","Magic Resize"]','Aktivasi melalui undangan resmi tim Canva ke email kamu.','[{"d":"1 Bulan","p":15000},{"d":"1 Tahun","p":120000}]',2),
('Spotify Premium','POPULAR','#1DB954','♪','Dengarkan musik favoritmu tanpa iklan dengan kualitas suara terbaik.','["Tanpa iklan","Mode offline","Skip tanpa batas","Kualitas tinggi"]','Aktivasi sesuai ketentuan resmi Spotify. Detail diberikan admin.','[{"d":"1 Bulan","p":20000},{"d":"3 Bulan","p":55000}]',3);
