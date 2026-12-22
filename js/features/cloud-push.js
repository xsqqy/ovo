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
  var K_MIN_MIG = 'cfPushMinFloorV127';

  var DEFAULT_MIN = 120;
  var DEFAULT_MAX = 300;
  var DEFAULT_QS = '23:00';
  var DEFAULT_QE = '08:00';

  var state = {
    busy: false,
    pulling: false,
    timer: null,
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

  function isStandalone() {
    try {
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
  }

  function readFields() {
    var urlEl = document.getElementById('cfp-url');
    var tokenEl = document.getElementById('cfp-token');
    var minEl = document.getElementById('cfp-min');
    var maxEl = document.getElementById('cfp-max');
    var qsEl = document.getElementById('cfp-quiet-start');
    var qeEl = document.getElementById('cfp-quiet-end');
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
    storeSet(K_URL, url);
    storeSet(K_TOKEN, token);
    storeSet(K_MIN, min);
    storeSet(K_MAX, max);
    storeSet(K_QS, qs);
    storeSet(K_QE, qe);
    return {
      url: url,
      token: token,
      minInterval: min,
      maxInterval: max,
      quietStart: qs,
      quietEnd: qe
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
    return '已连接 · 每 ' + intervalText(storeGet(K_MIN, 120)) + '–' +
      intervalText(storeGet(K_MAX, 300)) + ' · ' +
      storeGet(K_QS, '23:00') + ' 至 ' + storeGet(K_QE, '08:00') + ' 免打扰';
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
      box.textContent = '已连接 · ' + s.deviceCount + ' 台设备 · 下次 ' + formatNext(s.nextAt) +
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
    var overlay = document.getElementById('cf-push-modal');
    if (overlay) overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSettings();
    });
    renderStatus();
  }

  function handlePush(payload) {
    if (!payload) return;
    if (payload.type === 'ovo-test') return;
    pullPayload({
      id: payload.id,
      text: payload.body,
      createdAt: payload.createdAt
    });
    renderStatus();
  }

  function init() {
    bind();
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
    }, 1200);
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(function () {
      if (!document.hidden) pullInbox();
    }, 120000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        pullInbox();
        autoSyncPool();
      }
    });
    window.addEventListener('focus', pullInbox);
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
    renderStatus: renderStatus
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 700); });
  } else {
    setTimeout(init, 700);
  }
})();
