/* ============================================================
   page-mode.js —— 把设置类面板统一装饰成「独立页面」
   1) 打开时补一个顶栏：左返回箭头（无文字）+ 居中标题，不再加图标
   2) 收掉原有的标题行、底部重复的「返回 / 关闭」
   3) 观察 display 变化，任何路径打开都能被装饰到
   ============================================================ */
(function () {
    'use strict';

    var PAGE_IDS = [
        'settings-modal', 'appearance-modal', 'chat-modal', 'advanced-modal',
        'data-modal', 'stats-modal', 'session-modal', 'custom-replies-modal',
        'theme-editor-modal', 'diary-modal', 'mood-modal', 'accounting-modal',
        'moyu-modal', 'call-records-modal', 'group-chat-modal',
        'group-member-edit-modal', 'envelope-modal', 'fortune-lenormand-modal'
    ];

    var TITLE_FALLBACK = {
        'settings-modal': '设置',
        'appearance-modal': '外观设置',
        'chat-modal': '聊天设置',
        'advanced-modal': '高级功能',
        'data-modal': '数据管理',
        'stats-modal': '消息统计',
        'session-modal': '会话管理',
        'custom-replies-modal': '自定义回复',
        'theme-editor-modal': '主题配色',
        'diary-modal': '朝夕心记',
        'mood-modal': '心晴手帐',
        'accounting-modal': '记账',
        'moyu-modal': '摸鱼小记',
        'call-records-modal': '通讯记录',
        'group-chat-modal': '群聊',
        'group-member-edit-modal': '群成员',
        'envelope-modal': '信封投递',
        'fortune-lenormand-modal': '运势占卜'
    };

    function cleanTitle(text) {
        return (text || '').replace(/\s+/g, ' ').trim();
    }

    function readTitle(modal) {
        var cand = modal.querySelector('.modal-title span, .cs-header-title, .modal-title');
        var t = cand ? cleanTitle(cand.textContent) : '';
        if (t) return t;
        return TITLE_FALLBACK[modal.id] || '';
    }

    /* ---------- 页面链：进 1 → 2 → 3，退 3 → 2 → 1 ----------
       规则只有三条：
       1) 「我是从哪一页进来的」只在真正新开一页时记一次；
       2) 被返回键还原的上一页，直到它再次被关掉为止都不重算上一页；
       3) 记录上一页前先沿链检查，绝不允许 A 的上一页是 B、B 的上一页又是 A。 */
    var stack = [];
    var lastHidden = null;

    function isShown(m) {
        return !!(m && m.isConnected && getComputedStyle(m).display !== 'none');
    }

    function stackTop(except) {
        for (var i = stack.length - 1; i >= 0; i--) {
            var m = stack[i];
            if (m !== except && isShown(m)) return m;
        }
        return null;
    }

    /* 沿 parent 链往上找；命中说明会绕成环 */
    function inChain(el, target) {
        var guard = 0;
        while (el && guard++ < 40) {
            if (el === target) return true;
            el = el.__ovoParent || null;
        }
        return false;
    }

    function noteShown(modal) {
        if (!modal) return;
        var idx = stack.indexOf(modal);
        if (idx !== -1) {
            stack.splice(idx, 1);
            stack.push(modal);
            return;
        }
        stack.push(modal);
        /* 返回键还原的上一页：它的「上一页」早就定好了，任何重排都不许改 */
        if (modal.__ovoRestore) return;
        var parent = stackTop(modal);
        if (!parent && lastHidden && lastHidden.el !== modal && Date.now() - lastHidden.at < 600) {
            parent = lastHidden.el;
        }
        if (parent && inChain(parent, modal)) parent = null;
        modal.__ovoParent = parent || null;
    }

    function noteHidden(modal) {
        if (!modal) return;
        var idx = stack.indexOf(modal);
        if (idx !== -1) stack.splice(idx, 1);
        modal.__ovoRestore = false;
        lastHidden = { el: modal, at: Date.now() };
    }

    function reopen(modal) {
        if (!modal) return;
        /* 保持到它下次被关掉为止，不再用计时器，避免超时后又被重算 */
        modal.__ovoRestore = true;
        if (typeof window.showModal === 'function') {
            try { window.showModal(modal); } catch (e) { modal.style.display = 'flex'; }
        } else {
            modal.style.display = 'flex';
            document.body.classList.add('modal-open');
        }
    }

    /* 拦截 hideModal：记下谁被关掉（用于判断「上一页」） */
    if (typeof window.hideModal === 'function' && !window.hideModal.__ovoWrapped) {
        var origHideModal = window.hideModal;
        var wrappedHide = function (modalElement) {
            return origHideModal.apply(this, arguments);
        };
        wrappedHide.__ovoWrapped = true;
        window.hideModal = wrappedHide;
    }

    /* 返回：先关自己，再把「上一页」原样还原出来 */
    function closePage(modal) {
        if (!modal) return;
        var parent = modal.__ovoParent || null;
        var idx = stack.indexOf(modal);
        if (typeof modal.__ovoOnClose === 'function') {
            try { modal.__ovoOnClose(); } catch (e) { }
        }
        try {
            if (typeof window.hideModal === 'function') window.hideModal(modal);
            else {
                modal.style.display = 'none';
                document.body.classList.remove('modal-open');
            }
        } catch (e) {
            modal.style.display = 'none';
        }
        if (idx !== -1) stack.splice(idx, 1);
        /* 关掉就断链：下次从哪儿进来重新记，绝不留旧关系 */
        modal.__ovoParent = null;
        modal.__ovoRestore = false;

        var up = (parent && parent !== modal && parent.isConnected) ? parent : null;
        if (!up || inChain(up, modal)) return;
        if (!isShown(up)) reopen(up);
        else lastHidden = { el: modal, at: Date.now() };
    }

    /* 删掉自带的「返回 / 关闭」按钮，保留保存、确定这类真正有功能的主按钮 */
    function stripLegacyButtons(modal, content) {
        Array.prototype.forEach.call(modal.querySelectorAll('[data-page-back]'), function (b) {
            b.parentNode && b.parentNode.removeChild(b);
        });

        Array.prototype.forEach.call(modal.querySelectorAll('.modal-buttons'), function (row) {
            Array.prototype.forEach.call(row.querySelectorAll('button'), function (btn) {
                var label = cleanTitle(btn.textContent);
                if (label === '关闭' || label === '返回' || label === '← 返回' || label === '取消') {
                    btn.parentNode && btn.parentNode.removeChild(btn);
                }
            });
            if (!row.querySelector('button')) row.style.display = 'none';
        });

        /* 页面里零散的「关闭」按钮（顶栏已经有返回，不需要第二个出口） */
        Array.prototype.forEach.call(content.querySelectorAll('button'), function (btn) {
            if (cleanTitle(btn.textContent) === '关闭') {
                var row = btn.parentNode;
                btn.parentNode && btn.parentNode.removeChild(btn);
                if (row && row.classList.contains('modal-buttons') && !row.querySelector('button')) row.style.display = 'none';
            }
        });

        /* 顶部零散的关闭叉号也收掉：顶栏已经有返回 */
        Array.prototype.forEach.call(content.querySelectorAll(':scope > .close-btn, :scope > .modal-close, :scope > .cs-close'), function (b) {
            b.style.display = 'none';
        });
    }

    function buildTopbar(modal, title) {
        var bar = modal.querySelector(':scope > .ovo-topbar');
        if (!bar) {
            bar = document.createElement('div');
            bar.className = 'ovo-topbar';

            var back = document.createElement('button');
            back.type = 'button';
            back.className = 'ovo-back';
            back.setAttribute('aria-label', '返回');
            back.innerHTML = '<i class="fas fa-chevron-left"></i>';
            back.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                /* 页面内部还有层级（例如外观 → 某个子页）：先让子页自己处理 */
                if (typeof modal.__ovoBackOverride === 'function') {
                    try {
                        if (modal.__ovoBackOverride() === true) return;
                    } catch (err) { }
                }
                closePage(modal);
            });

            var t = document.createElement('div');
            t.className = 'ovo-title';

            bar.appendChild(back);
            bar.appendChild(t);
            modal.insertBefore(bar, modal.firstChild);
        }
        var titleEl = bar.querySelector('.ovo-title');
        if (titleEl && title) titleEl.textContent = title;
        return bar;
    }

    function decorate(modal) {
        if (!modal || !modal.id) return;
        if (modal.dataset.ovoPage !== '1') {
            modal.dataset.ovoPage = '1';
            modal.classList.add('ovo-page');
        }
        var content = modal.querySelector(':scope > .modal-content') || modal.querySelector('.modal-content');
        if (!content) return;

        stripLegacyButtons(modal, content);
        var name = (window.OVO_PAGE_TITLES && window.OVO_PAGE_TITLES[modal.id]) || readTitle(modal);
        buildTopbar(modal, name);
        moveBottomActions(modal);
    }

    /* 独立页一律不要底部按钮条：把「新增」这类主操作挪到顶栏右侧 */
    function moveBottomActions(modal) {
        var rows = modal.querySelectorAll('.modal-buttons');
        Array.prototype.forEach.call(rows, function (row) {
            var btns = row.querySelectorAll('button');
            if (!btns.length) { row.style.display = 'none'; return; }
            if (btns.length === 1 && btns[0].id === 'add-custom-reply') {
                var bar = modal.querySelector(':scope > .ovo-topbar');
                var btn = btns[0];
                if (bar && btn.parentNode !== bar) {
                    btn.className = 'ovo-act';
                    btn.innerHTML = '<i class="fas fa-plus"></i>';
                    btn.setAttribute('aria-label', '新增');
                    bar.appendChild(btn);
                }
                row.style.display = 'none';
            }
        });
    }

    function decorateAll() {
        PAGE_IDS.forEach(function (id) {
            var modal = document.getElementById(id);
            if (modal) decorate(modal);
        });
    }

    /* 任何路径打开面板（showModal / 直接改 display）都能被补上 */
    function watch() {
        PAGE_IDS.forEach(function (id) {
            var modal = document.getElementById(id);
            if (!modal || modal.dataset.ovoWatched === '1') return;
            modal.dataset.ovoWatched = '1';
            new MutationObserver(function () {
                if (getComputedStyle(modal).display !== 'none') { decorate(modal); noteShown(modal); }
                else noteHidden(modal);
            }).observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
        });
    }

    /* ---------- 刘海屏安全区：--sat 统一一个数，全站照着它让位 ---------- */
    /* env(safe-area-inset-top) 在部分全屏容器（PWA 独立窗口 / 内嵌 webview）里
       会恒等于 0，但页面其实是贴着状态栏画的，按钮就点不到了。
       这里先读真值，读不到再按屏幕尺寸兜一个刘海高度。 */
    function envTopPx() {
        try {
            var probe = document.createElement('div');
            probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;';
            document.body.appendChild(probe);
            var v = parseFloat(getComputedStyle(probe).paddingTop) || 0;
            if (probe.parentNode) probe.parentNode.removeChild(probe);
            return v;
        } catch (e) { return 0; }
    }

    /* 机型屏幕高度 -> 状态栏高度（刘海 44~48，灵动岛 59~62） */
    function notchFallback(sh) {
        if (sh >= 950) return 62;
        if (sh >= 928) return 59;
        if (sh >= 890) return 48;
        if (sh >= 870) return 62;
        if (sh >= 848) return 59;
        if (sh >= 838) return 47;
        if (sh >= 806) return 44;
        if (sh >= 770) return 50;
        return 20;
    }

    function syncSafeTop() {
        var root = document.documentElement;
        var v = envTopPx();
        var extra = 0;
        try {
            var w = Math.round(window.innerWidth || 0);
            var h = Math.round(window.innerHeight || 0);
            var sh = Math.round((window.screen && window.screen.height) || 0);
            var sw = Math.round((window.screen && window.screen.width) || 0);
            var shortSide = Math.min(sw || 9999, sh || 9999);
            var ua = navigator.userAgent || '';
            var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
            var android = /Android/i.test(ua);
            /* 只有「真的通到屏幕最顶」才兜底：竖屏且视口高度≈屏幕高度 */
            if (h >= w && sh > 400 && h >= sh - 12 && shortSide < 500) {
                if (ios) extra = notchFallback(sh);
                else if (android) extra = 26;
            }
        } catch (e) { }
        root.style.setProperty('--sat', Math.max(v, extra) + 'px');
    }

    function bindSafeTop() {
        if (window.__ovoSatBound) return;
        window.__ovoSatBound = true;
        ['resize', 'orientationchange', 'pageshow'].forEach(function (ev) {
            window.addEventListener(ev, function () { setTimeout(syncSafeTop, 60); }, { passive: true });
        });
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function () { setTimeout(syncSafeTop, 120); }, { passive: true });
        }
    }

    function boot() {
        decorateAll();
        watch();
        syncAppH();
        syncSafeTop();
        hookAppearance();
    }

    /* ---------- 真·全屏：把 --app-h 锁成整屏高度 ---------- */
    /* iOS Safari 里 innerHeight / 100dvh = 「工具栏以上」的小视口，页面底部会空出色带。
       竖屏手机按物理屏幕高度取大值，壳子铺满整屏；
       再用 --chrome-gap 记下被工具栏吃掉的高度，给底部交互元素避让。 */
    function syncAppH() {
        try {
            /* 统一交给 index.html 头部的 __ovoFit（单一高度来源，避免两处互相覆盖） */
            if (typeof window.__ovoFit === 'function') { window.__ovoFit(); return; }
            var root = document.documentElement;
            var h = Math.round(window.innerHeight || 0);
            var ae = document.activeElement;
            var editing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
            if (editing) return;
            var sw = Math.round((window.screen && window.screen.width) || 0);
            var sh = Math.round((window.screen && window.screen.height) || 0);
            if (sh > 0) h = Math.max(h, sh);
            if (h > 320) {
                root.style.setProperty('--app-h', h + 'px');
                root.style.setProperty('--app-height', h + 'px');
                root.style.setProperty('--chrome-gap', Math.max(0, h - Math.round(window.innerHeight || h)) + 'px');
            }
        } catch (e) { }
    }

    function bindViewport() {
        if (window.__ovoAppHBound) return;
        window.__ovoAppHBound = true;
        ['resize', 'orientationchange', 'pageshow'].forEach(function (ev) {
            window.addEventListener(ev, function () { setTimeout(syncAppH, 60); }, { passive: true });
        });
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function () { setTimeout(syncAppH, 60); }, { passive: true });
        }
    }

    /* ---------- 外观页：只有两级，不记 trail ----------
       子页 → 外观首页 → 上一页（设置 / 首页）。层级固定，永远不会绕圈。 */
    function hookAppearance() {
        var modal = document.getElementById('appearance-modal');
        if (!modal || modal.dataset.ovoPanelHooked === '1') return;
        modal.dataset.ovoPanelHooked = '1';

        function panelOpen() {
            var box = document.getElementById('appearance-panel-container');
            return !!(box && getComputedStyle(box).display !== 'none');
        }

        window.ovAppearanceBack = function () {
            if (panelOpen() && typeof window.hideAppearancePanel === 'function') {
                window.hideAppearancePanel();
                return true;
            }
            return false;
        };

        /* 顶栏返回键：子页先回外观首页，再按一次才真的退出外观 */
        modal.__ovoBackOverride = function () {
            return window.ovAppearanceBack();
        };
        /* 退出外观时把子页收回去，下次进来从首页开始 */
        modal.__ovoOnClose = function () {
            try { window.ovAppearanceBack(); } catch (e) { }
        };
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    bindViewport();
    bindSafeTop();
    setTimeout(boot, 600);
    setTimeout(boot, 1800);
    setTimeout(boot, 3000);

    window.OVOPageMode = { decorate: decorate, decorateAll: decorateAll, stripLegacyButtons: stripLegacyButtons, ids: PAGE_IDS, syncSafeTop: syncSafeTop, closePage: closePage, stack: function () { return stack.map(function (m) { return m.id; }); } };
})();
