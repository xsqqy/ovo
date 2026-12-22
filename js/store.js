/* ===== 本地存储适配层：全部数据存 IndexedDB，不再写 localStorage =====
   用法与 localStorage 完全一致（getItem / setItem / removeItem / clear / key / length），
   内存缓存同步读写，IndexedDB 异步落盘，页面刷新后自动恢复。
   旧版本遗留在 localStorage 里的数据会在首次启动时迁移进 IndexedDB 并清空。 */
(function () {
    'use strict';

    var DB_NAME = 'doubao_store';
    var DB_VER = 1;
    var STORE = 'kv';

    var nativeLS = null;
    try { nativeLS = window.localStorage; } catch (e) { nativeLS = null; }

    var mem = Object.create(null);
    var facade;
    var db = null;
    var pending = Object.create(null);
    var pendingClear = false;
    var writeTimer = null;
    var hydrated = false;

    var readyResolve;
    var ready = new Promise(function (res) { readyResolve = res; });

    var proto = {
        getItem: function (k) {
            k = String(k);
            return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
        },
        setItem: function (k, v) {
            k = String(k);
            v = String(v);
            if (mem[k] === v) return;
            mem[k] = v;
            defineKey(k, v);
            schedule(k);
        },
        removeItem: function (k) {
            k = String(k);
            if (!Object.prototype.hasOwnProperty.call(mem, k)) return;
            delete mem[k];
            try { delete facade[k]; } catch (e) {}
            schedule(k);
        },
        clear: function () {
            Object.keys(mem).forEach(function (k) {
                delete mem[k];
                try { delete facade[k]; } catch (e) {}
            });
            pending = Object.create(null);
            pendingClear = true;
            schedule('*');
        },
        key: function (i) {
            var ks = Object.keys(mem);
            i = Number(i) || 0;
            return i >= 0 && i < ks.length ? ks[i] : null;
        }
    };
    Object.defineProperty(proto, 'length', {
        get: function () { return Object.keys(mem).length; }
    });

    function defineKey(k, v) {
        if (k === '__proto__') return;
        try {
            Object.defineProperty(facade, k, {
                value: v, writable: true, enumerable: true, configurable: true
            });
        } catch (e) {
            try { facade[k] = v; } catch (e2) {}
        }
    }

    function schedule(key) {
        if (key !== '*') pending[key] = 1;
        if (writeTimer) return;
        writeTimer = setTimeout(function () {
            writeTimer = null;
            flushWrites();
        }, 160);
    }

    function openDB() {
        return new Promise(function (res) {
            if (!window.indexedDB) return res(null);
            var req;
            try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { return res(null); }
            req.onupgradeneeded = function () {
                var d = req.result;
                if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
            };
            req.onsuccess = function () { res(req.result); };
            req.onerror = function () { res(null); };
            req.onblocked = function () { res(null); };
        });
    }

    function readAll(d) {
        return new Promise(function (res) {
            var out = {};
            try {
                var tx = d.transaction(STORE, 'readonly');
                var st = tx.objectStore(STORE);
                var cur = st.openCursor();
                cur.onsuccess = function () {
                    var c = cur.result;
                    if (c) { out[c.key] = c.value; c.continue(); } else { res(out); }
                };
                cur.onerror = function () { res(out); };
            } catch (e) { res(out); }
        });
    }

    function putMany(d, obj) {
        return new Promise(function (res) {
            var keys = Object.keys(obj);
            if (!keys.length) return res(true);
            try {
                var tx = d.transaction(STORE, 'readwrite');
                var st = tx.objectStore(STORE);
                keys.forEach(function (k) { st.put(obj[k], k); });
                tx.oncomplete = function () { res(true); };
                tx.onerror = function () { res(false); };
                tx.onabort = function () { res(false); };
            } catch (e) { res(false); }
        });
    }

    function flushWrites() {
        if (!db) return Promise.resolve(false);
        var clearFlag = pendingClear;
        pendingClear = false;
        var keys = Object.keys(pending);
        pending = Object.create(null);
        if (!clearFlag && !keys.length) return Promise.resolve(true);
        return new Promise(function (res) {
            try {
                var tx = db.transaction(STORE, 'readwrite');
                var st = tx.objectStore(STORE);
                if (clearFlag) st.clear();
                keys.forEach(function (k) {
                    if (Object.prototype.hasOwnProperty.call(mem, k)) st.put(mem[k], k);
                    else st.delete(k);
                });
                tx.oncomplete = function () { res(true); };
                tx.onerror = function () { res(false); };
                tx.onabort = function () { res(false); };
            } catch (e) { res(false); }
        });
    }

    /* 把旧 localStorage 里的数据搬进 IndexedDB，再清掉 localStorage */
    function adoptLegacy() {
        if (!nativeLS || !db) return Promise.resolve();
        var add = {};
        try {
            var total = nativeLS.length;
            for (var i = 0; i < total; i++) {
                var k = nativeLS.key(i);
                if (k == null) continue;
                /* v103：消息日记必须留在 localStorage 里当同步兜底，不搬走也不删 */
                if (k.indexOf('OVO_MSG_JOURNAL_') === 0) continue;
                /* v106：__ovo_ 前缀是给「重载后仍要立刻读到」的关键时间戳做同步镜像的，同样不搬走 */
                if (k.indexOf('__ovo_') === 0) continue;
                if (Object.prototype.hasOwnProperty.call(mem, k)) continue;
                var v = nativeLS.getItem(k);
                if (v == null) continue;
                mem[k] = v;
                defineKey(k, v);
                add[k] = v;
            }
        } catch (e) {}
        var done = (db && Object.keys(add).length) ? putMany(db, add) : Promise.resolve(true);
        return done.then(function () {
            /* v103：只清掉已经搬进 IndexedDB 的键。原来直接 nativeLS.clear() 会把
               所有 localStorage 一起铲掉（包括消息日记这种同步兜底副本）。 */
            try {
                Object.keys(add).forEach(function (k) { nativeLS.removeItem(k); });
            } catch (e) {}
        });
    }

    function hydrate() {
        return openDB().then(function (d) {
            db = d;
            if (!db) return adoptLegacy().then(function () { return null; });
            return readAll(db).then(function (obj) {
                Object.keys(obj).forEach(function (k) {
                    mem[k] = obj[k];
                    defineKey(k, obj[k]);
                });
                return adoptLegacy();
            });
        }).catch(function () {
            return adoptLegacy();
        }).then(function () {
            hydrated = true;
            readyResolve(facade);
        });
    }

    facade = Object.create(proto);
    try {
        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get: function () { return facade; }
        });
    } catch (e) {
        try { window.localStorage = facade; } catch (e2) {}
    }
    window.AppStore = facade;
    /* v103：把真实 localStorage 暴露给内核用。window.localStorage 被 AppStore 代理了，
       消息日记需要真正的同步存储做兜底。 */
    window.__ovoRawLS = nativeLS;

    /* ---- 延迟 DOMContentLoaded：脚本按顺序动态加载，DOM 已解析完但事件早已触发 ---- */
    var dclQueue = [];
    var loadQueue = [];
    var origDocAdd = document.addEventListener.bind(document);
    var origWinAdd = window.addEventListener.bind(window);

    document.addEventListener = function (type, fn, opt) {
        if (type === 'DOMContentLoaded' && document.readyState !== 'loading') {
            dclQueue.push(fn);
            return;
        }
        return origDocAdd(type, fn, opt);
    };
    window.addEventListener = function (type, fn, opt) {
        if (type === 'DOMContentLoaded' && document.readyState !== 'loading') {
            dclQueue.push(fn);
            return;
        }
        if (type === 'load' && document.readyState === 'complete') {
            loadQueue.push(fn);
            return;
        }
        return origWinAdd(type, fn, opt);
    };

    var flushing = false;
    function flushDeferred() {
        if (flushing) return;
        flushing = true;
        var list = dclQueue.slice();
        dclQueue.length = 0;
        var docEv = new Event('DOMContentLoaded');
        list.forEach(function (fn) {
            try { fn.call(document, docEv); } catch (e) { console.error('[AppStore] init error', e); }
        });
        var l = loadQueue.slice();
        loadQueue.length = 0;
        var winEv = new Event('load');
        l.forEach(function (fn) {
            try { fn.call(window, winEv); } catch (e) { console.error('[AppStore] load error', e); }
        });
        flushing = false;
    }

    window.DoubaoStore = {
        ready: ready,
        flushDeferred: flushDeferred,
        flush: function () { return flushWrites(); },
        isHydrated: function () { return hydrated; },
        raw: function () {
            var o = {};
            Object.keys(mem).forEach(function (k) { o[k] = mem[k]; });
            return o;
        }
    };

    window.addEventListener('pagehide', function () { flushWrites(); });
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) flushWrites();
    });

    /* 兜底：即便加载器没调到 flushDeferred，页面也不会卡住不初始化 */
    ready.then(function () {
        setTimeout(flushDeferred, 6000);
    });

    hydrate();
})();
