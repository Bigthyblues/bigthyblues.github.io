CREATE TABLE IF NOT EXISTS christmas_gifts (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  color TEXT NOT NULL,
  sender TEXT NOT NULL,
  received INTEGER NOT NULL,
  opened INTEGER
);
CREATE INDEX IF NOT EXISTS gift_rate ON christmas_gifts(sender, received);
