-- v175 联机（双人私聊）表。和主站 users/messages 完全隔离，不影响萧逸单用户逻辑。
CREATE TABLE IF NOT EXISTS dm_rooms (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_dm_rooms_owner ON dm_rooms(owner_id);

CREATE TABLE IF NOT EXISTS dm_members (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  role TEXT NOT NULL,
  name TEXT,
  note TEXT,
  avatar TEXT,
  token_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dm_members_room ON dm_members(room_id);
CREATE INDEX IF NOT EXISTS idx_dm_members_token ON dm_members(token_hash);

CREATE TABLE IF NOT EXISTS dm_invites (
  code TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER NOT NULL DEFAULT 0,
  used_by TEXT
);

CREATE TABLE IF NOT EXISTS dm_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read_at INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_dm_messages_client ON dm_messages(room_id, sender_id, client_id);
CREATE INDEX IF NOT EXISTS idx_dm_messages_room_id ON dm_messages(room_id, id);

CREATE TABLE IF NOT EXISTS dm_devices (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dm_devices_member ON dm_devices(member_id);
