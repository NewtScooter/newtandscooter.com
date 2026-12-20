-- All timestamps are UTC. Addresses are normalized before insertion.
CREATE TABLE IF NOT EXISTS launch_subscribers (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  subscribed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
-- Short-lived, hashed client identifiers limit repeated requests without storing IPs.
CREATE TABLE IF NOT EXISTS launch_rate_limits (
  client_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  requests INTEGER NOT NULL
);
