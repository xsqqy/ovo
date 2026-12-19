// 缓存版本号：每次大改可递增；页面会自动检测并刷新到最新版本
const CACHE_NAME = 'illusion-chat-shell-v5';
const SHELL_ASSETS = ['./', './index.html', './manifest.json', './icon.png', './silence.mp3'];
const NETWORK_TIMEOUT = 4500;

// 1. 安装阶段：预缓存离线骨架 + 立即跳过等待
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => Promise.all(
                SHELL_ASSETS.map(url => cache.add(url).catch(() => {}))
            ))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

// 2. 激活阶段：清掉旧版本缓存，并立刻接管当前所有页面
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => Promise.all(
            cacheNames.map(cacheName => {
                if (cacheName !== CACHE_NAME) return caches.delete(cacheName);
            })
        )).then(() => self.clients.claim())
    );
});

// 3. 抓取阶段：同源资源网络优先（带超时兜底），断网时回退缓存
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // 第三方接口 / 音乐直链直接走网络

    const isNavigate = request.mode === 'navigate';

    const networkFirst = fetch(request)
        .then(response => {
            if (response && response.ok) {
                const clone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(request, clone)).catch(() => {});
            }
            return response;
        });

    const timeoutFallback = new Promise(resolve => {
        setTimeout(() => resolve(null), NETWORK_TIMEOUT);
    });

    event.respondWith(
        Promise.race([networkFirst, timeoutFallback])
            .then(response => {
                if (response) return response;
                // 网络超时：优先用缓存，同时让网络请求继续写入缓存
                return caches.match(request).then(cached => {
                    if (cached) return cached;
                    return networkFirst.catch(() => {
                        if (isNavigate) return caches.match('./index.html');
                        return Response.error();
                    });
                });
            })
            .catch(() => {
                return caches.match(request).then(cached => {
                    if (cached) return cached;
                    if (isNavigate) return caches.match('./index.html');
                    return Response.error();
                });
            })
    );
});

// 4. 页面通知新 SW 立即接管
self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// 5. 系统通知点击：聚焦或打开应用
self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            for (var i = 0; i < clientList.length; i++) {
                var client = clientList[i];
                if ('focus' in client) return client.focus();
            }
            if (clients.openWindow) return clients.openWindow('./index.html');
        })
    );
});
