/* ===== 外观：日间 / 夜间 / 自动 + 原始 / 液态玻璃 ===== */
(function () {
    'use strict';

    var MODE_KEY = 'ui_theme_mode';
    var SURF_KEY = 'ui_surface_style';

    function read(k, fb) {
        try {
            var v = AppStore.getItem(k);
            return v == null || v === '' ? fb : v;
        } catch (e) { return fb; }
    }

    var mode = read(MODE_KEY, 'light');
    if (['light', 'dark', 'auto'].indexOf(mode) < 0) mode = 'light';
    var surface = read(SURF_KEY, 'classic');
    if (['classic', 'liquid'].indexOf(surface) < 0) surface = 'classic';

    var autoTimer = null;

    function nightByTime() {
        var now = new Date();
        var t = now.getHours() * 60 + now.getMinutes();
        return t >= 1230 || t < 390; // 20:30 - 06:30
    }

    function systemDark() {
        try {
            return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        } catch (e) { return false; }
    }

    function isNight() {
        return mode === 'auto' ? (systemDark() || nightByTime()) : false;
    }

    function wantDark() {
        if (mode === 'dark') return true;
        if (mode === 'light') return false;
        return isNight();
    }

    function paintSurface() {
        var html = document.documentElement;
        html.setAttribute('data-surface', surface);
        html.setAttribute('data-mode', mode);
        var bgEl = document.getElementById('home-page-bg');
        var inline = bgEl ? (bgEl.getAttribute('style') || '') : '';
        if (/background/i.test(inline)) html.setAttribute('data-lg-photo', '1');
        else html.removeAttribute('data-lg-photo');
    }

    function paintDark() {
        var dark = wantDark();
        var html = document.documentElement;
        try {
            if (window.settings) window.settings.isDarkMode = dark;
            if (typeof window.updateUI === 'function') window.updateUI();
        } catch (e) {}
        html.setAttribute('data-theme', dark ? 'dark' : 'light');
        syncSeg();
    }

    function syncSeg() {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        var modeNow = mode;
        var buttons = document.querySelectorAll('#appearance-mode-seg button');
        Array.prototype.forEach.call(buttons, function (b) {
            var m = b.getAttribute('data-mode');
            var on = m === modeNow;
            // 自动模式下也让当前实际状态有个提示
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var sBtns = document.querySelectorAll('#appearance-surface-seg button');
        Array.prototype.forEach.call(sBtns, function (b) {
            var on = b.getAttribute('data-surface-style') === surface;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var hint = document.getElementById('appearance-mode-hint');
        if (hint) {
            hint.textContent = mode === 'auto'
                ? (dark ? '当前：自动 · 夜间' : '当前：自动 · 日间')
                : (dark ? '当前：夜间' : '当前：日间');
        }
    }

    function persist() {
        /* 只写这两个独立键，不触发 saveData 的整站重绘，
           否则切一下「液态」就会被打回首页，看起来像卡死 */
        try { AppStore.setItem(MODE_KEY, mode); } catch (e) {}
        try { AppStore.setItem(SURF_KEY, surface); } catch (e) {}
    }

    window.setThemeMode = function (m) {
        if (['light', 'dark', 'auto'].indexOf(m) < 0) return;
        mode = m;
        paintDark();
        paintSurface();
        persist();
    };

    window.setSurfaceStyle = function (s) {
        if (['classic', 'liquid'].indexOf(s) < 0) return;
        surface = s;
        paintSurface();
        persist();
        syncSeg();            /* 选项高亮立刻跟着切换，不再永远停在「原始」 */
    };

    window.IOSAppearance = {
        getMode: function () { return mode; },
        getSurface: function () { return surface; },
        refresh: function () { paintSurface(); paintDark(); }
    };

    function bind() {
        var modeSeg = document.getElementById('appearance-mode-seg');
        if (modeSeg && modeSeg.dataset.bound !== '1') {
            modeSeg.dataset.bound = '1';
            modeSeg.addEventListener('click', function (e) {
                var b = e.target.closest && e.target.closest('button[data-mode]');
                if (b) window.setThemeMode(b.getAttribute('data-mode'));
            });
        }
        var surfSeg = document.getElementById('appearance-surface-seg');
        if (surfSeg && surfSeg.dataset.bound !== '1') {
            surfSeg.dataset.bound = '1';
            surfSeg.addEventListener('click', function (e) {
                var b = e.target.closest && e.target.closest('button[data-surface-style]');
                if (b) window.setSurfaceStyle(b.getAttribute('data-surface-style'));
            });
        }
        paintSurface();
        paintDark();
    }

    function startAuto() {
        if (autoTimer) return;
        autoTimer = setInterval(function () {
            if (mode !== 'auto') return;
            var dark = wantDark();
            if ((document.documentElement.getAttribute('data-theme') === 'dark') !== dark) paintDark();
        }, 30000);
        try {
            var mq = window.matchMedia('(prefers-color-scheme: dark)');
            var onChange = function () { if (mode === 'auto') paintDark(); };
            if (mq.addEventListener) mq.addEventListener('change', onChange);
            else if (mq.addListener) mq.addListener(onChange);
        } catch (e) {}
    }

    /* 兜底：脚本是动态注入的，DOMContentLoaded 往往早已触发；
       这里额外挂一个全局委托，保证「原始 / 液态」随时点都能响应 */
    document.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var surfBtn = t.closest('button[data-surface-style]');
        if (surfBtn) { window.setSurfaceStyle(surfBtn.getAttribute('data-surface-style')); return; }
        var modeBtn = t.closest('#appearance-mode-seg button[data-mode]');
        if (modeBtn) { window.setThemeMode(modeBtn.getAttribute('data-mode')); }
    }, true);

    function boot() {
        bind();
        startAuto();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
    setTimeout(boot, 400);
    setTimeout(boot, 1500);

    // 早期先把质感与主题挂上，避免首屏闪一下
    try {
        document.documentElement.setAttribute('data-surface', surface);
        document.documentElement.setAttribute('data-mode', mode);
        document.documentElement.setAttribute('data-theme', wantDark() ? 'dark' : 'light');
    } catch (e) {}
})();
