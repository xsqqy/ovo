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
        'group-member-edit-modal', 'envelope-modal'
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
        'envelope-modal': '信封投递'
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

    /* ---------- 页面栈：返回永远退回上一页，而不是一路跳回聊天 ---------- */
    var stackTop = null;
    var lastHidden = null, lastHiddenAt = 0;

    function isShown(m) {
        return !!(m && getComputedStyle(m).display !== 'none');
    }

    function noteShown(modal) {
        if (stackTop === modal) return;
        if (stackTop && stackTop !== modal && isShown(stackTop)) {
            modal.__ovoParent = stackTop;
        } else if (!modal.__ovoParent && lastHidden && lastHidden !== modal && (Date.now() - lastHiddenAt) < 800) {
            /* 「先关上一页再开这一页」的跳转，也能记住来路 */
            modal.__ovoParent = lastHidden;
        }
        stackTop = modal;
    }

    function noteHidden(modal) {
        if (stackTop === modal) {
            var p = modal.__ovoParent;
            stackTop = (p && isShown(p)) ? p : null;
        } else if (stackTop && stackTop !== modal && !stackTop.__ovoParent && isShown(stackTop)) {
            /* 「先开新页、再关旧页」的跳转：把旧页记成新页的来路 */
            stackTop.__ovoParent = modal;
        }
        lastHidden = modal;
        lastHiddenAt = Date.now();
    }

    function reopen(modal) {
        if (!modal) return;
        if (typeof window.showModal === 'function') {
            try { window.showModal(modal); return; } catch (e) { }
        }
        modal.style.display = 'flex';
        document.body.classList.add('modal-open');
    }

    function closePage(modal) {
        var parent = modal && modal.__ovoParent;
        try {
            if (typeof window.hideModal === 'function') window.hideModal(modal);
            else {
                modal.style.display = 'none';
                document.body.classList.remove('modal-open');
            }
        } catch (e) {
            modal.style.display = 'none';
        }
        noteHidden(modal);
        /* 上一页如果被这次跳转顶掉了，重新还原出来 */
        if (parent && parent !== modal && !isShown(parent)) {
            reopen(parent);
            noteShown(parent);
        }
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
        buildTopbar(modal, readTitle(modal));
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
        hookAppearancePanel();
    }

    /* ---------- 真·全屏：把 --app-h 锁成整屏高度 ---------- */
    /* iOS Safari 里 innerHeight / 100dvh = 「工具栏以上」的小视口，页面底部会空出色带。
       竖屏手机按物理屏幕高度取大值，壳子铺满整屏；
       再用 --chrome-gap 记下被工具栏吃掉的高度，给底部交互元素避让。 */
    function syncAppH() {
        try {
            var root = document.documentElement;
            var h = Math.round(window.innerHeight || 0);
            var vv = window.visualViewport;
            var ae = document.activeElement;
            var editing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
            if (editing) return;

            var sw = Math.round((window.screen && window.screen.width) || 0);
            var sh = Math.round((window.screen && window.screen.height) || 0);
            var portrait = (!sw || !sh) ? true : (sh >= sw);
            if (portrait && sh > 400 && Math.min(sw || 9999, sh) < 500 && h >= sw - 12) {
                h = Math.max(h, sh);
            }
            if (vv && vv.height && Math.abs(vv.height - h) <= 4) h = Math.round(vv.height);
            if (h > 320) {
                root.style.setProperty('--app-h', h + 'px');
                root.style.setProperty('--app-height', h + 'px');
                var gap = Math.max(0, h - Math.round(window.innerHeight || h));
                root.style.setProperty('--chrome-gap', gap + 'px');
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

    /* ---------- 外观页的子面板：复用统一顶栏，不再出现文字「← 返回」 ---------- */
    function hookAppearancePanel() {
        var modal = document.getElementById('appearance-modal');
        if (!modal || modal.dataset.ovoPanelHooked === '1') return;
        modal.dataset.ovoPanelHooked = '1';

        var bar = modal.querySelector(':scope > .ovo-topbar');
        var titleEl = bar && bar.querySelector('.ovo-title');
        var backBtn = bar && bar.querySelector('.ovo-back');
        var baseTitle = '外观设置';

        function subOpen() {
            var box = document.getElementById('appearance-panel-container');
            return !!(box && getComputedStyle(box).display !== 'none');
        }

        function refreshTitle() {
            if (!titleEl) return;
            var sub = document.getElementById('appearance-panel-title');
            var t = sub ? cleanTitle(sub.textContent) : '';
            titleEl.textContent = subOpen() && t ? t : baseTitle;
        }

        var sub = document.getElementById('appearance-panel-title');
        if (sub) {
            new MutationObserver(refreshTitle).observe(sub, { childList: true, characterData: true, subtree: true });
        }

        var origShow = window.showAppearancePanel;
        if (typeof origShow === 'function') {
            window.showAppearancePanel = function (p) {
                var r = origShow.apply(this, arguments);
                setTimeout(refreshTitle, 0);
                return r;
            };
        }
        var origHide = window.hideAppearancePanel;
        if (typeof origHide === 'function') {
            window.hideAppearancePanel = function () {
                var r = origHide.apply(this, arguments);
                setTimeout(refreshTitle, 0);
                return r;
            };
        }

        /* 顶栏返回：子面板里先回到外观首页，再退回上一级 */
        if (backBtn) {
            backBtn.addEventListener('click', function (e) {
                if (!subOpen()) return;
                e.preventDefault();
                e.stopImmediatePropagation();
                if (typeof window.hideAppearancePanel === 'function') window.hideAppearancePanel();
                setTimeout(refreshTitle, 0);
            }, true);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    bindViewport();
    bindSafeTop();
    setTimeout(boot, 600);
    setTimeout(boot, 1800);
    setTimeout(boot, 3000);

    window.OVOPageMode = { decorate: decorate, decorateAll: decorateAll, stripLegacyButtons: stripLegacyButtons, ids: PAGE_IDS, syncSafeTop: syncSafeTop, closePage: closePage, stack: function () { return { top: stackTop && stackTop.id, parent: stackTop && stackTop.__ovoParent && stackTop.__ovoParent.id }; } };
})();
