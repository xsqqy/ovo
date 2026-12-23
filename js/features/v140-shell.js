/* ============================================================
   v140：聊天页整屏底色收口
   页面切换/模态框会给 body 写 inline 的 !important 背景色，
   单靠 stylesheet 盖不住。这里在聊天页把 body 底色对齐聊天容器，
   回桌面时恢复原值，不破坏首页主题。
   ============================================================ */
(function () {
    'use strict';
    if (window.__ovoChatShellV140) return;
    window.__ovoChatShellV140 = true;

    var SHELL_BG = 'var(--c2-shell-bg, #F7F4FB)';
    var saved = null;
    var reapplyTimer = null;
    var applying = false;

    function restore() {
        if (!saved) return;
        applying = true;
        if (saved.value) document.body.style.setProperty('background-color', saved.value, saved.priority || '');
        else document.body.style.removeProperty('background-color');
        applying = false;
        saved = null;
    }

    function apply() {
        var body = document.body;
        if (!body || applying) return;
        var home = body.classList.contains('home-active');
        var customBg = document.documentElement.getAttribute('data-chat-bg') === '1';

        if (home) {
            restore();
            return;
        }
        if (customBg) {
            applying = true;
            body.style.removeProperty('background-color');
            applying = false;
            return;
        }

        if (!saved) {
            saved = {
                value: body.style.getPropertyValue('background-color'),
                priority: body.style.getPropertyPriority('background-color')
            };
        }
        var target = SHELL_BG;
        if (body.style.getPropertyValue('background-color') === target &&
            body.style.getPropertyPriority('background-color') === 'important') return;

        applying = true;
        body.style.setProperty('background-color', target, 'important');
        applying = false;

        /* 页面切换函数可能在下一帧又写一次 inline，补两刀 */
        clearTimeout(reapplyTimer);
        reapplyTimer = setTimeout(apply, 80);
        setTimeout(apply, 420);
    }

    try {
        new MutationObserver(apply).observe(document.body, {
            attributes: true,
            attributeFilter: ['class', 'style']
        });
        new MutationObserver(apply).observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-chat-bg', 'data-chat-night', 'data-theme', 'style']
        });
    } catch (e) {}
    apply();
})();
