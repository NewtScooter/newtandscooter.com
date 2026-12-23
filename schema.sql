-- Florilegium notify-at-launch signups (Cloudflare D1).
-- Run once in the D1 console for the florilegium-notify database.
-- The Pages Function also creates this table if missing, so running
-- this is a belt-and-suspenders step, not a hard requirement.

CREATE TABLE IF NOT EXISTS notify_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- View the list:
--   SELECT email, source, created_at FROM notify_signups ORDER BY created_at;
