CREATE TABLE operations (
  kind TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(kind,id)
);
--> statement-breakpoint
CREATE TABLE operations_revision (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL CHECK(revision>=0));
--> statement-breakpoint
CREATE TABLE integration_settings (id INTEGER PRIMARY KEY CHECK(id=1), api_key TEXT NOT NULL, webhook_secret TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE order_sync_queue (uuid TEXT PRIMARY KEY, status TEXT NOT NULL, token TEXT NOT NULL, lease INTEGER NOT NULL DEFAULT 0);
