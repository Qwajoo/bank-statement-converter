CREATE TABLE IF NOT EXISTS pancake_orders (id TEXT PRIMARY KEY,user_id TEXT NOT NULL,offer_id TEXT NOT NULL,session_id TEXT,status TEXT NOT NULL DEFAULT 'pending',created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pancake_events (id TEXT PRIMARY KEY,order_id TEXT NOT NULL,created_at TEXT NOT NULL);
