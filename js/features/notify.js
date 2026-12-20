/* 传讯 · 系统通知（Service Worker 优先；iOS 主屏 PWA 必须走 SW 才能弹通知） */
(function () {
  'use strict';
  var ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#1b1d20"/><text x="32" y="42" font-family="system-ui" font-size="18" font-weight="700" fill="#ffffff" text-anchor="middle">CX</text></svg>');
  var reg = null, asked = false;

  var swReg = null;
  if ('serviceWorker' in navigator) {
    try {
      /* updateViaCache: none —— 每次都绕过 HTTP 缓存检查 sw.js 本身；
         注册后立刻 update()，之后每 30 分钟、每次回到前台都主动查一次更新 */
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) {
        swReg = r;
        reg = r;
        r.update().catch(function () {});
        setInterval(function () { r.update().catch(function () {}); }, 30 * 60 * 1000);
      }).catch(function () {});
      navigator.serviceWorker.ready.then(function (r) { reg = r; }).catch(function () {});
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && swReg) swReg.update().catch(function () {});
      });
      /* 新版本接管后自动重载一次，避免主屏里一直跑旧页面；带防循环保护 */
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) return;
        var key = 'sw-reload-once';
        try {
          if (sessionStorage.getItem(key) === '1') return;
          sessionStorage.setItem(key, '1');
          setTimeout(function () { sessionStorage.removeItem(key); }, 15000);
        } catch (e) {}
        setTimeout(function () { location.reload(); }, 600);
      });
    } catch (e) {}
  }

  function granted() {
    try { return ('Notification' in window) && Notification.permission === 'granted'; } catch (e) { return false; }
  }

  function push(title, body, url) {
    var opt = {
      body: body || '',
      tag: 'peer-msg',
      renotify: true,
      icon: ICON,
      badge: ICON,
      data: { url: url || location.href }
    };
    function fallback() {
      try { if (granted()) new Notification(title || '传讯', opt); } catch (e) {}
    }
    if (reg && reg.showNotification) {
      try { reg.showNotification(title || '传讯', opt).catch(fallback); return true; } catch (e) {}
    }
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (r) {
        if (r && r.showNotification) {
          try { r.showNotification(title || '传讯', opt).catch(fallback); return; } catch (e) {}
        }
        fallback();
      }).catch(fallback);
      return true;
    }
    fallback();
    return false;
  }

  function ask() {
    if (asked) return;
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'default') return;
    asked = true;
    try {
      var p = Notification.requestPermission();
      if (p && p.then) {
        p.then(function (perm) {
          if (perm === 'granted') {
            try { AppStore.setItem('notifEnabled', '1'); } catch (e) {}
            syncToggle();
            if (typeof showNotification === 'function') showNotification('系统通知已开启', 'success', 2200);
          }
        });
      }
    } catch (e) {}
  }

  /* iOS 只认真实手势里的授权请求 */
  ['pointerdown', 'touchstart', 'click'].forEach(function (t) {
    document.addEventListener(t, function () { setTimeout(ask, 0); }, false);
  });

  /* 授权成功后默认开启提醒，并把设置里的开关状态同步过来 */
  function syncToggle() {
    try {
      var t = document.getElementById('notif-permission-toggle');
      var s2 = document.getElementById('notif-status-text');
      var on = granted() && AppStore.getItem('notifEnabled') !== '0';
      if (t) t.checked = on;
      if (s2 && on) s2.textContent = '已开启 — 页面在后台时收到消息会弹出系统通知';
    } catch (e) {}
  }
  function ensureDefault() {
    try {
      if (granted() && AppStore.getItem('notifEnabled') === null) AppStore.setItem('notifEnabled', '1');
    } catch (e) {}
    syncToggle();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(ensureDefault, 900); });
  } else {
    setTimeout(ensureDefault, 900);
  }

  window.TransmitNotify = { push: push, ask: ask, granted: granted, sync: syncToggle };

  /* 覆盖站内「对方消息到达」通知：SW 优先，不再依赖 iOS 不支持的 new Notification */
  window._sendPartnerNotification = function (title, body) {
    try {
      var en = AppStore.getItem('notifEnabled');
      if (en === '0') return;                 /* 默认开启，只有手动关过才不提醒 */
      if (!document.hidden) return;           /* 前台不弹系统通知 */
      if (!granted()) return;
      push(title || '传讯', body || '对方发来了消息');
    } catch (e) {}
  };
})();