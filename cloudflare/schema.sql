-- OVO Cloud Push · D1 schema
-- 这个库只保存推送订阅、主动消息和简单设置，不保存聊天记录。

CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  enabled        INTEGER NOT NULL DEFAULT 1,
  partner_name   TEXT NOT NULL DEFAULT '梦角',
  timezone       TEXT NOT NULL DEFAULT 'Asia/Shanghai',
  app_url        TEXT NOT NULL DEFAULT '',
  min_interval   INTEGER NOT NULL DEFAULT 7200,
  max_interval   INTEGER NOT NULL DEFAULT 18000,
  quiet_start    INTEGER NOT NULL DEFAULT 1380,
  quiet_end      INTEGER NOT NULL DEFAULT 480,
  quiet_enabled  INTEGER NOT NULL DEFAULT 1,
  send_chance    INTEGER NOT NULL DEFAULT 100,
  auto_reply_enabled INTEGER NOT NULL DEFAULT 0,
  auto_reply_text TEXT NOT NULL DEFAULT '我在忙，稍后回复你。',
  pool_json      TEXT NOT NULL DEFAULT '[]',
  next_at        INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id          TEXT PRIMARY KEY,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  label       TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  text        TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  pushed_at   INTEGER NOT NULL DEFAULT 0,
  read_at     INTEGER NOT NULL DEFAULT 0,
  direction   TEXT NOT NULL DEFAULT 'peer',
  auto_reply  INTEGER NOT NULL DEFAULT 0,
  reply_to    INTEGER NOT NULL DEFAULT 0,
  auto_replied INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_devices_endpoint ON devices(endpoint);

-- v128：本机保活心跳。Worker 用它知道最后一次看到页面的时间。
CREATE TABLE IF NOT EXISTS client_state (
  id          TEXT PRIMARY KEY,
  last_seen   INTEGER NOT NULL DEFAULT 0,
  local_alive INTEGER NOT NULL DEFAULT 0,
  visible     INTEGER NOT NULL DEFAULT 0,
  mode        TEXT NOT NULL DEFAULT '',
  device_id   TEXT NOT NULL DEFAULT '',
  updated_at  INTEGER NOT NULL DEFAULT 0
);

-- v128：云端代答的取消开关。本机回复了就把它标成 canceled，延迟任务看到后不再发。
CREATE TABLE IF NOT EXISTS reply_turns (
  id          TEXT PRIMARY KEY,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reply_turns_created ON reply_turns(created_at);

INSERT INTO users (id, enabled, next_at, created_at, updated_at)
VALUES ('owner', 0, 0, unixepoch(), unixepoch())
ON CONFLICT(id) DO NOTHING;
