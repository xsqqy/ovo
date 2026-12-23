-- v133：主动发送概率（0–100；100 = 每次都发，0 = 云端不主动发）
ALTER TABLE users ADD COLUMN send_chance INTEGER NOT NULL DEFAULT 100;
