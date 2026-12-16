CREATE TABLE IF NOT EXISTS contact_messages (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 email TEXT NOT NULL,
 subject TEXT,
 message TEXT NOT NULL,
 page_url TEXT,
 status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS contact_messages_created_at ON contact_messages(created_at);
