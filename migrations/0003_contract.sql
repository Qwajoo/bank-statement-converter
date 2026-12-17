ALTER TABLE sessions ADD COLUMN csrf_token TEXT;
CREATE TABLE IF NOT EXISTS bsc_subscriptions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, tier TEXT NOT NULL, status TEXT NOT NULL, period_start TEXT NOT NULL, period_end TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bsc_reservations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, action TEXT NOT NULL, idempotency_key TEXT NOT NULL, pages INTEGER NOT NULL, status TEXT NOT NULL, period_start TEXT NOT NULL, expires_at TEXT NOT NULL, UNIQUE(user_id,idempotency_key));
CREATE TABLE IF NOT EXISTS bsc_webhooks (id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
