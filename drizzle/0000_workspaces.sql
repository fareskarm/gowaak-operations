CREATE TABLE IF NOT EXISTS roles (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL UNIQUE, permissions TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS members (email TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, role_id TEXT NOT NULL REFERENCES roles(id), active INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, creator TEXT NOT NULL, people TEXT NOT NULL, updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY NOT NULL, room_id TEXT NOT NULL REFERENCES rooms(id), author TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, sent INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS messages_room_sent ON messages(room_id,sent);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS meetings (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, creator TEXT NOT NULL, people TEXT NOT NULL, starts TEXT NOT NULL, duration INTEGER NOT NULL, href TEXT NOT NULL, note TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS user_preferences (email TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
