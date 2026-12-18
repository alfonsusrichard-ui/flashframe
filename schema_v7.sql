alter table products add column if not exists kind text default 'app';            -- 'app' (aplikasi/layanan) atau 'topup' (top up game)
alter table products add column if not exists extra_fields jsonb default '[]';    -- data akun yang diminta, mis. ["User ID","Zone ID"]
alter table orders add column if not exists account_info text;                    -- data akun game yang diisi pembeli
