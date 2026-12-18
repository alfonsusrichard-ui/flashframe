BEGIN;
CREATE TABLE IF NOT EXISTS chat_threads (user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, closed boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS chat_messages (id bigserial PRIMARY KEY, user_id integer NOT NULL REFERENCES chat_threads(user_id) ON DELETE CASCADE, sender text NOT NULL CHECK(sender IN ('user','admin')), body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 2000), created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz);
CREATE INDEX IF NOT EXISTS chat_messages_thread_idx ON chat_messages(user_id,id DESC);
CREATE INDEX IF NOT EXISTS chat_messages_unread_idx ON chat_messages(user_id,sender) WHERE read_at IS NULL;
COMMIT;
