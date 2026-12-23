/* 传讯 · Cloudflare 后台推送
   Worker 每 5 分钟检查一次，按设定间隔把主动消息推送到手机；
   app 在前台时直接写入消息，点通知回来后从 /api/inbox 补齐。 */
(function () {
  'use strict';

  var K_URL = 'cfPushWorkerUrl';
  var K_TOKEN = 'cfPushAccessToken';
  var K_ON = 'cfPushEnabled';
  var K_DEVICE = 'cfPushDeviceId';
  var K_LAST = 'cfPushLastMsgId';
  var K_POOL_HASH = 'cfPushPoolHash';
  var K_MIN = 'cfPushMinInterval';
  var K_MAX = 'cfPushMaxInterval';
  var K_QS = 'cfPushQuietStart';
  var K_QE = 'cfPushQuietEnd';
  var K_QON = 'cfPushQuietEnabled';
  var K_CHANCE = 'cfPushSendChance';
  var K_MIN_MIG = 'cfPushMinFloorV127';

  var DEFAULT_MIN = 120;
  var DEFAULT_MAX = 300;
  var DEFAULT_QS = '23:00';
  var DEFAULT_QE = '08:00';
  var DEFAULT_CHANCE = 100;

  var state = {
    busy: false,
    pulling: false,
    timer: null,
    heartbeatTimer: null,
    pendingTurns: [],
    seen: {}
  };

  function storeGet(k, fallback) {
    try {
      var v = AppStore.getItem(k);
      return v === null || v === undefined ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function storeSet(k, v) {
    try { AppStore.setItem(k, String(v)); } catch (e) {}
  }

  function notify(msg, type, ms) {
    try {
      if (typeof window.showNotification === 'function') {
        window.showNotification(msg, type || 'info', ms || 2400);
        return;
      }
    } catch (e) {}
    if (type === 'error') console.warn(msg);
  }

  function normalizeWorkerUrl(value) {
    var u = String(value || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (u.indexOf('http://localhost') === 0 || u.indexOf('http://127.0.0.1') === 0) return u;
    if (!/^https:\/\//i.test(u)) return '';
    return u;
  }

  function quietEnabled() {
    return storeGet(K_QON, '1') !== '0';
  }

  function sendChance() {
    var n = Number(storeGet(K_CHANCE, DEFAULT_CHANCE));
    if (!Number.isFinite(n)) n = DEFAULT_CHANCE;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  function paintChance() {
    var slider = document.getElementById('cfp-chance');
    var val = document.getElementById('cfp-chance-value');
    var n = sendChance();
    if (slider) slider.value = String(n);
    if (val) val.textContent = n + '%';
  }

  function paintQuietSwitch() {
    var on = quietEnabled();
    var sw = document.getElementById('cfp-quiet-toggle');
    if (sw) sw.classList.toggle('active', on);
    var qs = document.getElementById('cfp-quiet-start');
    var qe = document.getElementById('cfp-quiet-end');
    [qs, qe].forEach(function (el) {
      if (!el) return;
      el.disabled = !on;
      el.style.opacity = on ? '1' : '0.45';
    });
    var hint = document.getElementById('cfp-quiet-sub');
    if (hint) hint.textContent = on ? '这段时间不推送' : '已关闭：全天都可主动发消息';
  }

  function isStandalone() {    try {
      return navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) {
      return false;
    }
  }

  function deviceId() {
    var id = storeGet(K_DEVICE, '');
    if (id) return id;
    try {
      id = (crypto.randomUUID && crypto.randomUUID()) || ('dev-' + Date.now() + '-' + Math.random().toString(36).slice(2));
    } catch (e) {
      id = 'dev-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    }
    storeSet(K_DEVICE, id);
    return id;
  }

  function urlBase64ToBytes(base64) {
    var padding = '='.repeat((4 - base64.length % 4) % 4);
    var raw = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
    var binary = atob(raw);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function api(path, options) {
    var url = normalizeWorkerUrl(storeGet(K_URL, ''));
    var token = String(storeGet(K_TOKEN, '') || '');
    if (!url) return Promise.reject(new Error('请先填写 Worker 地址'));
    if (!token) return Promise.reject(new Error('请先填写访问令牌'));
    var opts = options || {};
    var headers = { 'Content-Type': 'application/json', 'X-Ovo-Token': token };
    var controller = null;
    var timer = null;
    if (window.AbortController) {
      controller = new AbortController();
      timer = setTimeout(function () { controller.abort(); }, 12000);
    }
    return fetch(url + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || data.ok === false) {
          var err = new Error(data.error || ('HTTP ' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }).catch(function (err) {
      if (err && err.name === 'AbortError') throw new Error('连接 Worker 超时；国内网络可能打不开 workers.dev');
      if (err && err.name === 'TypeError') throw new Error('连不上 Worker；检查地址、网络或换一个自定义域名');
      throw err;
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function setFields() {
    /* v127：把原来被卡在 15 分钟的最短间隔一次性改成 5 分钟 */
    try {
      if (!storeGet(K_MIN_MIG, '')) {
        if (Number(storeGet(K_MIN, '')) === 15) storeSet(K_MIN, '5');
        storeSet(K_MIN_MIG, '1');
      }
    } catch (e) {}
    var urlEl = document.getElementById('cfp-url');
    var tokenEl = document.getElementById('cfp-token');
    var minEl = document.getElementById('cfp-min');
    var maxEl = document.getElementById('cfp-max');
    var qsEl = document.getElementById('cfp-quiet-start');
    var qeEl = document.getElementById('cfp-quiet-end');
    if (urlEl) urlEl.value = storeGet(K_URL, '');
    if (tokenEl) tokenEl.value = storeGet(K_TOKEN, '');
    if (minEl) minEl.value = storeGet(K_MIN, String(DEFAULT_MIN));
    if (maxEl) maxEl.value = storeGet(K_MAX, String(DEFAULT_MAX));
    if (qsEl) qsEl.value = storeGet(K_QS, DEFAULT_QS);
    if (qeEl) qeEl.value = storeGet(K_QE, DEFAULT_QE);
    paintChance();
    paintQuietSwitch();
  }

  function readFields() {
    var urlEl = document.getElementById('cfp-url');
    var tokenEl = document.getElementById('cfp-token');
    var minEl = document.getElementById('cfp-min');
    var maxEl = document.getElementById('cfp-max');
    var qsEl = document.getElementById('cfp-quiet-start');
    var qeEl = document.getElementById('cfp-quiet-end');
    var chanceEl = document.getElementById('cfp-chance');
    var url = normalizeWorkerUrl(urlEl && urlEl.value);
    var token = String(tokenEl && tokenEl.value || '').trim();
    if (!url) throw new Error('Worker 地址必须以 https:// 开头');
    if (!token) throw new Error('请填写访问令牌');
    var min = Number(minEl && minEl.value || DEFAULT_MIN);
    var max = Number(maxEl && maxEl.value || DEFAULT_MAX);
    if (!Number.isFinite(min)) min = DEFAULT_MIN;
    if (min < 5) min = 5;
    if (!Number.isFinite(max)) max = DEFAULT_MAX;
    if (max <= min) max = Math.min(1440, min + 5);
    var qs = String(qsEl && qsEl.value || DEFAULT_QS);
    var qe = String(qeEl && qeEl.value || DEFAULT_QE);
    var chance = chanceEl ? Number(chanceEl.value) : sendChance();
    if (!Number.isFinite(chance)) chance = DEFAULT_CHANCE;
    chance = Math.max(0, Math.min(100, Math.round(chance)));
    storeSet(K_URL, url);
    storeSet(K_TOKEN, token);
    storeSet(K_MIN, min);
    storeSet(K_MAX, max);
    storeSet(K_QS, qs);
    storeSet(K_QE, qe);
    storeSet(K_CHANCE, chance);
    return {
      url: url,
      token: token,
      minInterval: min,
      maxInterval: max,
      quietStart: qs,
      quietEnd: qe,
      quietEnabled: quietEnabled(),
      sendChance: chance
    };
  }

  function settingsBody(extra) {
    var body = {
      partnerName: (typeof settings !== 'undefined' && settings && settings.partnerName) || '梦角',
      timezone: (function () {
        try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'; }
        catch (e) { return 'Asia/Shanghai'; }
      })(),
      appUrl: location.origin + location.pathname,
      minInterval: Number(storeGet(K_MIN, DEFAULT_MIN)) * 60,
      maxInterval: Number(storeGet(K_MAX, DEFAULT_MAX)) * 60,
      quietStart: storeGet(K_QS, DEFAULT_QS),
      quietEnd: storeGet(K_QE, DEFAULT_QE),
      quietEnabled: quietEnabled(),
      sendChance: sendChance(),
      enabled: true
    };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) body[k] = extra[k];
      }
    }
    return body;
  }

  async function readReplyPool() {
    var out = [];
    if (window.localforage && window.localforage.keys) {
      try {
        var keys = await window.localforage.keys();
        var candidates = keys.filter(function (k) { return /customReplies/i.test(k); });
        var sid = '';
        try { sid = (typeof SESSION_ID !== 'undefined' && SESSION_ID) ? String(SESSION_ID) : ''; } catch (e) {}
        if (sid) {
          var own = candidates.filter(function (k) { return k.indexOf(sid) !== -1; });
          if (own.length) candidates = own;
        }
        for (var i = 0; i < candidates.length; i++) {
          var v = await window.localforage.getItem(candidates[i]);
          if (Array.isArray(v) && v.length) {
            out = v.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
            break;
          }
        }
      } catch (e) {}
    }
    if (!out.length) {
      try {
        out = (window._customReplies || []).map(function (x) { return String(x || '').trim(); }).filter(Boolean);
      } catch (e) {}
    }
    var seen = {};
    return out.filter(function (text) {
      if (!text || text.length > 160 || text.startsWith('/') || seen[text]) return false;
      seen[text] = 1;
      return true;
    }).slice(0, 300);
  }

  function hashPool(pool) {
    var h = 0;
    var s = JSON.stringify(pool || []);
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) >>> 0;
    return String(h);
  }

  /* v142：主动消息也按「回复条数」随机 1–3 条，并且强制一次性连发。
     第一条用云端推来的文案，后续从本机字卡里补，避免同一条复制三遍。
     这里不读取 replyPacingMode，所以分段模式也不会把主动消息拆成慢速单条。 */
  function proactiveCount() {
    var a = Number(typeof settings !== 'undefined' && settings && settings.replyCountMin);
    var b = Number(typeof settings !== 'undefined' && settings && settings.replyCountMax);
    if (!isFinite(a) || a < 1) a = 1;
    if (!isFinite(b) || b < 1) b = 3;
    a = Math.round(a);
    b = Math.round(b);
    if (b < a) b = a;
    return a + Math.floor(Math.random() * (b - a + 1));
  }

  function proactivePool(excludeText) {
    var raw = [];
    try {
      if (Array.isArray(window._customReplies)) raw = window._customReplies;
      else if (typeof customReplies !== 'undefined' && Array.isArray(customReplies)) raw = customReplies;
    } catch (e) { raw = []; }
    var disabled = {};
    try {
      var saved = AppStore.getItem('disabledReplyItems');
      if (saved) JSON.parse(saved).forEach(function (x) { disabled[String(x)] = 1; });
    } catch (e) { }
    var seen = {};
    return raw.map(function (x) { return String(x || '').trim(); }).filter(function (text) {
      if (!text || text === excludeText || disabled[text] || seen[text]) return false;
      if (text.length > 160 || text.charAt(0) === '/') return false;
      seen[text] = 1;
      return true;
    });
  }

  function addProactiveExtra(text) {
    var partner = (typeof settings !== 'undefined' && settings && settings.partnerName) || '梦角';
    window.__ovoAddMessage({
      id: Date.now() + Math.floor(Math.random() * 999),
      sender: partner,
      text: text,
      timestamp: new Date(),
      status: 'received',
      favorited: false,
      note: null,
      type: 'normal',
      proactiveBurst: true
    });
    try {
      if (typeof playSound === 'function') playSound('message');
      if (typeof scrollToBottom === 'function') setTimeout(function () { scrollToBottom(true); }, 120);
    } catch (e) { }
  }

  function scheduleProactiveBurst(firstText) {
    if (!firstText) return;
    /* 正在本地回复时不要再叠一轮，避免两条时间线互相抢消息 */
    if (typeof window._partnerReplyActive !== 'undefined' && window._partnerReplyActive) return;
    var total = proactiveCount();
    if (total <= 1) return;
    var pool = proactivePool(firstText);
    if (!pool.length) return;
    var sent = 1;
    var typingEnabled = false;
    try {
      if (typeof window._ovoSetPartnerTyping === 'function') {
        window._ovoSetPartnerTyping(true);
        typingEnabled = true;
      }
    } catch (e) { }
    function finish() {
      if (typingEnabled && !window._partnerReplyActive) {
        try { window._ovoSetPartnerTyping(false); } catch (e) { }
      }
    }
    function next() {
      if (window._partnerReplyActive) { finish(); return; }
      if (sent >= total) { finish(); return; }
      var text = pool[Math.floor(Math.random() * pool.length)];
      if (!text) { finish(); return; }
      addProactiveExtra(text);
      sent += 1;
      if (sent < total) {
        setTimeout(next, 1300 + Math.random() * 900);
      } else {
        setTimeout(finish, 300);
      }
    }
    /* 第一条已经落地，补发的第一条稍等一下，模拟连续敲字 */
    setTimeout(next, 1200 + Math.random() * 800);
  }

  function pullPayload(message) {
    if (!message) return;
    var mid = Number(message.id || 0);
    if (mid && state.seen[mid]) return;
    if (mid) {
      try {
        if (typeof messages !== 'undefined' && messages.some(function (m) { return Number(m.cloudMessageId) === mid; })) {
          state.seen[mid] = 1;
          storeSet(K_LAST, String(mid));
          return;
        }
      } catch (e) {}
      state.seen[mid] = 1;
    }
    var sender = (typeof settings !== 'undefined' && settings && settings.partnerName) || '梦角';
    var text = String(message.text || '').trim();
    if (!text) return;
    if (typeof window.__ovoAddMessage !== 'function') {
      setTimeout(function () { pullPayload(message); }, 700);
      return;
    }
    var ts = Number(message.createdAt || message.created_at || 0) * 1000;
    window.__ovoAddMessage({
      id: Date.now() + (mid || 0),
      sender: sender,
      text: text,
      timestamp: new Date(ts || Date.now()),
      status: 'received',
      favorited: false,
      note: null,
      type: 'normal',
      cloudMessageId: mid || null
    });
    /* v142：主动消息强制一次性连发，条数在设置范围内随机；不受分段模式影响 */
    try { scheduleProactiveBurst(text); } catch (e) { }
    if (mid) storeSet(K_LAST, String(mid));
    if (mid) {
      try { api('/api/ack', { method: 'POST', body: { id: mid } }).catch(function () {}); } catch (e) {}
    }
    try {
      if (typeof playSound === 'function') playSound('message');
      if (typeof scrollToBottom === 'function') setTimeout(function () { scrollToBottom(true); }, 120);
    } catch (e) {}
  }

  async function pullInbox() {
    if (!storeGet(K_ON, '0') || state.pulling) return;
    if (!storeGet(K_URL, '') || !storeGet(K_TOKEN, '')) return;
    state.pulling = true;
    try {
      var last = Number(storeGet(K_LAST, 0)) || 0;
      var data = await api('/api/inbox?after=' + encodeURIComponent(last));
      var list = data.messages || [];
      list.forEach(function (m) { pullPayload(m); });
      if (list.length) {
        var newest = list[list.length - 1].id;
        if (newest) storeSet(K_LAST, String(newest));
      }
    } catch (e) {
      /* 离线或 Worker 暂停时静默失败，下次恢复再拉 */
    } finally {
      state.pulling = false;
    }
  }

  async function syncSettings(pool, silent) {
    var body = settingsBody(pool ? { pool: pool } : {});
    var data = await api('/api/settings', { method: 'POST', body: body });
    if (pool) storeSet(K_POOL_HASH, hashPool(pool));
    if (!silent) notify(pool ? ('已同步 ' + pool.length + ' 条主动消息') : '设置已保存', 'success');
    renderStatus();
    return data;
  }

  async function autoSyncPool() {
    if (!storeGet(K_ON, '0')) return;
    try {
      var pool = await readReplyPool();
      if (!pool.length) return;
      if (hashPool(pool) === storeGet(K_POOL_HASH, '')) return;
      await syncSettings(pool, true);
    } catch (e) {}
  }

  function formatNext(epoch) {
    if (!epoch) return '等待首次排期';
    try {
      var d = new Date(Number(epoch) * 1000);
      return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    } catch (e) {
      return '等待首次排期';
    }
  }

  function intervalText(minutes) {
    var n = Math.max(1, Math.round(Number(minutes) || 0));
    if (n < 60) return n + ' 分钟';
    if (n % 60 === 0) return (n / 60) + ' 小时';
    return (n / 60).toFixed(1) + ' 小时';
  }

  function describe() {
    var on = storeGet(K_ON, '0') === '1';
    var url = storeGet(K_URL, '');
    if (!on || !url) return '未连接 · 锁屏也能收到主动消息';
    var quietText = quietEnabled()
      ? (' · ' + storeGet(K_QS, DEFAULT_QS) + ' 至 ' + storeGet(K_QE, DEFAULT_QE) + ' 免打扰')
      : ' · 全天可发';
    return '已连接 · 每 ' + intervalText(storeGet(K_MIN, 120)) + '–' +
      intervalText(storeGet(K_MAX, 300)) + ' · 主动概率 ' + sendChance() + '%' + quietText;
  }

  async function renderStatus() {
    var row = document.getElementById('cf-push-status-text');
    if (row) row.textContent = describe();
    var box = document.getElementById('cfp-status');
    if (!box) return;
    var on = storeGet(K_ON, '0') === '1';
    var url = storeGet(K_URL, '');
    var token = storeGet(K_TOKEN, '');
    if (!on || !url || !token) {
      box.textContent = '未连接。连接后即使 app 被系统清掉，也会由 Cloudflare 推送。';
      return;
    }
    try {
      var s = await api('/api/status');
      var serverChance = s.settings && s.settings.sendChance !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(s.settings.sendChance))))
        : sendChance();
      box.textContent = '已连接 · ' + s.deviceCount + ' 台设备 · 下次 ' + formatNext(s.nextAt) +
        ' · 主动概率 ' + serverChance + '%' +
        ' · 活跃消息库 ' + (s.settings && s.settings.poolCount || 0) + ' 条';
    } catch (e) {
      box.textContent = '已保存连接信息，但暂时连不上 Worker：' + e.message;
    }
  }

  function ensureiOSHint() {
    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS && !isStandalone()) {
      throw new Error('iPhone 必须先把 Love 添加到主屏幕，再从主屏幕打开，才能使用后台推送。');
    }
  }

  function withTimeout(promise, ms, message) {
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error(message)); }, ms);
      })
    ]);
  }

  async function doSubscribe(publicKey) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('这个浏览器不支持 Web Push');
    }
    if (Notification.permission !== 'granted') throw new Error('通知权限未开启');
    var reg = await withTimeout(navigator.serviceWorker.ready, 12000, 'Service Worker 还没有准备好，请刷新页面再试');
    var sub = await reg.pushManager.getSubscription();
    var keyBytes = urlBase64ToBytes(publicKey);
    if (sub) {
      try {
        var oldKey = sub.options && sub.options.applicationServerKey;
        if (oldKey) {
          var old = new Uint8Array(oldKey);
          var same = old.length === keyBytes.length;
          for (var i = 0; same && i < old.length; i++) same = old[i] === keyBytes[i];
          if (!same) {
            await sub.unsubscribe();
            sub = null;
          }
        }
      } catch (e) {}
    }
    if (!sub) {
      sub = await withTimeout(reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes
      }), 18000, '浏览器推送服务没有响应（国内网络可能连不上 FCM，请换网络或改用 iPhone 主屏 PWA）');
    }
    return sub;
  }

  function setBusy(busy, label) {
    state.busy = busy;
    var btn = document.getElementById('cfp-connect');
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? (label || '连接中…') : '保存并开启';
    }
  }

  async function connect() {
    if (state.busy) return;
    setBusy(true);
    var permissionPromise = null;
    try {
      ensureiOSHint();
      if (!('Notification' in window)) throw new Error('这个浏览器不支持通知');
      if (Notification.permission !== 'granted') {
        permissionPromise = Notification.requestPermission();
      }
      var cfg = readFields();
      var conf = await api('/api/config');
      if (!conf.publicKey) throw new Error('Worker 没有配置 VAPID 公钥');
      var perm = permissionPromise ? await permissionPromise : Notification.permission;
      if (perm !== 'granted') throw new Error('通知权限未开启，请到系统设置里允许 Love 发送通知');
      var sub = await doSubscribe(conf.publicKey);
      var body = settingsBody();
      body.subscription = sub.toJSON();
      body.deviceId = deviceId();
      body.label = (navigator.platform || '') + ' · ' + (navigator.userAgent || '').slice(0, 80);
      var data = await api('/api/register', { method: 'POST', body: body });
      storeSet(K_ON, '1');
      if (!storeGet(K_LAST, '')) {
        try {
          var st = await api('/api/status');
          storeSet(K_LAST, String(st.maxMessageId || 0));
        } catch (e) {}
      }
      await autoSyncPool();
      notify('Cloudflare 后台保活已开启', 'success', 2600);
      renderStatus();
    } catch (e) {
      notify('开启失败：' + e.message, 'error', 5000);
      renderStatus();
    } finally {
      setBusy(false);
    }
  }

  async function testPush() {
    if (state.busy) return;
    setBusy(true, '发送中…');
    try {
      var cfg = readFields();
      await api('/api/test', { method: 'POST', body: {} });
      notify('测试通知已发出，请查看通知栏', 'success', 3000);
    } catch (e) {
      notify('测试失败：' + e.message, 'error', 4500);
    } finally {
      setBusy(false);
    }
  }

  /* v128：本机已生成消息、但本机弹不出通知时的兜底：让 Worker 补一条只弹通知的 Web Push */
  async function localNotify(title, body) {
    if (!storeGet(K_ON, '0')) return false;
    try {
      var res = await api('/api/local-notify', {
        method: 'POST',
        body: {
          title: String(title || '传讯').slice(0, 60),
          body: String(body || '对方发来了消息').slice(0, 160),
          url: location.href
        }
      });
      return !!(res && res.ok);
    } catch (e) {
      return false;
    }
  }

  async function syncPool() {
    if (state.busy) return;
    setBusy(true, '同步中…');
    try {
      readFields();
      var pool = await readReplyPool();
      await syncSettings(pool, false);
    } catch (e) {
      notify('同步失败：' + e.message, 'error', 4500);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (state.busy) return;
    setBusy(true, '断开中…');
    try {
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (sub) {
        try {
          await api('/api/unregister', { method: 'POST', body: { endpoint: sub.endpoint } });
        } catch (e) {}
        try { await sub.unsubscribe(); } catch (e) {}
      }
      try {
        await api('/api/settings', { method: 'POST', body: settingsBody({ enabled: false }) });
      } catch (e) {}
      storeSet(K_ON, '0');
      notify('已断开 Cloudflare 后台推送', 'info');
      renderStatus();
    } catch (e) {
      notify('断开失败：' + e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function openSettings() {
    var overlay = document.getElementById('cf-push-modal');
    if (!overlay) return;
    setFields();
    overlay.style.display = 'flex';
    overlay.classList.add('open');
    document.body.classList.add('cf-push-modal-open');
    renderStatus();
  }

  function closeSettings() {
    var overlay = document.getElementById('cf-push-modal');
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.style.display = 'none';
    document.body.classList.remove('cf-push-modal-open');
  }

  function paintServerReply() {
    var row = document.getElementById('server-reply-toggle');
    if (!row) return;
    var sw = row.querySelector('.setting-pill-switch');
    if (sw) sw.classList.toggle('active', !!(typeof settings !== 'undefined' && settings && settings.serverReplyEnabled));
  }

  function bind() {
    var row = document.getElementById('open-cloud-push-row');
    if (row && row.dataset.cfpBound !== '1') {
      row.dataset.cfpBound = '1';
      row.addEventListener('click', function (e) {
        if (e.target.closest('button,a,input,label')) return;
        openSettings();
      });
    }
    var openBtn = document.getElementById('open-cloud-push-btn');
    if (openBtn) openBtn.onclick = function (e) { e.stopPropagation(); openSettings(); };
    var close = document.getElementById('cfp-close');
    if (close) close.onclick = closeSettings;
    var connectBtn = document.getElementById('cfp-connect');
    if (connectBtn) connectBtn.onclick = connect;
    var testBtn = document.getElementById('cfp-test');
    if (testBtn) testBtn.onclick = testPush;
    var syncBtn = document.getElementById('cfp-sync');
    if (syncBtn) syncBtn.onclick = syncPool;
    var offBtn = document.getElementById('cfp-disable');
    if (offBtn) offBtn.onclick = disconnect;
    var quietToggle = document.getElementById('cfp-quiet-toggle');
    if (quietToggle && quietToggle.dataset.cfpBound !== '1') {
      quietToggle.dataset.cfpBound = '1';
      quietToggle.addEventListener('click', function () {
        storeSet(K_QON, quietEnabled() ? '0' : '1');
        paintQuietSwitch();
        try {
          readFields();
          if (storeGet(K_ON, '0')) syncSettings(null, true).catch(function () {});
        } catch (e) {}
      });
    }
    var chanceSlider = document.getElementById('cfp-chance');
    if (chanceSlider && chanceSlider.dataset.cfpBound !== '1') {
      chanceSlider.dataset.cfpBound = '1';
      var onChance = function () {
        var v = Math.max(0, Math.min(100, Math.round(Number(chanceSlider.value) || 0)));
        storeSet(K_CHANCE, v);
        paintChance();
        try {
          if (storeGet(K_ON, '0')) syncSettings(null, true).catch(function () {});
        } catch (e) {}
      };
      chanceSlider.addEventListener('input', function () {
        var v = Math.max(0, Math.min(100, Math.round(Number(chanceSlider.value) || 0)));
        storeSet(K_CHANCE, v);
        paintChance();
      });
      chanceSlider.addEventListener('change', onChance);
    }
    var serverToggle = document.getElementById('server-reply-toggle');
    if (serverToggle && serverToggle.dataset.cfpBound !== '1') {
      serverToggle.dataset.cfpBound = '1';
      serverToggle.addEventListener('click', function () {
        if (typeof settings === 'undefined' || !settings) return;
        settings.serverReplyEnabled = !settings.serverReplyEnabled;
        try {
          if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
          else if (typeof window.saveData === 'function') window.saveData();
        } catch (e) {}
        paintServerReply();
        if (settings.serverReplyEnabled && !storeGet(K_ON, '0')) {
          notify('云端代答已开；还要先连接 Cloudflare 才会生效', 'info', 3200);
        }
      });
    }
    paintServerReply();
    var overlay = document.getElementById('cf-push-modal');
    if (overlay) overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSettings();
    });
    renderStatus();
  }

  function newTurnId() {
    try {
      if (crypto.randomUUID) return 'turn-' + crypto.randomUUID();
    } catch (e) {}
    return 'turn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function cancelPendingReply() {
    var ids = state.pendingTurns.slice();
    state.pendingTurns = [];
    ids.forEach(function (id) {
      api('/api/reply-cancel', { method: 'POST', body: { turnId: id } }).catch(function () {});
    });
  }

  /* 本机发完消息后，让 Cloudflare 排一条延迟回复；本机真的回复时 core.js 会调 cancelPendingReply */
  function scheduleReply() {
    var s = (typeof settings !== 'undefined' && settings) || {};
    if (!s.serverReplyEnabled) return;
    if (s.replyEnabled === false) return;
    if (!storeGet(K_ON, '0')) return;
    var min = Number(s.replyDelayMin);
    var max = Number(s.replyDelayMax);
    if (!isFinite(min) || min < 0) min = 3000;
    if (!isFinite(max) || max < min) max = 7000;
    var waitMs = s.waitUntilDoneEnabled ? Math.max(0, Number(s.waitUntilDoneSeconds) || 5) * 1000 : 0;
    var delayMs = waitMs + min + Math.random() * Math.max(0, max - min) + 1500;
    delayMs = Math.max(2500, Math.min(25000, delayMs));
    cancelPendingReply();
    var turnId = newTurnId();
    state.pendingTurns.push(turnId);
    if (state.pendingTurns.length > 6) state.pendingTurns.shift();
    api('/api/reply', {
      method: 'POST',
      body: {
        turnId: turnId,
        delay: Math.round(delayMs / 1000),
        deviceId: deviceId()
      }
    }).catch(function () {
      state.pendingTurns = state.pendingTurns.filter(function (id) { return id !== turnId; });
    });
  }

  function heartbeat() {
    if (!storeGet(K_ON, '0')) return;
    var now = Date.now();
    if (state.lastHeartbeat && now - state.lastHeartbeat < 45000) return;
    state.lastHeartbeat = now;
    var st = {};
    try {
      if (window.KeepAlive && typeof window.KeepAlive.status === 'function') st = window.KeepAlive.status() || {};
    } catch (e) {}
    api('/api/heartbeat', {
      method: 'POST',
      body: {
        alive: true,
        visible: !document.hidden,
        mode: st.code || st.state || 'unknown',
        deviceId: deviceId(),
        at: now
      }
    }).catch(function () {});
  }

  function handlePush(payload) {
    if (!payload) return;
    if (payload.type === 'ovo-test') return;
    /* Cloudflare 只负责弹通知（本机已经有这条消息），不要重复写进聊天 */
    if (payload.type === 'ovo-local-notify') return;
    pullPayload({
      id: payload.id,
      text: payload.body,
      createdAt: payload.createdAt
    });
    renderStatus();
  }

  function init() {
    bind();
    window.addEventListener('ovo-settings-ready', paintServerReply);
    if (!storeGet(K_ON, '0')) return;
    try {
      navigator.serviceWorker.addEventListener('message', function (event) {
        var d = event.data || {};
        if (d.type === 'ovo-push-message') handlePush(d.payload);
        if (d.type === 'ovo-open-inbox') pullInbox();
      });
    } catch (e) {}
    setTimeout(function () {
      autoSyncPool();
      pullInbox();
      heartbeat();
    }, 1200);
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(function () {
      if (!document.hidden) pullInbox();
    }, 120000);
    if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = setInterval(heartbeat, 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        pullInbox();
        autoSyncPool();
        heartbeat();
      }
    });
    window.addEventListener('focus', pullInbox);
    window.addEventListener('ovo-keepalive-state', heartbeat);
  }

  window.CloudPush = {
    init: init,
    openSettings: openSettings,
    closeSettings: closeSettings,
    pullInbox: pullInbox,
    connect: connect,
    disconnect: disconnect,
    test: testPush,
    syncPool: syncPool,
    renderStatus: renderStatus,
    scheduleReply: scheduleReply,
    cancelPendingReply: cancelPendingReply,
    localNotify: localNotify,
    heartbeat: heartbeat
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 700); });
  } else {
    setTimeout(init, 700);
  }
})();
