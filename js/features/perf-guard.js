/* ============================================================
   perf-guard.js —— v91 稳定性兜底（防崩溃 / 防刷新风暴 / 流畅模式）
   1) 记录心跳：区分「用户主动刷新」和「页面被系统杀掉后重载」
   2) 连续异常重载 → 自动进流畅模式（关毛玻璃与长动画），避免越崩越卡
   3) 全局错误捕获：只记录 + 轻提示，不再让一个报错带崩整页
   4) ovoReload()：所有「确实要刷新」的地方统一走这里，禁止重复触发
   ============================================================ */
(function () {
    'use strict';

    if (window.__ovoPerfGuard) return;
    window.__ovoPerfGuard = true;

    var K_BOOT = 'ovo:boot';
    var K_BEAT = 'ovo:beat';
    var K_INTENT = 'ovo:intent';
    var K_CRASH = 'ovo:crash';
    var K_PERF = 'ovo:perf';

    var now = Date.now();

    function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
    function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { } }
    function lget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

    var K_CLEAN = 'ovo:clean';
    var K_LASTERR = 'ovo:lasterr';
    var prevBeat = parseInt(sget(K_BEAT) || '0', 10);
    var intentAt = parseInt(sget(K_INTENT) || '0', 10);
    var cleanAt = parseInt(sget(K_CLEAN) || '0', 10);
    var crashCount = parseInt(sget(K_CRASH) || '0', 10) || 0;
    var lastErrBefore = sget(K_LASTERR) || '';
    sset(K_LASTERR, '');

    /* 心跳很近、又没有「正常离开」标记、也不是我们主动刷新 → 判定为被系统杀掉 / 渲染崩溃 */
    var cleanExit = !!(cleanAt && now - cleanAt < 15000);
    var unexpected = !!(prevBeat && now - prevBeat < 15000 && !cleanExit && (!intentAt || now - intentAt > 20000));
    if (unexpected) {
        crashCount += 1;
    } else if (!prevBeat) {
        crashCount = 0;
    } else if (now - prevBeat > 60000) {
        crashCount = 0;
    }
    sset(K_CRASH, String(crashCount));
    sset(K_BOOT, String(now));
    sset(K_INTENT, '0');
    sset(K_CLEAN, '0');

    window.__ovoUnexpectedReload = unexpected;
    window.__ovoCrashCount = crashCount;
    window.__ovoLastError = lastErrBefore;

    /* ---------- 流畅模式 ---------- */
    var manual = lget(K_PERF) || '';
    function deviceLikelyWeak() {
        try {
            if (navigator.connection && navigator.connection.saveData) return true;
            if (navigator.deviceMemory && navigator.deviceMemory <= 3) return true;
            if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
        } catch (e) { }
        return false;
    }

    function applyPerf(mode, remember) {
        var lite = mode === 'lite';
        var root = document.documentElement;
        root.setAttribute('data-perf', lite ? 'lite' : 'full');
        if (remember) lset(K_PERF, lite ? 'lite' : 'full');
        try {
            window.dispatchEvent(new CustomEvent('ovo:perf', { detail: { lite: lite } }));
        } catch (e) { }
        return lite;
    }

    var startLite = manual === 'lite' || (manual !== 'full' && (crashCount >= 1 || deviceLikelyWeak()));
    applyPerf(startLite ? 'lite' : 'full', false);

    window.OvoPerf = {
        get: function () { return document.documentElement.getAttribute('data-perf') === 'lite'; },
        set: function (mode) { return applyPerf(mode, true); },
        toggle: function () { return applyPerf(!window.OvoPerf.get() ? 'lite' : 'full', true); }
    };

    /* ---------- 心跳（只在可见时写，避免后台无意义唤醒） ---------- */
    function beat() {
        if (document.hidden) return;
        sset(K_BEAT, String(Date.now()));
    }
    beat();
    /* v139：心跳从 3s 放宽到 5s，仍落在 15s 崩溃判定窗口内，
       但把 sessionStorage 同步写入减少约 40% */
    setInterval(beat, 5000);

    window.addEventListener('pagehide', function () {
        /* 正常离开：留一个「干净退出」标记，下一次进入就不会被误判成崩溃 */
        sset(K_CLEAN, String(Date.now()));
    });

    /* 页面不可见时暂停动画（星星/流光一直在跑，后台纯耗电） */
    document.addEventListener('visibilitychange', function () {
        try {
            if (document.hidden) document.documentElement.setAttribute('data-ovo-hidden', '1');
            else document.documentElement.removeAttribute('data-ovo-hidden');
        } catch (e) { }
    });

    /* 稳定运行 30 秒后清零崩溃计数 */
    setTimeout(function () {
        if (!document.hidden) sset(K_CRASH, '0');
    }, 30000);

    /* ---------- 统一刷新入口 ---------- */
    window.ovoReload = function (target, reason) {
        if (window.__ovoReloading) return false;
        window.__ovoReloading = true;
        sset(K_INTENT, String(Date.now()));
        var url = null;
        if (typeof target === 'string') {
            if (/^https?:/i.test(target)) url = target;
            else if (target.charAt(0) === '?' || target.charAt(0) === '/') url = location.pathname + target;
        }
        try { console.info('[ovo] reload:', reason || target || 'manual'); } catch (e) { }
        setTimeout(function () {
            try {
                if (url) location.replace(url);
                else location.reload();
            } catch (e) {
                try { location.href = url || location.href; } catch (e2) { }
            }
        }, 30);
        return true;
    };

    /* ---------- 全局错误：记录，不再让异常把整页带走 ---------- */
    var seen = {};
    var notified = 0;
    window.__ovoErrors = [];

    function report(kind, message, where) {
        var key = kind + '|' + String(message).slice(0, 120);
        if (seen[key]) return;
        seen[key] = 1;
        var item = { t: Date.now(), kind: kind, message: String(message).slice(0, 400), where: where || '' };
        window.__ovoErrors.push(item);
        if (window.__ovoErrors.length > 30) window.__ovoErrors.shift();
        try { sset(K_LASTERR, kind + '|' + item.message.slice(0, 160)); } catch (e) { }
        try { console.warn('[ovo:' + kind + ']', message, where || ''); } catch (e) { }

        /* 只提示一次，避免报错风暴刷屏 */
        if (notified < 1 && typeof window.showNotification === 'function') {
            notified++;
            try { window.showNotification('页面出现小问题，已自动处理', 'warning', 2600); } catch (e) { }
        }
    }

    window.addEventListener('error', function (e) {
        if (!e) return;
        /* 资源加载失败（img/script）也会走到这里，没有 message，不当成页面错误 */
        if (!e.message || e.message === 'Script error.') return;
        report('error', e.message, (e.filename || '') + ':' + (e.lineno || 0));
    }, true);

    window.addEventListener('unhandledrejection', function (e) {
        var r = e && e.reason;
        report('promise', (r && (r.message || r)) || 'unknown rejection', '');
    });

    window.addEventListener('DOMContentLoaded', function () {
        /* 把 ?fresh= / ?reset= 这类一次性参数从地址栏抹掉，避免之后每次刷新都带着它们 */
        try {
            var q = location.search || '';
            if (q && /[?&](fresh|reset)=/.test(q)) {
                history.replaceState(null, '', location.pathname + (location.hash || ''));
            }
        } catch (e) { }

        if (unexpected && crashCount >= 1) {
            setTimeout(function () {
                try {
                    if (typeof window.showNotification === 'function') {
                        var why = lastErrBefore
                            ? '上次是脚本异常退出，已恢复并切到流畅模式'
                            : '上次页面被系统回收（数据没丢），已切到流畅模式';
                        window.showNotification(why, 'info', 3600);
                    }
                } catch (e) { }
            }, 2200);
        }
    });

    /* ---------- 现场诊断：控制台执行 ovoDiag() 即可看到最近一次异常 ---------- */
    window.ovoDiag = function () {
        var mem = 0;
        try { mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1; } catch (e) { }
        return {
            perf: document.documentElement.getAttribute('data-perf'),
            crashCount: window.__ovoCrashCount,
            unexpected: window.__ovoUnexpectedReload,
            lastError: window.__ovoLastError || '',
            nodes: document.getElementsByTagName('*').length,
            heapMB: mem,
            errors: (window.__ovoErrors || []).slice(-5),
            stack: window.OVOPageMode ? window.OVOPageMode.stack() : []
        };
    };
})();
