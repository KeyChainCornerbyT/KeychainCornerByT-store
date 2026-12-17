CREATE TABLE products (
 id TEXT PRIMARY KEY NOT NULL, sku TEXT UNIQUE NOT NULL COLLATE NOCASE, name TEXT NOT NULL,
 description TEXT NOT NULL, style TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0),
 stock INTEGER NOT NULL CHECK(stock>=0), low INTEGER NOT NULL, archived INTEGER NOT NULL,
 photos TEXT NOT NULL, revision INTEGER DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE orders (
 id TEXT PRIMARY KEY NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
 lines TEXT NOT NULL, subtotal INTEGER NOT NULL, shipping INTEGER NOT NULL, tax INTEGER, total INTEGER,
 provider TEXT NOT NULL, session TEXT UNIQUE, buyer TEXT
);
--> statement-breakpoint
CREATE INDEX pending ON orders(state, expires);
--> statement-breakpoint
CREATE TABLE auth (identity TEXT PRIMARY KEY NOT NULL, tries INTEGER NOT NULL, since INTEGER NOT NULL, used INTEGER NOT NULL, session_id TEXT);
--> statement-breakpoint
CREATE TABLE images (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE initialized (id INTEGER PRIMARY KEY);

