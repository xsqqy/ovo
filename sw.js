/* ============================================================
   传讯 Service Worker —— 稳定驻留版
   目标：绝不因为更新而打断正在使用的页面，除非用户手动「强制更新」
   策略：
     1. install 只预缓存，不 skipWaiting，不抢班
     2. activate 清旧缓存，但不 clients.claim()，不在运行中夺权
     3. HTML / JS / CSS 一律 network-first + no-store，内容永远最新
     4. 新 SW 排队等待，等所有页面关闭后自然接管
   ============================================================ */
var SW_VERSION = '2026-12-23.110';
var CACHE = 'chuanxun-shell-' + SW_VERSION;
var PRECACHE = [
  './', './index.html', './manifest.webmanifest', './lockscreen.html',
  './assets/icon-love-192.png', './assets/icon-love-512.png',
  './assets/apple-touch-icon.png', './assets/favicon-love-32.png', './assets/favicon-love-64.png',
  './vendor/fontawesome/css/all.min.css',
  './vendor/fontawesome/webfonts/fa-solid-900.woff2',
  './vendor/fontawesome/webfonts/fa-regular-400.woff2',
  './vendor/fontawesome/webfonts/fa-brands-400.woff2',
  './vendor/fontawesome/webfonts/fa-v4compatibility.woff2',
  './vendor/lib/localforage.min.js',
  './vendor/lib/jszip.min.js'
];

/* ---------- install：只预缓存，绝不抢班（等所有页面关闭后自然接管） ---------- */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      var jobs = PRECACHE.map(function (u) {
        return fetch(new Request(u, { cache: 'reload' }))
          .then(function (r) { if (r && (r.ok || r.type === 'opaque')) return c.put(u, r); })
          .catch(function () {});
      });
      /* v107：把 index.html 里当前版本的 JS/CSS 一并预缓存，
         这样首次装好 SW 后即使关闭网页、断网重开，聊天/朋友圈/通话等模块也不会缺脚本 */
      jobs.push(
        fetch(new Request('./index.html', { cache: 'reload' }))
          .then(function (r) { return r.text(); })
          .then(function (html) {
            var build = (html.match(/var BUILD = '([^']+)'/) || [])[1] || SW_VERSION;
            var urls = {};
            var reCss = /href="(css\/[^"?]+?\.css)(?:\?v=[^"]*)?"/g;
            var reJs = /"(js\/[^"]+?\.js)"/g;
            var m;
            while ((m = reCss.exec(html))) urls[m[1] + '?v=' + build] = 1;
            while ((m = reJs.exec(html))) urls[m[1] + '?v=' + build] = 1;
            return Promise.all(Object.keys(urls).map(function (u) {
              return fetch(new Request(u, { cache: 'reload' }))
                .then(function (res) { if (res && res.ok) return c.put(u, res); })
                .catch(function () {});
            }));
          })
          .catch(function () {})
      );
      return Promise.all(jobs);
    }).catch(function () {})
  );
});

/* ---------- activate：清旧版本缓存 + 立刻接管 + 通知刷新 ---------- */
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('chuanxun-shell-') === 0 && k !== CACHE) return caches.delete(k);
      }));
    }).then(function () {
      /* v107：新 SW 立即接管当前页面，让本次会话加载的脚本/样式即时进入缓存，
         不刷新页面、不打断使用；这样关闭网页后离线重开也有完整功能 */
      try { return self.clients.claim(); } catch (err) { return Promise.resolve(); }
    }).then(function () {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    }).then(function (list) {
      list.forEach(function (client) {
        try { client.postMessage({ type: 'SW_UPDATED', version: SW_VERSION }); } catch (err) {}
      });
    }).catch(function () {})
  );
});

/* ---------- fetch：网络优先，离线回退缓存 ---------- */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;      // 外部资源交给浏览器
  if (url.pathname.slice(-6) === '/sw.js') return;       // sw.js 本身不进缓存

  var isNav = req.mode === 'navigate';
  var versioned = url.searchParams.has('v') || url.pathname.indexOf('/vendor/') !== -1;

  /* 带 ?v= 版本号的 JS/CSS 与 vendor 目录：内容不变，缓存优先（秒开）；没命中再走网络 */
  if (versioned && !isNav) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); }).catch(function () {});
          }
          return res;
        }).catch(function () { return Response.error(); });
      })
    );
    return;
  }

  var mustFresh = isNav || req.destination === 'script' ||
                  req.destination === 'style' || req.destination === 'worker' ||
                  req.destination === 'document';
  var netOpts = mustFresh ? { cache: 'no-store' } : { cache: 'no-cache' };

  e.respondWith(
    fetch(req, netOpts).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) {
          c.put(req, copy).catch(function () {});
        }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (isNav) {
          return caches.match('./index.html', { ignoreSearch: true }).then(function (shell) {
            return shell || caches.match('./', { ignoreSearch: true });
          }).then(function (shell) {
            if (shell) return shell;
            return new Response(
              '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
              '<title>离线</title><body style="font-family:system-ui;color:#111;background:#fafbfc;display:grid;place-items:center;height:100vh;margin:0">' +
              '<div style="text-align:center"><p style="font-size:15px;letter-spacing:.08em">暂无网络连接</p>' +
              '<p style="font-size:12px;color:#999;letter-spacing:.08em">恢复网络后刷新即可</p></div></body>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          });
        }
        return Response.error();
      });
    })
  );
});

/* ---------- 只有页面/旧版本显式请求时才接管（新页面不会发，只在迁移时被旧代码触发一次） ---------- */
self.addEventListener('message', function (event) {
  var data = event.data || {};
  if (data.type === 'SKIP_WAITING') return self.skipWaiting();

  if (data.type === 'CHECK_UPDATE') {
    event.waitUntil(self.registration.update().catch(function () {}));
  }
  if (data.type === 'GET_VERSION' && event.source) {
    try { event.source.postMessage({ type: 'SW_VERSION', version: SW_VERSION }); } catch (err) {}
  }
});

/* ---------- Web Push：Cloudflare 后台消息在锁屏/后台到达 ---------- */
self.addEventListener('push', function (e) {
  var payload = {};
  try { payload = e.data ? e.data.json() : {}; } catch (err) {
    try { payload = { body: e.data ? e.data.text() : '' }; } catch (err2) {}
  }
  var title = payload.title || 'Love';
  var url = payload.url || './';
  var options = {
    body: payload.body || '对方发来了消息',
    tag: 'ovo-msg-' + (payload.id || 'latest'),
    renotify: true,
    icon: './assets/icon-love-192.png',
    badge: './assets/favicon-love-64.png',
    data: { url: url, id: payload.id || 0, createdAt: payload.createdAt || 0 }
  };
  if (payload.createdAt) options.timestamp = Number(payload.createdAt) * 1000;
  e.waitUntil(
    (async function () {
      try {
        var list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (var i = 0; i < list.length; i++) {
          if (list[i].visibilityState === 'visible' && list[i].postMessage) {
            list[i].postMessage({ type: 'ovo-push-message', payload: payload });
            break;
          }
        }
      } catch (err) {}
      return self.registration.showNotification(title, options);
    })()
  );
});

/* ---------- 点击通知：已有窗口就聚焦，没有就打开 ---------- */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) ? e.notification.data.url : './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if ('focus' in c) {
          try { c.postMessage({ type: 'ovo-open-inbox' }); } catch (err) {}
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
