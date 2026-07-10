-- Ember schema — minimal chat persistence.
-- Applied by db/migrate.mjs (idempotent). Neon Postgres.

CREATE TABLE IF NOT EXISTS rooms (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id     BIGINT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pagination + hot-route incremental fold both walk messages by id.
CREATE INDEX IF NOT EXISTS messages_room_id_id_idx ON messages (room_id, id);
CREATE INDEX IF NOT EXISTS messages_id_idx ON messages (id);
