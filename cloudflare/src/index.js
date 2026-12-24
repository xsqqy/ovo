import { send } from 'send-push';
import { handleDM } from './dm.js';

const OWNER = 'owner';
const VERSION = '1.1.0';
const MAX_BODY = 64 * 1024;
const MAX_POOL = 300;
const MAX_TEXT = 160;
const AUTO_REPLY_PREFIX = '【自动回复】';
const MAX_AUTO_REPLY = 200;

const DEFAULTS = {
  enabled: 1,
  partnerName: '梦角',
  timezone: 'Asia/Shanghai',
  appUrl: '',
  minInterval: 7200,
  maxInterval: 18000,
  quietStart: 1380,
  quietEnd: 480,
  quietEnabled: 1,
  sendChance: 100,
  autoReplyEnabled: 0,
  autoReplyText: '我在忙，稍后回复你。',
  pool: []
};

const FALLBACK_LINES = {
  morning: [
    '早。今天也要好好吃饭。',
    '醒了就慢慢来，不用急。',
    '今天天气怎么样？',
    '早上好，记得先喝口水。'
  ],
  noon: [
    '午饭吃了吗？',
    '记得休息一会儿。',
    '中午别凑合，吃点热的。'
  ],
  afternoon: [
    '下午好。要不要起来走两步？',
    '今天忙不忙？',
    '忽然想到你了。',
    '慢慢来，不用一下子做完。'
  ],
  evening: [
    '今天过得怎么样？',
    '忙完了就跟我说一声。',
    '晚饭吃了吗？',
    '今天也很安静。'
  ],
  night: [
    '准备睡了吗？',
    '晚安，今天辛苦了。',
    '不用回我，早点休息。',
    '明天见。'
  ]
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Ovo-Token,X-Ovo-Dm-Token',
  'Access-Control-Max-Age': '86400'
};

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS,
      ...extra
    }
  });
}

function text(body, status = 200) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...CORS }
  });
}

function nowSec() {
  return Math.floor(Date.now() / 1000);
}

function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function randInt(min, max) {
  if (max <= min) return min;
  return min + Math.floor(Math.random() * (max - min + 1));
}

function normalizeTime(value, fallback) {
  const m = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
  return h * 60 + min;
}

function timeToText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function normalizeTimezone(value) {
  const tz = String(value || '').trim() || DEFAULTS.timezone;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch (e) {
    return DEFAULTS.timezone;
  }
}

function normalizeUrl(value) {
  try {
    const u = new URL(String(value || '').trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.origin + u.pathname;
  } catch (e) {
    return '';
  }
}

function localMinutes(epoch, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(epoch * 1000));
  let hour = 0;
  let minute = 0;
  for (const p of parts) {
    if (p.type === 'hour') hour = Number(p.value);
    if (p.type === 'minute') minute = Number(p.value);
  }
  if (hour === 24) hour = 0;
  return hour * 60 + minute;
}

function isQuiet(minutes, start, end, enabled = true) {
  if (enabled === false || enabled === 0) return false;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) return false;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
}

function nextQuietEnd(epoch, timezone, quietEnd) {
  const current = localMinutes(epoch, timezone);
  let delta = (quietEnd - current + 1440) % 1440;
  if (delta < 5) delta += 1440;
  return epoch + delta * 60 + randInt(0, 1200);
}

function nextSendAt(epoch, settings) {
  let next = epoch + randInt(settings.minInterval, settings.maxInterval);
  const local = localMinutes(next, settings.timezone);
  if (isQuiet(local, settings.quietStart, settings.quietEnd, settings.quietEnabled)) {
    next = nextQuietEnd(next, settings.timezone, settings.quietEnd);
  }
  return next;
}

function normalizePool(value) {
  const arr = Array.isArray(value) ? value : [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const s = String(item || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length > MAX_TEXT || s.startsWith('/') || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= MAX_POOL) break;
  }
  return out;
}

function normalizeAutoReply(value) {
  let s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  if (s.startsWith(AUTO_REPLY_PREFIX)) s = s.slice(AUTO_REPLY_PREFIX.length).trim();
  if (!s) s = DEFAULTS.autoReplyText;
  return s.slice(0, MAX_AUTO_REPLY);
}

function autoReplyBody(settings) {
  return AUTO_REPLY_PREFIX + normalizeAutoReply(settings.autoReplyText);
}

function pickDefault(minutes) {
  let key = 'night';
  if (minutes >= 300 && minutes < 690) key = 'morning';
  else if (minutes >= 690 && minutes < 840) key = 'noon';
  else if (minutes >= 840 && minutes < 1080) key = 'afternoon';
  else if (minutes >= 1080 && minutes < 1320) key = 'evening';
  const arr = FALLBACK_LINES[key];
  return arr[randInt(0, arr.length - 1)];
}

function pickMessage(pool, minutes) {
  if (pool.length) return pool[randInt(0, pool.length - 1)];
  return pickDefault(minutes);
}

function validateEndpoint(endpoint) {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'push.apple.com' ||
      host.endsWith('.push.apple.com') ||
      host === 'fcm.googleapis.com' ||
      host.endsWith('.googleapis.com') ||
      host === 'push.services.mozilla.com' ||
      host.endsWith('.mozilla.com') ||
      host.endsWith('.notify.windows.com') ||
      host === 'notify.windows.com'
    );
  } catch (e) {
    return false;
  }
}

function parseSubscription(body) {
  if (!body || typeof body !== 'object') return null;
  const endpoint = String(body.endpoint || '').trim();
  const keys = body.keys || {};
  const p256dh = String(keys.p256dh || '').trim();
  const auth = String(keys.auth || '').trim();
  if (!validateEndpoint(endpoint) || !p256dh || !auth) return null;
  if (p256dh.length > 512 || auth.length > 512) return null;
  return { endpoint, keys: { p256dh, auth } };
}

async function readBody(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY) throw new Error('body too large');
  const raw = await request.text();
  if (raw.length > MAX_BODY) throw new Error('body too large');
  if (!raw) return {};
  return JSON.parse(raw);
}

async function ensureUser(env) {
  const now = nowSec();
  await env.DB.prepare(
    'INSERT INTO users (id, enabled, next_at, created_at, updated_at) VALUES (?, 0, 0, ?, ?) ON CONFLICT(id) DO NOTHING'
  ).bind(OWNER, now, now).run();
  return env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(OWNER).first();
}

function userSettings(row, body = {}) {
  const pool = body.pool !== undefined
    ? normalizePool(body.pool)
    : normalizePool(JSON.parse(row.pool_json || '[]'));
  const min = clampInt(body.minInterval, 300, 86400, Number(row.min_interval) || DEFAULTS.minInterval);
  const max = clampInt(body.maxInterval, min, 172800, Number(row.max_interval) || DEFAULTS.maxInterval);
  return {
    enabled: body.enabled === undefined ? Number(row.enabled) : (body.enabled ? 1 : 0),
    partnerName: String(body.partnerName || row.partner_name || DEFAULTS.partnerName).trim().slice(0, 40) || DEFAULTS.partnerName,
    timezone: normalizeTimezone(body.timezone || row.timezone),
    appUrl: body.appUrl !== undefined ? normalizeUrl(body.appUrl) : String(row.app_url || ''),
    minInterval: min,
    maxInterval: max,
    quietStart: body.quietStart !== undefined ? normalizeTime(body.quietStart, DEFAULTS.quietStart) : Number(row.quiet_start),
    quietEnd: body.quietEnd !== undefined ? normalizeTime(body.quietEnd, DEFAULTS.quietEnd) : Number(row.quiet_end),
    quietEnabled: body.quietEnabled === undefined
      ? (row.quiet_enabled === undefined ? 1 : Number(row.quiet_enabled) ? 1 : 0)
      : (body.quietEnabled ? 1 : 0),
    /* v133：到点后按这个概率决定发不发；100 一定发，0 从不在云端主动发。 */
    sendChance: body.sendChance === undefined
      ? clampInt(row.send_chance, 0, 100, DEFAULTS.sendChance)
      : clampInt(body.sendChance, 0, 100, DEFAULTS.sendChance),
    autoReplyEnabled: body.autoReplyEnabled === undefined
      ? (row.auto_reply_enabled === undefined ? 0 : Number(row.auto_reply_enabled) ? 1 : 0)
      : (body.autoReplyEnabled ? 1 : 0),
    autoReplyText: normalizeAutoReply(
      body.autoReplyText !== undefined ? body.autoReplyText : (row.auto_reply_text || DEFAULTS.autoReplyText)
    ),
    pool
  };
}

async function saveUser(env, settings, body, options = {}) {
  const now = nowSec();
  const current = await ensureUser(env);
  let nextAt = Number(current.next_at) || 0;
  const shouldActivate = options.activate === true;
  if (shouldActivate) settings.enabled = 1;
  const farFuture = now + settings.maxInterval * 2;
  if (!options.keepSchedule && (!nextAt || nextAt <= now || nextAt > farFuture || options.reschedule === true)) {
    nextAt = nextSendAt(now, settings);
  }
  await env.DB.prepare(
    `INSERT INTO users
      (id, enabled, partner_name, timezone, app_url, min_interval, max_interval, quiet_start, quiet_end, quiet_enabled, send_chance, auto_reply_enabled, auto_reply_text, pool_json, next_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       enabled = excluded.enabled,
       partner_name = excluded.partner_name,
       timezone = excluded.timezone,
       app_url = excluded.app_url,
       min_interval = excluded.min_interval,
       max_interval = excluded.max_interval,
       quiet_start = excluded.quiet_start,
       quiet_end = excluded.quiet_end,
       quiet_enabled = excluded.quiet_enabled,
       send_chance = excluded.send_chance,
       auto_reply_enabled = excluded.auto_reply_enabled,
       auto_reply_text = excluded.auto_reply_text,
       pool_json = excluded.pool_json,
       next_at = excluded.next_at,
       updated_at = excluded.updated_at`
  ).bind(
    OWNER, settings.enabled, settings.partnerName, settings.timezone, settings.appUrl,
    settings.minInterval, settings.maxInterval, settings.quietStart, settings.quietEnd,
    settings.quietEnabled, settings.sendChance, settings.autoReplyEnabled, settings.autoReplyText,
    JSON.stringify(settings.pool), nextAt, Number(current.created_at) || now, now
  ).run();
  return { ...(await ensureUser(env)), next_at: nextAt };
}

function vapid(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || 'mailto:ovo-push@users.noreply.github.com'
  };
}

async function pushOne(env, device, payload) {
  const keys = vapid(env);
  if (!keys) return { ok: false, reason: 'missing_vapid' };
  try {
    const result = await send(
      { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
      JSON.stringify(payload),
      keys,
      { ttl: 86400, urgency: 'high', topic: 'ovo-message' }
    );
    if (result.kind === 'gone') {
      await env.DB.prepare('DELETE FROM devices WHERE endpoint = ?').bind(device.endpoint).run();
      return { ok: false, gone: true, reason: 'gone' };
    }
    if (result.kind === 'sent') return { ok: true };
    return { ok: false, reason: result.reason || result.kind || 'failed', retry: result.kind === 'retry' };
  } catch (e) {
    return { ok: false, reason: String(e && e.message || e) };
  }
}

async function pushAll(env, payload) {
  const { results } = await env.DB.prepare(
    'SELECT endpoint, p256dh, auth FROM devices ORDER BY created_at ASC'
  ).all();
  let sent = 0;
  let failed = 0;
  for (const device of results || []) {
    const r = await pushOne(env, device, payload);
    if (r.ok) sent += 1;
    else failed += 1;
  }
  return { sent, failed, devices: (results || []).length };
}

function pushPayload(row, message) {
  const base = row.app_url || '';
  return {
    type: 'ovo-message',
    id: message.id,
    title: row.partner_name || '梦角',
    body: message.text,
    url: base || '/',
    createdAt: message.created_at,
    autoReplied: Number(message.auto_replied || 0)
  };
}

function localNotifyPayload(row, body) {
  const now = nowSec();
  return {
    type: 'ovo-local-notify',
    id: 'local-' + now,
    title: String(body.title || row.partner_name || '梦角').slice(0, 60),
    body: String(body.body || '对方发来了消息').slice(0, 160),
    url: normalizeUrl(body.url) || row.app_url || '/',
    createdAt: now
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function statusPayload(env) {
  const row = await ensureUser(env);
  const devices = await env.DB.prepare('SELECT COUNT(*) AS n FROM devices').first();
  const max = await env.DB.prepare('SELECT COALESCE(MAX(id), 0) AS maxId FROM messages').first();
  const pending = await env.DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE read_at = 0').first();
  let clientState = null;
  try {
    clientState = await env.DB.prepare('SELECT * FROM client_state WHERE id = ?').bind(OWNER).first();
  } catch (e) {}
  return {
    ok: true,
    version: VERSION,
    serverTime: nowSec(),
    enabled: !!row.enabled,
    nextAt: row.next_at || 0,
    deviceCount: Number(devices && devices.n || 0),
    pendingCount: Number(pending && pending.n || 0),
    maxMessageId: Number(max && max.maxId || 0),
    localAliveAt: Number(clientState && clientState.last_seen || 0),
    localAlive: !!(clientState && clientState.local_alive),
    settings: {
      partnerName: row.partner_name,
      timezone: row.timezone,
      minInterval: row.min_interval,
      maxInterval: row.max_interval,
      quietStart: timeToText(row.quiet_start),
      quietEnd: timeToText(row.quiet_end),
      quietEnabled: row.quiet_enabled === undefined ? true : !!Number(row.quiet_enabled),
      sendChance: row.send_chance === undefined ? DEFAULTS.sendChance : clampInt(row.send_chance, 0, 100, DEFAULTS.sendChance),
      autoReplyEnabled: !!Number(row.auto_reply_enabled),
      autoReplyText: row.auto_reply_text || DEFAULTS.autoReplyText,
      poolCount: normalizePool(JSON.parse(row.pool_json || '[]')).length
    }
  };
}

async function runDue(env) {
  const now = nowSec();
  const due = await env.DB.prepare(
    'SELECT * FROM users WHERE enabled = 1 AND next_at > 0 AND next_at <= ?'
  ).bind(now).all();

  for (const row of due.results || []) {
    const settings = userSettings(row);
    const minutes = localMinutes(now, settings.timezone);
    if (isQuiet(minutes, settings.quietStart, settings.quietEnd, settings.quietEnabled)) {
      const quietNext = nextQuietEnd(now, settings.timezone, settings.quietEnd);
      await env.DB.prepare('UPDATE users SET next_at = ?, updated_at = ? WHERE id = ?')
        .bind(quietNext, now, OWNER).run();
      continue;
    }

    const claimedNext = nextSendAt(now, settings);
    const claim = await env.DB.prepare(
      'UPDATE users SET next_at = ?, updated_at = ? WHERE id = ? AND next_at = ?'
    ).bind(claimedNext, now, OWNER, row.next_at).run();
    if (!claim.meta || !claim.meta.changes) continue;

    /* v133：到点先按用户设定的概率掷一次；没中就只把下一次排期推后，不写消息也不推送。 */
    const sendChance = clampInt(settings.sendChance, 0, 100, DEFAULTS.sendChance);
    const roll = Math.random() * 100;
    if (roll >= sendChance) {
      console.log('cron skip by chance', { sendChance, roll, nextAt: claimedNext });
      continue;
    }

    const messageText = pickMessage(settings.pool, minutes);
    const insert = await env.DB.prepare(
      `INSERT INTO messages (text, created_at, pushed_at, direction, auto_reply, reply_to, auto_replied)
       VALUES (?, ?, ?, 'peer', 0, 0, 0)`
    ).bind(messageText, now, now).run();
    const messageId = Number(insert.meta && insert.meta.last_row_id || 0);

    /* v174：后端自动回复。对方主动消息落库后立刻再写一条「我」的回复，
       即使手机不在线，下次打开也能一起看到；这条回复不会改动下一次主动消息排期。 */
    let autoReplied = 0;
    if (settings.autoReplyEnabled) {
      try {
        await env.DB.prepare(
          `INSERT INTO messages (text, created_at, pushed_at, direction, auto_reply, reply_to, auto_replied)
           VALUES (?, ?, ?, 'me', 1, ?, 0)`
        ).bind(autoReplyBody(settings), now, 0, messageId).run();
        await env.DB.prepare('UPDATE messages SET auto_replied = 1 WHERE id = ?')
          .bind(messageId).run();
        autoReplied = 1;
      } catch (e) {
        console.error('auto reply insert failed', e);
      }
    }

    const message = { id: messageId, text: messageText, created_at: now, auto_replied: autoReplied };
    const result = await pushAll(env, pushPayload(row, message));
    console.log('cron push', { messageId, text: messageText, autoReplied, ...result });
  }

  const cutoff = now - 7 * 86400;
  await env.DB.prepare('DELETE FROM messages WHERE created_at < ?').bind(cutoff).run();
  await env.DB.prepare('DELETE FROM reply_turns WHERE created_at < ?').bind(now - 2 * 86400).run();
}

async function handle(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (path === '/' && request.method === 'GET') {
    return text('OVO Cloud Push is running.');
  }

  /* v175：联机消息全部交给独立模块，主站原有的单用户校验不参与。 */
  if (path.startsWith('/api/dm/')) {
    return handleDM(request, env, url, path);
  }

  if (path === '/api/config' && request.method === 'GET') {
    if (!env.ACCESS_TOKEN || request.headers.get('x-ovo-token') !== env.ACCESS_TOKEN) {
      return json({ ok: false, error: 'unauthorized' }, 401);
    }
    const keys = vapid(env);
    if (!keys) return json({ ok: false, error: 'VAPID keys are not configured' }, 503);
    return json({
      ok: true,
      version: VERSION,
      publicKey: keys.publicKey,
      serverTime: nowSec()
    });
  }

  if (!env.ACCESS_TOKEN || request.headers.get('x-ovo-token') !== env.ACCESS_TOKEN) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  let body = {};
  if (request.method === 'POST') {
    try {
      body = await readBody(request);
    } catch (e) {
      return json({ ok: false, error: 'invalid_body' }, 400);
    }
  }

  if (path === '/api/register' && request.method === 'POST') {
    const subscription = parseSubscription(body.subscription || body);
    if (!subscription) return json({ ok: false, error: 'invalid_subscription' }, 400);
    const settings = await saveUser(env, userSettings(await ensureUser(env), body), body, { activate: true });
    const now = nowSec();
    const deviceId = String(body.deviceId || subscription.endpoint).slice(0, 180);
    await env.DB.prepare(
      `INSERT INTO devices (id, endpoint, p256dh, auth, label, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         label = excluded.label,
         updated_at = excluded.updated_at`
    ).bind(
      deviceId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth,
      String(body.label || '').slice(0, 80), now, now
    ).run();
    return json({ ok: true, nextAt: settings.next_at, publicKey: (vapid(env) || {}).publicKey || '' });
  }

  if (path === '/api/unregister' && request.method === 'POST') {
    const endpoint = String(body.endpoint || '').trim();
    if (endpoint) await env.DB.prepare('DELETE FROM devices WHERE endpoint = ?').bind(endpoint).run();
    return json({ ok: true });
  }

  if (path === '/api/settings' && request.method === 'POST') {
    const current = await ensureUser(env);
    const autoReplyOnly = body.autoReplyOnly === true;
    const settings = await saveUser(env, userSettings(current, body), body, {
      activate: body.enabled === true,
      reschedule: !autoReplyOnly && (body.reschedule === true || body.quietEnabled === false),
      keepSchedule: autoReplyOnly
    });
    return json({ ok: true, nextAt: settings.next_at, settings: await statusPayload(env) });
  }

  if (path === '/api/status' && request.method === 'GET') {
    return json(await statusPayload(env));
  }

  if (path === '/api/inbox' && request.method === 'GET') {
    const after = clampInt(url.searchParams.get('after'), 0, Number.MAX_SAFE_INTEGER, 0);
    const { results } = await env.DB.prepare(
      `SELECT id, text, created_at, direction, auto_reply, reply_to, auto_replied FROM messages
       WHERE id > ? AND created_at >= ?
       ORDER BY id ASC LIMIT 50`
    ).bind(after, nowSec() - 7 * 86400).all();
    return json({ ok: true, messages: results || [] });
  }

  if (path === '/api/ack' && request.method === 'POST') {
    const id = clampInt(body.id, 1, Number.MAX_SAFE_INTEGER, 0);
    if (id) {
      await env.DB.prepare('UPDATE messages SET read_at = ? WHERE id = ? AND read_at = 0')
        .bind(nowSec(), id).run();
    }
    return json({ ok: true });
  }

  /* v128：本机页面还活着的心跳。只用于状态展示和以后判断要不要云端兜底。 */
  if (path === '/api/heartbeat' && request.method === 'POST') {
    const now = nowSec();
    const alive = body.alive ? 1 : 0;
    const visible = body.visible ? 1 : 0;
    const mode = String(body.mode || '').slice(0, 40);
    const deviceId = String(body.deviceId || '').slice(0, 160);
    await env.DB.prepare(
      `INSERT INTO client_state (id, last_seen, local_alive, visible, mode, device_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         last_seen = excluded.last_seen,
         local_alive = excluded.local_alive,
         visible = excluded.visible,
         mode = excluded.mode,
         device_id = excluded.device_id,
         updated_at = excluded.updated_at`
    ).bind(OWNER, now, alive, visible, mode, deviceId, now).run();
    return json({ ok: true, serverTime: now });
  }

  /* v128：只弹通知，不写聊天。给本机已经产生的消息补一条系统通知用。 */
  if (path === '/api/local-notify' && request.method === 'POST') {
    const row = await ensureUser(env);
    const result = await pushAll(env, localNotifyPayload(row, body));
    const ok = result.sent > 0;
    return json({ ok, ...(ok ? {} : { error: 'push_failed' }), ...result }, ok ? 200 : 400);
  }

  /* v128：云端代答。本机发完消息后排队；本机回复会 cancel，本机被打断就由这里补一句。 */
  if (path === '/api/reply' && request.method === 'POST') {
    const turnId = String(body.turnId || '').trim().slice(0, 80);
    if (!turnId) return json({ ok: false, error: 'invalid_turn' }, 400);
    if (!ctx || typeof ctx.waitUntil !== 'function') {
      return json({ ok: false, error: 'wait_until_unavailable' }, 503);
    }
    const delay = clampInt(body.delay, 2, 25, 6);
    const now = nowSec();
    await env.DB.prepare(
      `INSERT INTO reply_turns (id, status, created_at, updated_at)
       VALUES (?, 'pending', ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = 'pending', updated_at = excluded.updated_at`
    ).bind(turnId, now, now).run();

    const run = async () => {
      await sleep(delay * 1000);
      const turn = await env.DB.prepare('SELECT * FROM reply_turns WHERE id = ?').bind(turnId).first();
      if (!turn || turn.status !== 'pending') return;
      const claimed = await env.DB.prepare(
        `UPDATE reply_turns SET status = 'sending', updated_at = ?
         WHERE id = ? AND status = 'pending'`
      ).bind(nowSec(), turnId).run();
      if (!claimed.meta || !claimed.meta.changes) return;

      const row = await ensureUser(env);
      const settings = userSettings(row);
      const sendAt = nowSec();
      const minutes = localMinutes(sendAt, settings.timezone);
      if (settings.quietEnabled && isQuiet(minutes, settings.quietStart, settings.quietEnd, settings.quietEnabled)) {
        await env.DB.prepare('UPDATE reply_turns SET status = ?, updated_at = ? WHERE id = ?')
          .bind('skipped_quiet', sendAt, turnId).run();
        return;
      }

      const messageText = pickMessage(settings.pool, minutes);
      const insert = await env.DB.prepare(
        'INSERT INTO messages (text, created_at, pushed_at) VALUES (?, ?, ?)'
      ).bind(messageText, sendAt, sendAt).run();
      const messageId = Number(insert.meta && insert.meta.last_row_id || 0);
      const message = { id: messageId, text: messageText, created_at: sendAt };
      await pushAll(env, pushPayload(row, message));
      await env.DB.prepare('UPDATE reply_turns SET status = ?, updated_at = ? WHERE id = ?')
        .bind('sent', nowSec(), turnId).run();
      console.log('server reply', { turnId, messageId, text: messageText });
    };

    ctx.waitUntil(run().catch((e) => {
      console.error('server reply failed', e);
    }));
    return json({ ok: true, scheduled: true, turnId, delay });
  }

  if (path === '/api/reply-cancel' && request.method === 'POST') {
    const turnId = String(body.turnId || '').trim().slice(0, 80);
    if (!turnId) return json({ ok: true, canceled: 0 });
    const result = await env.DB.prepare(
      `UPDATE reply_turns SET status = 'canceled', updated_at = ?
       WHERE id = ? AND status = 'pending'`
    ).bind(nowSec(), turnId).run();
    return json({ ok: true, canceled: Number(result.meta && result.meta.changes || 0) });
  }

  if (path === '/api/test' && request.method === 'POST') {
    const row = await ensureUser(env);
    const result = await pushAll(env, {
      type: 'ovo-test',
      title: row.partner_name || '梦角',
      body: 'Cloudflare 后台推送已连接，锁屏也能收到消息。',
      url: row.app_url || '/',
      createdAt: nowSec()
    });
    const ok = result.sent > 0;
    return json({ ok, ...(ok ? {} : { error: 'push_failed' }), ...result }, ok ? 200 : 400);
  }

  return json({ ok: false, error: 'not_found' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (e) {
      console.error('worker error', e);
      return json({ ok: false, error: 'internal_error' }, 500);
    }
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runDue(env));
  }
};
