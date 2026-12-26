-- OpenWorkOrders. DDL only: rows the app needs are created by the server on
-- first use, and sample data lives in demo/seed.sql.

-- One row. company: this company's name, so the reader can tell it from its
-- customers. language: the language of the app and of the tablet.
-- timezone: IANA name that decides when "today" starts; empty follows the
-- device that asks. reading_notes: what is particular about this company's
-- order sheets, given to the AI that reads them. floor_token: the secret in
-- the tablet link; NULL means the link is off.
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  company TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'it')),
  timezone TEXT NOT NULL DEFAULT '',
  reading_notes TEXT NOT NULL DEFAULT '',
  floor_token TEXT,
  floor_token_at TEXT
);

-- An order to make. our_number is the company's own number for it (the one its
-- ERP printed); it is unique when present, so the same sheet never becomes two
-- orders. customer_number is the customer's purchase order number.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  customer TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  our_number TEXT NOT NULL DEFAULT '',
  customer_number TEXT NOT NULL DEFAULT '',
  due_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  closing_note TEXT NOT NULL DEFAULT '',
  sheet_key TEXT,
  sheet_name TEXT,
  sheet_type TEXT,
  sheet_size INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  started_at TEXT,
  completed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_our_number ON orders (our_number) WHERE our_number <> '';
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status, due_date);
CREATE INDEX IF NOT EXISTS idx_orders_completed ON orders (completed_at);

-- What the order is made of. due_date only when this item ships on a different
-- day from the rest of the order. before_done: the count it had when it was
-- finished, put back if someone takes that back.
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  code TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  quantity REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  done_quantity REAL NOT NULL DEFAULT 0,
  before_done REAL,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done'))
);
CREATE INDEX IF NOT EXISTS idx_items_order ON items (order_id, position);

-- What happened to an order, newest last. actor is a person's name, "agent" or
-- "floor" (the tablet has no sign-in). detail is JSON.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  actor TEXT NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_events_order ON events (order_id, id);
