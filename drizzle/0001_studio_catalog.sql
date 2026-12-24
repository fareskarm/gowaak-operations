CREATE TABLE studio_categories (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, parent_id TEXT, updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE studio_templates (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, category_id TEXT NOT NULL, filename TEXT NOT NULL, size INTEGER NOT NULL, parts INTEGER NOT NULL, status TEXT NOT NULL, target TEXT, creator TEXT NOT NULL, replaces TEXT, updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX studio_templates_status ON studio_templates(status,updated);
