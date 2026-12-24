/* OVO DM v175 —— 双人联机后端
   和主 Worker 共用一个 D1，但只碰 dm_* 表，完全不影响萧逸的单用户逻辑。 */

import { send } from 'send-push';

const OWNER_ID = 'owner';
const MAX_BODY = 720 * 1024;
const MAX_TEXT = 2000;
const MAX_NAME = 24;
const MAX_NOTE = 80;
const MAX_AVATAR = 220 * 1024;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Ovo-Token,X-Ovo-Dm-Token',
  'Access-Control-Max-Age': '86400'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS
    }
  });
}

function nowSec() {
  return Math.floor(Date.now() / 1000);
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashToken(token) {
  const data = new TextEncoder().encode(String(token));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function readBody(request, max = MAX_BODY) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > max) throw new Error('body_too_large');
  const raw = await request.text();
  if (raw.length > max) throw new Error('body_too_large');
  if (!raw) return {};
  return JSON.parse(raw);
}

function safeText(value, max = MAX_TEXT) {
  return String(value == null ? '' : value).slice(0, max);
}

function safeJson(value) {
  try {
    return JSON.parse(value || '{}') || {};
  } catch (e) {
    return {};
  }
}

function vapid(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || 'mailto:ovo-push@users.noreply.github.com'
  };
}

function parseSubscription(input) {
  if (!input || typeof input !== 'object') return null;
  const endpoint = String(input.endpoint || '').trim();
  const keys = input.keys || {};
  const p256dh = String(keys.p256dh || '').trim();
  const auth = String(keys.auth || '').trim();
  if (!/^https:\/\//i.test(endpoint) || !p256dh || !auth) return null;
  return { endpoint: endpoint.slice(0, 500), keys: { p256dh, auth } };
}

async function ensureOwnerRoom(env) {
  const now = nowSec();
  let room = await env.DB.prepare('SELECT * FROM dm_rooms WHERE owner_id = ?').bind(OWNER_ID).first();
  if (!room) {
    const id = 'room_' + randomHex(10);
    await env.DB.prepare(
      'INSERT INTO dm_rooms (id, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING'
    ).bind(id, OWNER_ID, now, now).run();
    room = await env.DB.prepare('SELECT * FROM dm_rooms WHERE id = ?').bind(id).first();
  }
  await env.DB.prepare(
    `INSERT INTO dm_members (id, room_id, role, name, note, avatar, token_hash, created_at, updated_at)
     VALUES (?, ?, 'owner', 'Ovo', '在等你消息', '', '', ?, ?)
     ON CONFLICT(id) DO NOTHING`
  ).bind(OWNER_ID, room.id, now, now).run();
  return room;
}

async function findFriend(env, roomId) {
  return env.DB.prepare("SELECT * FROM dm_members WHERE room_id = ? AND role = 'friend' LIMIT 1").bind(roomId).first();
}

async function findOwnerMember(env, roomId) {
  return env.DB.prepare("SELECT * FROM dm_members WHERE room_id = ? AND role = 'owner' LIMIT 1").bind(roomId).first();
}

async function authMember(env, request) {
  const accessToken = request.headers.get('x-ovo-token') || '';
  if (env.ACCESS_TOKEN && accessToken && accessToken === env.ACCESS_TOKEN) {
    const room = await ensureOwnerRoom(env);
    const member = await findOwnerMember(env, room.id);
    return { room, member };
  }
  const dmToken = request.headers.get('x-ovo-dm-token') || '';
  if (!dmToken) return null;
  const hash = await hashToken(dmToken);
  const member = await env.DB.prepare('SELECT * FROM dm_members WHERE token_hash = ? LIMIT 1').bind(hash).first();
  if (!member) return null;
  const room = await env.DB.prepare('SELECT * FROM dm_rooms WHERE id = ?').bind(member.room_id).first();
  if (!room) return null;
  return { room, member };
}

function memberView(row) {
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    name: row.name || (row.role === 'owner' ? 'Ovo' : '好友'),
    note: row.note || '',
    avatar: row.avatar || ''
  };
}

async function roomState(env, room, member) {
  const friend = await findFriend(env, room.id);
  const owner = await findOwnerMember(env, room.id);
  const self = member.role === 'owner' ? owner : friend;
  const peer = member.role === 'owner' ? friend : owner;
  const maxRow = await env.DB.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM dm_messages WHERE room_id = ?').bind(room.id).first();
  const unread = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM dm_messages WHERE room_id = ? AND sender_id != ? AND read_at = 0'
  ).bind(room.id, member.id).first();
  return {
    ok: true,
    roomId: room.id,
    sessionId: 'dm_' + room.id,
    paired: !!friend,
    self: memberView(self),
    peer: memberView(peer),
    maxId: Number(maxRow && maxRow.maxId || 0),
    unread: Number(unread && unread.n || 0)
  };
}

function inviteUrl(env, code, body) {
  let base = safeText((body && body.appUrl) || env.APP_URL || 'https://ovo-private.pages.dev', 300);
  if (!/^https:\/\//i.test(base)) base = 'https://ovo-private.pages.dev';
  try {
    const u = new URL(base);
    u.hash = '';
    u.search = '';
    u.searchParams.set('dm', code);
    const worker = safeText(body && body.workerUrl, 300);
    if (/^https:\/\//i.test(worker)) u.searchParams.set('w', worker.replace(/\/+$/, ''));
    return u.toString();
  } catch (e) {
    return 'https://ovo-private.pages.dev/index.html?dm=' + encodeURIComponent(code);
  }
}

async function createInvite(env, room, body) {
  const friend = await findFriend(env, room.id);
  if (friend) return json({ ok: false, error: 'already_paired' }, 409);
  const now = nowSec();
  await env.DB.prepare('DELETE FROM dm_invites WHERE room_id = ? AND (used_at > 0 OR expires_at < ?)').bind(room.id, now).run();
  let code = '';
  for (let i = 0; i < 12; i += 1) {
    code = String(Math.floor(100000 + Math.random() * 900000));
    const exists = await env.DB.prepare('SELECT code FROM dm_invites WHERE code = ?').bind(code).first();
    if (!exists) break;
    code = '';
  }
  if (!code) return json({ ok: false, error: 'code_busy' }, 503);
  const expires = now + 10 * 60;
  await env.DB.prepare(
    'INSERT INTO dm_invites (code, room_id, created_at, expires_at, used_at, used_by) VALUES (?, ?, ?, ?, 0, ?)'
  ).bind(code, room.id, now, expires, '').run();
  return json({ ok: true, code, expiresAt: expires, url: inviteUrl(env, code, body), roomId: room.id });
}

async function pair(env, body) {
  const code = safeText(body.code, 12).replace(/[^0-9]/g, '');
  if (code.length !== 6) return json({ ok: false, error: 'invalid_code' }, 400);
  const now = nowSec();
  const invite = await env.DB.prepare('SELECT * FROM dm_invites WHERE code = ?').bind(code).first();
  if (!invite) return json({ ok: false, error: 'code_not_found' }, 404);
  if (Number(invite.used_at) > 0) return json({ ok: false, error: 'code_used' }, 409);
  if (Number(invite.expires_at) < now) return json({ ok: false, error: 'code_expired' }, 410);
  const room = await env.DB.prepare('SELECT * FROM dm_rooms WHERE id = ?').bind(invite.room_id).first();
  if (!room) return json({ ok: false, error: 'room_not_found' }, 404);
  const existing = await findFriend(env, room.id);
  if (existing) return json({ ok: false, error: 'already_paired' }, 409);

  const token = randomHex(24);
  const tokenHash = await hashToken(token);
  const id = 'friend_' + randomHex(8);
  const name = safeText(body.name || '好友', MAX_NAME).trim() || '好友';
  const note = safeText(body.note || '', MAX_NOTE);
  const avatar = safeText(body.avatar || '', MAX_AVATAR);
  await env.DB.prepare(
    `INSERT INTO dm_members (id, room_id, role, name, note, avatar, token_hash, created_at, updated_at)
     VALUES (?, ?, 'friend', ?, ?, ?, ?, ?, ?)`
  ).bind(id, room.id, name, note, avatar, tokenHash, now, now).run();
  await env.DB.prepare('UPDATE dm_invites SET used_at = ?, used_by = ? WHERE code = ?').bind(now, id, code).run();
  const owner = await findOwnerMember(env, room.id);
  return json({
    ok: true,
    token,
    roomId: room.id,
    sessionId: 'dm_' + room.id,
    self: memberView({ id, role: 'friend', name, note, avatar }),
    peer: memberView(owner)
  });
}

async function pushDM(env, memberId, payload) {
  const keys = vapid(env);
  if (!keys) return { sent: 0, failed: 0 };
  const { results } = await env.DB.prepare(
    'SELECT endpoint, p256dh, auth FROM dm_devices WHERE member_id = ? ORDER BY created_at ASC'
  ).bind(memberId).all();
  let sent = 0;
  let failed = 0;
  for (const device of results || []) {
    try {
      const result = await send(
        { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
        JSON.stringify(payload),
        keys,
        { ttl: 86400, urgency: 'high', topic: 'ovo-dm' }
      );
      if (result.kind === 'gone') {
        await env.DB.prepare('DELETE FROM dm_devices WHERE endpoint = ?').bind(device.endpoint).run();
        failed += 1;
      } else if (result.kind === 'sent') sent += 1;
      else failed += 1;
    } catch (e) {
      failed += 1;
    }
  }
  return { sent, failed };
}

function previewFor(type, payload) {
  if (type === 'image') return '[图片]';
  if (type === 'sticker') return '[表情]';
  if (type === 'pat') return safeText(payload.text || '拍了拍你', 80);
  if (type === 'redpacket') return '[红包]' + (payload.note ? ' ' + safeText(payload.note, 40) : '');
  if (type === 'redpacket_claim') return '对方领取了红包';
  return safeText(payload.text || '', 120);
}

async function sendMessage(env, room, member, body) {
  const type = safeText(body.type, 16);
  if (!['text', 'image', 'sticker', 'pat', 'redpacket', 'redpacket_claim'].includes(type)) {
    return json({ ok: false, error: 'invalid_type' }, 400);
  }
  const clientId = safeText(body.clientId, 64) || randomHex(10);
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
  if (type === 'text') {
    payload.text = safeText(payload.text, MAX_TEXT);
    if (!payload.text.trim()) return json({ ok: false, error: 'empty' }, 400);
  }
  if (type === 'image' || type === 'sticker') {
    const src = safeText(payload.src || '', 600 * 1024);
    if (!src || !/^data:image\//i.test(src)) return json({ ok: false, error: 'invalid_image' }, 400);
    payload.src = src;
    payload.w = Math.max(0, Math.min(4096, Number(payload.w) || 0));
    payload.h = Math.max(0, Math.min(4096, Number(payload.h) || 0));
  }
  if (type === 'pat') {
    payload.text = safeText(payload.text || '拍了拍你', 160);
    payload.action = safeText(payload.action || '拍了拍', 24);
  }
  if (type === 'redpacket') {
    payload.amount = Math.max(0.01, Math.min(2000, Number(payload.amount) || 0));
    payload.note = safeText(payload.note || '恭喜发财', 60);
    payload.recordId = safeText(payload.recordId || ('dmrp_' + randomHex(8)), 80);
  }
  if (type === 'redpacket_claim') {
    payload.recordId = safeText(payload.recordId || '', 80);
    payload.amount = Math.max(0, Math.min(2000, Number(payload.amount) || 0));
    payload.note = safeText(payload.note || '恭喜发财', 60);
    if (!payload.recordId) return json({ ok: false, error: 'invalid_record' }, 400);
  }
  const jsonText = JSON.stringify(payload);
  if (jsonText.length > 620 * 1024) return json({ ok: false, error: 'payload_too_large' }, 413);
  const now = nowSec();
  let row = await env.DB.prepare(
    'SELECT * FROM dm_messages WHERE room_id = ? AND sender_id = ? AND client_id = ? LIMIT 1'
  ).bind(room.id, member.id, clientId).first();
  if (!row) {
    const result = await env.DB.prepare(
      `INSERT INTO dm_messages (room_id, sender_id, client_id, type, payload, created_at, read_at)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    ).bind(room.id, member.id, clientId, type, jsonText, now).run();
    const id = Number(result.meta && result.meta.last_row_id || 0);
    row = { id, created_at: now, type, payload: jsonText };
  }
  const peer = member.role === 'owner' ? await findFriend(env, room.id) : await findOwnerMember(env, room.id);
  if (peer) {
    const selfView = memberView(member);
    const payloadOut = {
      type: 'ovo-dm',
      id: 'dm-' + row.id,
      roomId: room.id,
      sessionId: 'dm_' + room.id,
      title: selfView.name || '好友',
      body: previewFor(type, payload),
      url: (env.APP_URL || 'https://ovo-private.pages.dev') + '/index.html#dm_' + room.id,
      createdAt: now,
      tag: 'dm-' + room.id
    };
    await pushDM(env, peer.id, payloadOut);
  }
  return json({ ok: true, id: Number(row.id), createdAt: Number(row.created_at) || now, clientId });
}

async function pull(env, room, member, url) {
  const after = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Number(url.searchParams.get('after')) || 0));
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit')) || 60));
  const { results } = await env.DB.prepare(
    `SELECT id, sender_id, type, payload, created_at, read_at
     FROM dm_messages WHERE room_id = ? AND id > ? ORDER BY id ASC LIMIT ?`
  ).bind(room.id, after, limit).all();
  const rows = (results || []).map((row) => ({
    id: Number(row.id),
    senderId: row.sender_id,
    self: row.sender_id === member.id,
    type: row.type,
    payload: safeJson(row.payload),
    createdAt: Number(row.created_at),
    read: Number(row.read_at) > 0
  }));
  const maxId = rows.length ? rows[rows.length - 1].id : after;
  if (maxId > after) {
    await env.DB.prepare('UPDATE dm_messages SET read_at = ? WHERE room_id = ? AND sender_id != ? AND read_at = 0 AND id <= ?')
      .bind(nowSec(), room.id, member.id, maxId).run();
  }
  return json({ ok: true, messages: rows, maxId });
}

async function updateProfile(env, member, body) {
  const name = safeText(body.name != null ? body.name : member.name, MAX_NAME).trim() || '好友';
  const note = safeText(body.note != null ? body.note : member.note, MAX_NOTE);
  const avatar = safeText(body.avatar != null ? body.avatar : member.avatar, MAX_AVATAR);
  await env.DB.prepare('UPDATE dm_members SET name = ?, note = ?, avatar = ?, updated_at = ? WHERE id = ?')
    .bind(name, note, avatar, nowSec(), member.id).run();
  return json({ ok: true, self: { id: member.id, role: member.role, name, note, avatar } });
}

async function register(env, room, member, body) {
  const subscription = parseSubscription(body.subscription || body);
  if (!subscription) return json({ ok: false, error: 'invalid_subscription' }, 400);
  const now = nowSec();
  await env.DB.prepare(
    `INSERT INTO dm_devices (id, member_id, endpoint, p256dh, auth, label, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       member_id = excluded.member_id,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       label = excluded.label,
       updated_at = excluded.updated_at`
  ).bind(
    safeText(body.deviceId || subscription.endpoint, 180),
    member.id,
    subscription.endpoint,
    subscription.keys.p256dh,
    subscription.keys.auth,
    safeText(body.label || '', 80),
    now,
    now
  ).run();
  return json({ ok: true, publicKey: (vapid(env) || {}).publicKey || '' });
}

async function unregister(env, member, body) {
  const endpoint = safeText(body.endpoint, 500);
  if (endpoint) {
    await env.DB.prepare('DELETE FROM dm_devices WHERE member_id = ? AND endpoint = ?').bind(member.id, endpoint).run();
  }
  return json({ ok: true });
}

async function handleAuthed(request, env, url, path, auth) {
  const { room, member } = auth;
  if (path === '/api/dm/state' && request.method === 'GET') {
    return json(await roomState(env, room, member));
  }
  let body = {};
  if (request.method === 'POST') {
    try {
      body = await readBody(request);
    } catch (e) {
      return json({ ok: false, error: e.message === 'body_too_large' ? 'payload_too_large' : 'invalid_body' }, e.message === 'body_too_large' ? 413 : 400);
    }
  }
  if (path === '/api/dm/invite' && request.method === 'POST') {
    if (member.role !== 'owner') return json({ ok: false, error: 'owner_only' }, 403);
    return createInvite(env, room, body);
  }
  if (path === '/api/dm/profile' && request.method === 'POST') {
    return updateProfile(env, member, body);
  }
  if (path === '/api/dm/reset' && request.method === 'POST') {
    if (member.role !== 'owner') return json({ ok: false, error: 'owner_only' }, 403);
    const friend = await findFriend(env, room.id);
    if (friend) {
      await env.DB.prepare('DELETE FROM dm_devices WHERE member_id = ?').bind(friend.id).run();
      await env.DB.prepare('DELETE FROM dm_members WHERE id = ?').bind(friend.id).run();
    }
    await env.DB.prepare('DELETE FROM dm_messages WHERE room_id = ?').bind(room.id).run();
    await env.DB.prepare('DELETE FROM dm_invites WHERE room_id = ?').bind(room.id).run();
    return json({ ok: true });
  }
  if (path === '/api/dm/send' && request.method === 'POST') {
    return sendMessage(env, room, member, body);
  }
  if (path === '/api/dm/pull' && request.method === 'GET') {
    return pull(env, room, member, url);
  }
  if (path === '/api/dm/read' && request.method === 'POST') {
    const id = Math.max(0, Number(body.id) || 0);
    await env.DB.prepare('UPDATE dm_messages SET read_at = ? WHERE room_id = ? AND sender_id != ? AND read_at = 0 AND id <= ?')
      .bind(nowSec(), room.id, member.id, id).run();
    return json({ ok: true });
  }
  if (path === '/api/dm/register' && request.method === 'POST') {
    return register(env, room, member, body);
  }
  if (path === '/api/dm/unregister' && request.method === 'POST') {
    return unregister(env, member, body);
  }
  return json({ ok: false, error: 'not_found' }, 404);
}

export async function handleDM(request, env, url, path) {
  if (path === '/api/dm/config' && request.method === 'GET') {
    return json({ ok: true, publicKey: (vapid(env) || {}).publicKey || '', version: '1.1.0' });
  }
  if (path === '/api/dm/pair' && request.method === 'POST') {
    let body = {};
    try {
      body = await readBody(request, 300 * 1024);
    } catch (e) {
      return json({ ok: false, error: 'invalid_body' }, 400);
    }
    try {
      return await pair(env, body);
    } catch (e) {
      console.error('dm pair error', e);
      return json({ ok: false, error: 'pair_failed' }, 500);
    }
  }
  const auth = await authMember(env, request);
  if (!auth) return json({ ok: false, error: 'unauthorized' }, 401);
  return handleAuthed(request, env, url, path, auth);
}
