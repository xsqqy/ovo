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

    function closePage(modal) {
        try {
            if (typeof window.hideModal === 'function') window.hideModal(modal);
            else {
                modal.style.display = 'none';
                document.body.classList.remove('modal-open');
            }
        } catch (e) {
            modal.style.display = 'none';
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
                if (getComputedStyle(modal).display !== 'none') decorate(modal);
            }).observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
        });
    }

    function boot() {
        decorateAll();
        watch();
        syncAppH();
        hookAppearancePanel();
    }

    /* ---------- 真·全屏：把 --app-h 锁成实际可视高度 ---------- */
    /* iOS 上 100dvh 会比 fixed 壳矮一截（正好是工具栏那 50px），底部就会露出白条。
       这里以 window.innerHeight / visualViewport 的实际高度为准，键盘弹起时交给原有逻辑。 */
    function syncAppH() {
        try {
            var root = document.documentElement;
            var h = Math.round(window.innerHeight || 0);
            var vv = window.visualViewport;
            if (vv && vv.height) {
                /* 键盘弹起时 visualViewport 会明显变小，这时不动，避免和打字逻辑打架 */
                var ae = document.activeElement;
                var editing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
                if (!editing && Math.abs(vv.height - h) <= 4) h = Math.round(vv.height);
            }
            if (h > 320) {
                root.style.setProperty('--app-h', h + 'px');
                root.style.setProperty('--app-height', h + 'px');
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
    setTimeout(boot, 600);
    setTimeout(boot, 1800);
    setTimeout(boot, 3000);

    window.OVOPageMode = { decorate: decorate, decorateAll: decorateAll, stripLegacyButtons: stripLegacyButtons, ids: PAGE_IDS };
})();
