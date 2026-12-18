BEGIN;
CREATE TABLE IF NOT EXISTS push_devices (id bigserial PRIMARY KEY, owner text NOT NULL, endpoint text UNIQUE NOT NULL, subscription jsonb NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS chat_notifications (id bigserial PRIMARY KEY, owner text NOT NULL, title text NOT NULL, url text NOT NULL, created_at timestamptz DEFAULT now(), read_at timestamptz);
CREATE INDEX IF NOT EXISTS chat_notifications_owner_idx ON chat_notifications(owner,id DESC);
COMMIT;
