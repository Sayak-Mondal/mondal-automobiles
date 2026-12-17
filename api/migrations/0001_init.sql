-- Mondal Automobiles backend: first schema.
-- Times are ISO-8601 UTC strings, the same format as JavaScript's Date.toISOString().

-- People who can sign in: the family (admin) and, later, partner vendors (vendor).
CREATE TABLE users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name        TEXT    NOT NULL DEFAULT '',
  phone       TEXT    NOT NULL DEFAULT '',
  role        TEXT    NOT NULL CHECK (role IN ('admin', 'vendor')),
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One-time sign-in codes sent by email. Only a hash of the code is stored.
CREATE TABLE login_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT    NOT NULL COLLATE NOCASE,
  code_hash   TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  used_at     TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX login_codes_by_email ON login_codes (email, created_at);

-- Signed-in devices (the admin website now, the phone apps later). Only a hash of the token is stored.
CREATE TABLE sessions (
  token_hash    TEXT    PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at    TEXT    NOT NULL,
  expires_at    TEXT    NOT NULL,
  last_seen_at  TEXT    NOT NULL,
  user_agent    TEXT    NOT NULL DEFAULT ''
);
CREATE INDEX sessions_by_user ON sessions (user_id);

-- Service requests from the website (and later the apps).
CREATE TABLE bookings (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ref          TEXT    NOT NULL UNIQUE,
  name         TEXT    NOT NULL,
  phone        TEXT    NOT NULL,
  vehicle      TEXT    NOT NULL,
  service      TEXT    NOT NULL,
  status       TEXT    NOT NULL DEFAULT 'new'
               CHECK (status IN ('new', 'confirmed', 'assigned', 'in_progress', 'completed', 'cancelled')),
  assigned_to  INTEGER REFERENCES users (id),
  notes        TEXT    NOT NULL DEFAULT '',
  source       TEXT    NOT NULL DEFAULT 'website',
  ip_hash      TEXT,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL
);
CREATE INDEX bookings_by_status ON bookings (status, created_at);
CREATE INDEX bookings_by_assignee ON bookings (assigned_to, status);
CREATE INDEX bookings_by_ip ON bookings (ip_hash, created_at);

-- History of every change to a booking: who did what, and when.
CREATE TABLE booking_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id  INTEGER NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  actor_id    INTEGER REFERENCES users (id),
  type        TEXT    NOT NULL CHECK (type IN ('created', 'status', 'note', 'assigned')),
  detail      TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL
);
CREATE INDEX booking_events_by_booking ON booking_events (booking_id, created_at);
