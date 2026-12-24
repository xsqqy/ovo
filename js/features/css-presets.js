/* ============================================================
   外观 / CSS 编辑器扩展
   1) 气泡 CSS 预设：命名保存 + 收纳区一键套用
   2) 聊天界面 CSS：可直接覆盖聊天界面样式，保存预设、导出 .css
   预设存放在 settings 内（随站点数据一起保存 / 备份）
   ============================================================ */
(function () {
    'use strict';

    var BUBBLE_KEY = 'bubbleCssPresets';
    var CHAT_KEY = 'chatUiCssPresets';
    var GLOBAL_KEY = 'globalCssPresets';
    var CHAT_STYLE_ID = 'user-custom-chat-ui-style';

    function $(id) { return document.getElementById(id); }

    /* 预设数组的稳定引用：数据层会在启动后整体替换 settings 对象，
       这里用模块内镜像兜住，保证「保存 / 应用」永远拿到同一份数组 */
    var MIRROR = {};

    function store(key) {
        var s = (typeof settings !== 'undefined') ? settings : null;
        var arr = (s && Array.isArray(s[key])) ? s[key] : null;
        if (!arr) {
            arr = Array.isArray(MIRROR[key]) ? MIRROR[key] : [];
            if (s) { try { s[key] = arr; } catch (e) { } }
        }
        MIRROR[key] = arr;
        return arr;
    }

    function persist() {
        if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
    }

    function toast(msg, type) {
        if (typeof window.showNotification === 'function') {
            window.showNotification(msg, type || 'success');
        } else if (typeof showNotification === 'function') {
            showNotification(msg, type || 'success');
        }
    }

    function esc(str) {
        return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function stamp() {
        var d = new Date();
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
            ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function uid() {
        return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    var ARROW_SVG = '<svg class="cz-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

    /* ---------------- 聊天界面 CSS ---------------- */

    window.applyCustomChatUiCss = function (css) {
        var tag = document.getElementById(CHAT_STYLE_ID);
        if (!css || !String(css).trim()) {
            if (tag && tag.parentNode) tag.parentNode.removeChild(tag);
            return;
        }
        if (!tag) {
            tag = document.createElement('style');
            tag.id = CHAT_STYLE_ID;
            document.head.appendChild(tag);
        }
        tag.textContent = css;
    };

    function chatTextarea() { return $('custom-chat-ui-css'); }

    /* ---------------- 通用：渲染收纳区 ---------------- */

    function renderList(listEl, countEl, items, kind) {
        if (countEl) countEl.textContent = String(items.length);

        if (!listEl) return;

        if (!items.length) {
            var emptyText = kind === 'bubble' ? '还没有保存的气泡预设'
                : (kind === 'global' ? '还没有保存的全局主题预设' : '还没有保存的聊天界面预设');
            listEl.innerHTML = '<div class="cz-empty">' + emptyText + '</div>';
            return;
        }

        listEl.innerHTML = items.slice().reverse().map(function (item) {
            var builtin = !!item.builtin;
            return '<div class="cz-item' + (builtin ? ' is-builtin' : '') + '" data-id="' + esc(item.id) + '">' +
                '<div class="cz-item-main">' +
                '<div class="cz-item-name">' + esc(item.name || '未命名') + (builtin ? '<span class="cz-tag">内置</span>' : '') + '</div>' +
                '<div class="cz-item-meta">' + esc(item.time || '') + '</div>' +
                '</div>' +
                '<div class="cz-item-actions">' +
                '<button type="button" class="cz-mini" data-act="apply">应用</button>' +
                (builtin ? '' : '<button type="button" class="cz-mini cz-mini-danger" data-act="del">删除</button>') +
                '</div>' +
                '</div>';
        }).join('');
    }

    function toggleDrawer(drawer) {
        if (!drawer) return;
        var open = drawer.classList.toggle('is-open');
        var head = drawer.querySelector('.cz-drawer-head');
        if (head) head.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    /* ---------------- 气泡 CSS 预设 ---------------- */

    function bubbleItems() { return store(BUBBLE_KEY); }

    function refreshBubble() {
        renderList($('bubble-preset-list'), $('bubble-preset-count'), bubbleItems(), 'bubble');
    }

    function bubbleCssValue() {
        var ta = $('custom-bubble-css');
        return ta ? ta.value : '';
    }

    function saveBubblePreset() {
        var css = bubbleCssValue();
        if (!css || !css.trim()) {
            toast('先在上面写一段气泡 CSS 再保存', 'error');
            return;
        }

        var nameEl = $('bubble-preset-name');
        var name = (nameEl && nameEl.value ? nameEl.value : '').trim();
        if (!name) name = '气泡预设 ' + (bubbleItems().length + 1);

        bubbleItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        refreshBubble();
        var drawer = $('bubble-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存气泡预设「' + name + '」', 'success');
    }

    function applyBubblePreset(id, name) {
        var list = bubbleItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;

        var ta = $('custom-bubble-css');
        if (ta) {
            ta.value = item.css;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (typeof settings !== 'undefined' && settings) settings.customBubbleCss = item.css;
        if (typeof window.applyCustomBubbleCss === 'function') {
            try { window.applyCustomBubbleCss(item.css); } catch (e) {}
        }
        persist();
        toast('已应用「' + item.name + '」', 'success');
    }

    function deleteBubblePreset(id, name) {
        var list = bubbleItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;
        if (!window.confirm('删除气泡预设「' + item.name + '」？')) return;
        var idx = list.indexOf(item);
        list.splice(idx, 1);
        persist();
        refreshBubble();
        toast('已删除', 'success');
    }

    /* ---------------- 聊天界面预设 ---------------- */

    function chatItems() { return store(CHAT_KEY); }

    function renderChatBuiltinRow() {
        var row = $('chat-ui-builtin-row');
        if (!row) return;
        if (!row._ovoBound) {
            row._ovoBound = true;
            row.addEventListener('click', function (e) {
                var chip = e.target && e.target.closest ? e.target.closest('[data-builtin-id]') : null;
                if (!chip) return;
                applyChatPreset(chip.getAttribute('data-builtin-id'));
            });
        }
        row.innerHTML = CHAT_BUILTINS.map(function (b) {
            return '<button type="button" class="cz-builtin-chip" data-builtin-id="' + esc(b.id) + '">' +
                esc(b.name) + '</button>';
        }).join('');
    }

    function refreshChat() {
        ensureChatSeeded();
        renderChatBuiltinRow();
        renderList($('chat-ui-preset-list'), $('chat-ui-preset-count'), chatItems(), 'chat');
    }

    /* ---------------- 内置聊天界面预设（v93） ----------------
       类名全部对齐当前 DOM：.message-wrapper(.sent/.received) > .message-avatar +
       .message-content-wrapper > .message.message-sent/.message-received
       内置项不可删除，只能「应用」；是否生效完全看用户点没点应用，绝不默认套用。 */

    /* 经典字卡（旧版）：把旧选择器（.message-received / .message-text 一类）更新到现在的结构 */
    var OLD_CARD_CSS = [
        '/* 经典字卡（旧版聊天界面）· 旧版内置，类名已对齐当前 DOM */',
        'html body .main-chat-area, html body .main-chat-area .message, html body .main-chat-area .message div, html body #message-input, html body .header.c2-on .c2-name, html body #chat-container { font-family: Noto Serif SC, Songti SC, SimSun, serif !important; }',
        '/* 对方：浅灰气泡 深字 */',
        'html body .main-chat-area .message.message-received { background: #f0f0f0 !important; background-color: #f0f0f0 !important; border-color: #e6e6e6 !important; color: #1f1f1f !important; border-radius: 18px 18px 18px 6px !important; }',
        '/* 我方：炭黑气泡 白字 */',
        'html body .main-chat-area .message.message-sent { background: #333333 !important; background-color: #333333 !important; border-color: #333333 !important; color: #f7f7f7 !important; border-radius: 18px 18px 6px 18px !important; }',
        'html body .main-chat-area .message > div { color: inherit !important; }',
        'html body .main-chat-area .message { box-shadow: 0 6px 18px rgba(0, 0, 0, 0.06) !important; }',
        '/* 输入区：白底细描边 */',
        'html body .input-area { background: #ffffff !important; border: 1px solid #ebebeb !important; padding: 10px 12px !important; }',
        'html body .input-area #message-input { background: transparent !important; color: #1f1f1f !important; }',
        'html body .main-chat-area .message-meta { opacity: 0.8 !important; font-size: 11px !important; }'
    ].join('\n');

    /* 仿微信：浅灰底 + 我方微信绿 / 对方纯白气泡 + 小三角尾巴 + 绿发送键 */
    var WECHAT_CSS = [
        '/* 仿微信 · 聊天界面（内置预设，不默认生效，点「应用」后才套用） */',
        '/* 1. 聊天底：#EDEDED */',
        'html body #chat-container,',
        'html body .chat-container,',
        'html body .main-chat-area,',
        'html body:not(.home-active),',
        'html body:not(.home-active) .main-chat-area,',
        'html body:not(.home-active) #chat-container {',
        '    background: #EDEDED !important;',
        '    background-color: #EDEDED !important;',
        '    background-image: none !important;',
        '}',
        '/* 2. 顶栏：#EDEDED + 细分隔线，标题 17px */',
        'html body .header.c2-on,',
        'html body .header.c2-on .c2-top {',
        '    background: #EDEDED !important;',
        '    background-color: #EDEDED !important;',
        '    background-image: none !important;',
        '    border-bottom: 0.5px solid #DADADA !important;',
        '    box-shadow: none !important;',
        '}',
        'html body .header.c2-on .c2-name {',
        '    color: #191919 !important;',
        '    font-size: 17px !important;',
        '    font-weight: 600 !important;',
        '    letter-spacing: 0 !important;',
        '}',
        'html body .header.c2-on .c2-btn { color: #191919 !important; }',
        '/* 3. 字体：微信系统无衬线 */',
        'html body .main-chat-area,',
        'html body .main-chat-area .message,',
        'html body .main-chat-area .message div,',
        'html body .header.c2-on .c2-name,',
        'html body #message-input,',
        'html body .main-chat-area .date-divider span {',
        '    font-family: -apple-system, BlinkMacSystemFont, PingFang SC, Helvetica Neue, Microsoft YaHei, sans-serif !important;',
        '}',
        '/* 4. 日期：居中一行灰字，不要胶囊底 */',
        'html body .main-chat-area .date-divider span {',
        '    background: transparent !important;',
        '    background-color: transparent !important;',
        '    color: #B2B2B2 !important;',
        '    font-size: 12px !important;',
        '    font-weight: 400 !important;',
        '    padding: 0 !important;',
        '    border-radius: 0 !important;',
        '    letter-spacing: 0.2px !important;',
        '}',
        '/* 5. 气泡：我方 #95EC69，对方 #FFFFFF，6px 圆角 + 小三角尾巴 */',
        'html body .main-chat-area .message.message-sent,',
        'html body .main-chat-area .message.message-sent.rounded {',
        '    background: #95EC69 !important;',
        '    background-color: #95EC69 !important;',
        '    background-image: none !important;',
        '    border: 1px solid #95EC69 !important;',
        '    box-shadow: none !important;',
        '    color: #191919 !important;',
        '    padding: 9px 12px !important;',
        '    border-radius: 6px !important;',
        '    font-size: 17px !important;',
        '    font-weight: 400 !important;',
        '    line-height: 1.4 !important;',
        '    position: relative !important;',
        '    overflow: visible !important;',
        '}',
        'html body .main-chat-area .message.message-received,',
        'html body .main-chat-area .message.message-received.rounded {',
        '    background: #FFFFFF !important;',
        '    background-color: #FFFFFF !important;',
        '    background-image: none !important;',
        '    border: 1px solid #FFFFFF !important;',
        '    box-shadow: none !important;',
        '    color: #191919 !important;',
        '    padding: 9px 12px !important;',
        '    border-radius: 6px !important;',
        '    font-size: 17px !important;',
        '    font-weight: 400 !important;',
        '    line-height: 1.4 !important;',
        '    position: relative !important;',
        '    overflow: visible !important;',
        '}',
        'html body .main-chat-area .message.message-sent > div,',
        'html body .main-chat-area .message.message-received > div { color: #191919 !important; }',
        'html body .main-chat-area .message.message-sent::after {',
        '    content: "" !important;',
        '    position: absolute !important;',
        '    top: 12px !important;',
        '    right: -5px !important;',
        '    width: 0 !important;',
        '    height: 0 !important;',
        '    border-top: 5px solid transparent !important;',
        '    border-bottom: 5px solid transparent !important;',
        '    border-left: 6px solid #95EC69 !important;',
        '}',
        'html body .main-chat-area .message.message-received::after {',
        '    content: "" !important;',
        '    position: absolute !important;',
        '    top: 12px !important;',
        '    left: -5px !important;',
        '    width: 0 !important;',
        '    height: 0 !important;',
        '    border-top: 5px solid transparent !important;',
        '    border-bottom: 5px solid transparent !important;',
        '    border-right: 6px solid #FFFFFF !important;',
        '}',
        'html body .main-chat-area .message.message-image-only { padding: 0 !important; }',
        'html body .main-chat-area .message.message-image-only::after { display: none !important; }',
        '/* 6. 头像：40px 小圆角方形，贴气泡顶部 */',
        'html body .main-chat-area .message-wrapper,',
        'html body .main-chat-area .message-wrapper.sent,',
        'html body .main-chat-area .message-wrapper.received { align-items: flex-start !important; }',
        'html body .main-chat-area .message-avatar,',
        'html body .main-chat-area .message-avatar.shape-circle {',
        '    width: 40px !important;',
        '    height: 40px !important;',
        '    border-radius: 4px !important;',
        '    align-self: flex-start !important;',
        '    margin-top: 2px !important;',
        '    margin-bottom: 0 !important;',
        '}',
        '/* 7. 微信不显示气泡旁的时间、已读回执与快捷小按钮 */',
        'html body .main-chat-area .message-wrapper .message-meta,',
        'html body .main-chat-area .message-wrapper .message-meta-actions { display: none !important; }',
        '/* 8. 输入栏：#F7F7F7 底 + 细线，白底输入框，发送键微信绿 #07C160 */',
        'html body .input-area-wrapper {',
        '    background: #F7F7F7 !important;',
        '    background-color: #F7F7F7 !important;',
        '    border-top: 0.5px solid #DADADA !important;',
        '    box-shadow: none !important;',
        '}',
        'html body .input-area {',
        '    background: #F7F7F7 !important;',
        '    background-color: #F7F7F7 !important;',
        '    border: 0 !important;',
        '    border-radius: 0 !important;',
        '    box-shadow: none !important;',
        '}',
        'html body #message-input,',
        'html body .input-area #message-input {',
        '    background: #FFFFFF !important;',
        '    background-color: #FFFFFF !important;',
        '    border: 1px solid #E5E5E5 !important;',
        '    border-radius: 6px !important;',
        '    box-shadow: none !important;',
        '    color: #191919 !important;',
        '    font-size: 17px !important;',
        '    padding: 6px 10px !important;',
        '}',
        'html body #message-input::placeholder { color: #B2B2B2 !important; font-size: 16px !important; }',
        'html body #send-btn {',
        '    background: #07C160 !important;',
        '    background-color: #07C160 !important;',
        '    border: 0 !important;',
        '    border-radius: 6px !important;',
        '    color: #FFFFFF !important;',
        '    box-shadow: none !important;',
        '}',
        'html body #send-btn svg { stroke: #FFFFFF !important; }',
        'html body #collapse-expand-btn,',
        'html body .input-area .input-btn { color: #191919 !important; }',
        'html body #collapse-expand-btn { background: transparent !important; }',
        'html body #collapse-expand-btn svg { stroke: #191919 !important; }',
        '/* 9. 正在输入：白底灰字 */',
        'html body .typing-indicator {',
        '    background: #FFFFFF !important;',
        '    color: #8C8C8C !important;',
        '    border-radius: 6px !important;',
        '    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;',
        '}',
        '/* 10. 引用：气泡内下方一块，虚线分隔，比正文小一号的浅灰字 */',
        'html body .main-chat-area .message .reply-sep {',
        '    border-top-color: rgba(0, 0, 0, 0.12) !important;',
        '}',
        'html body #chat-container .message-wrapper .message .reply-indicator,',
        'html body #chat-container .message-wrapper .message .reply-indicator .reply-indicator-text {',
        '    color: rgba(0, 0, 0, 0.42) !important;',
        '    font-size: 14px !important;',
        '}',
        '/* 11. 输入框内的引用预览条 */',
        'html body .input-area.reply-on {',
        '    border-radius: 8px !important;',
        '}',
        'html body .input-area .rp-bar {',
        '    background: rgba(0, 0, 0, 0.05) !important;',
        '    border-radius: 6px !important;',
        '}',
        'html body .input-area .rp-text { color: #7F7F7F !important; }'
    ].join('\n');

    /* v176：内置三套聊天界面美化 —— 默认 / 信息蓝 / 微信美化。
       默认美化不写覆盖规则，应用后即清空自定义 CSS，回到站点原生外观。 */
    var DEFAULT_BEAUTY_CSS = '/* 默认美化 · 原生 Love 聊天界面。应用后清空自定义聊天 CSS，气泡变量 / 头像 / 时间戳等仍按外观设置生效。 */';
    var INFO_BLUE_FULL_CSS = "/* =========================================================\n   iOS 信息风格美化 · 完整 CSS\n   纯 CSS 覆盖，保留原有结构与功能\n   ========================================================= */\n:root {\n  --wx-font: -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"PingFang SC\", \"Helvetica Neue\", \"Microsoft YaHei\", sans-serif;\n  --wx-chat-bg: #FFFFFF;\n  --wx-wallpaper: none;\n  --wx-bar-bg: #FFFFFF;\n  --wx-ink: #1C1C1E;\n  --wx-text: #1C1C1E;\n  --wx-sub: #8E8E93;\n  --wx-border: #D1D1D6;\n  --wx-line: #C7C7CC;\n  --wx-blue: #007AFF;\n  --wx-gray: #E9E9EB;\n  --wx-sent-bg: var(--wx-blue);\n  --wx-sent-border: var(--wx-blue);\n  --wx-sent-text: #FFFFFF;\n  --wx-recv-bg: var(--wx-blue);\n  --wx-recv-border: var(--wx-blue);\n  --wx-recv-text: #FFFFFF;\n  --wx-input-bg: #FFFFFF;\n  --wx-input-border: #D1D1D6;\n  --wx-input-text: #1C1C1E;\n  --wx-placeholder: #8E8E93;\n  --wx-plus-bg: #E9E9EB;\n  --wx-plus-icon: #8E8E93;\n  --wx-quote-bg: transparent;\n  --wx-quote-border: var(--wx-input-border);\n  --wx-quote-text: #8E8E93;\n  --wx-quote-name: #1C1C1E;\n  --wx-avatar-holder: #E5E5EA;\n  --wx-tail-right: url(\"https://i.postimg.cc/jjjkdP6y/wu-biao-ti2-20261105142747.png\");\n  --wx-tail-left: url(\"https://i.postimg.cc/NjnRmXqR/wu-biao-ti2-20261105142736.png\");\n  --wx-icon-plus-line: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='none' stroke='black' stroke-width='2.3' stroke-linecap='round'%3E%3Cpath d='M12 5.5v13M5.5 12h13'/%3E%3C/g%3E%3C/svg%3E\");\n  --wx-icon-mic: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9.2' y='3.2' width='5.6' height='10.4' rx='2.8'/%3E%3Cpath d='M6.5 11.6a5.5 5.5 0 0 0 11 0'/%3E%3Cpath d='M12 17.1v3.3M9.4 20.4h5.2'/%3E%3C/g%3E%3C/svg%3E\");\n  --wx-icon-menu: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='none' stroke='black' stroke-width='2.1' stroke-linecap='round'%3E%3Cpath d='M4 5h16M4 12h16M4 19h16'/%3E%3C/g%3E%3C/svg%3E\");\n  --wx-icon-back: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M15 5L8 12l7 7' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");\n}\n\n/* 尾巴图片预加载 */\nhtml[data-theme]::after {\n  content: \"\";\n  position: fixed;\n  left: 0;\n  top: 0;\n  width: 30px;\n  height: 39px;\n  background-image: var(--wx-tail-right), var(--wx-tail-left);\n  background-repeat: no-repeat;\n  background-size: 30px 39px, 30px 39px;\n  background-position: 0 0, 0 0;\n  opacity: .01;\n  pointer-events: none;\n  z-index: -1;\n  will-change: background-image;\n  filter: blur(0);\n}\n\n/* 暗黑配色 */\nhtml[data-theme=\"dark\"],\nhtml[data-chat-night=\"1\"] {\n  --wx-chat-bg: #FFFFFF;\n  --wx-wallpaper: none;\n  --wx-bar-bg: #000000;\n  --wx-ink: #FFFFFF;\n  --wx-text: #FFFFFF;\n  --wx-sub: #98989F;\n  --wx-border: #3A3A3C;\n  --wx-line: #636366;\n  --wx-blue: #0A84FF;\n  --wx-gray: #26252A;\n  --wx-sent-bg: var(--wx-blue);\n  --wx-sent-border: var(--wx-blue);\n  --wx-sent-text: #FFFFFF;\n  --wx-recv-bg: var(--wx-blue);\n  --wx-recv-border: var(--wx-blue);\n  --wx-recv-text: #FFFFFF;\n  --wx-input-bg: #1C1C1E;\n  --wx-input-border: #3A3A3C;\n  --wx-input-text: #FFFFFF;\n  --wx-placeholder: #8E8E93;\n  --wx-plus-bg: #2C2C2E;\n  --wx-plus-icon: #98989F;\n  --wx-quote-bg: transparent;\n  --wx-quote-border: var(--wx-input-border);\n  --wx-quote-text: #98989F;\n  --wx-quote-name: #FFFFFF;\n  --wx-avatar-holder: #3A3A3C;\n}\n\n/* 聊天背景：固定纯白 */\nhtml[data-theme] body:not(.home-active)::before {\n  background-color: #FFFFFF !important;\n  background-image: none !important;\n  filter: none !important;\n}\nhtml[data-theme] body:not(.home-active)::after {\n  background: none !important;\n  background-image: none !important;\n}\nhtml[data-theme] body:not(.home-active) .main-chat-area,\nhtml[data-theme] body:not(.home-active) #chat-container,\nhtml[data-theme] body:not(.home-active) .chat-container {\n  background: #FFFFFF !important;\n  background-color: #FFFFFF !important;\n  background-image: none !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body .main-chat-area {\n  padding-bottom: calc(64px + max(var(--sab, env(safe-area-inset-bottom, 0px)), var(--safe-bottom-min, 0px))) !important;\n}\nhtml[data-theme] body #chat-container {\n  box-sizing: border-box !important;\n  gap: 0 !important;\n  padding-top: 12px !important;\n  padding-bottom: 20px !important;\n  padding-left: calc(12px + env(safe-area-inset-left, 0px)) !important;\n  padding-right: calc(12px + env(safe-area-inset-right, 0px)) !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-kb=\"open\"] body .main-chat-area {\n  padding-bottom: 64px !important;\n}\n\n/* 顶部栏 + 极浅灰分割线 */\nhtml[data-theme] body .header.c2-on {\n  padding: 0 !important;\n  opacity: 1 !important;\n  background: var(--wx-bar-bg) !important;\n  background-color: var(--wx-bar-bg) !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-bottom: 1px solid #F0F0F2 !important;\n  box-shadow: none !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n}\nhtml[data-theme] body .header.c2-on .c2-top {\n  display: grid !important;\n  grid-template-columns: 1fr auto 1fr !important;\n  align-items: center !important;\n  gap: 0 !important;\n  box-sizing: border-box !important;\n  padding-top: calc(4px + max(var(--sat, env(safe-area-inset-top, 0px)), var(--safe-top-min, 0px))) !important;\n  padding-bottom: 6px !important;\n  padding-left: calc(10px + env(safe-area-inset-left, 0px)) !important;\n  padding-right: calc(10px + env(safe-area-inset-right, 0px)) !important;\n  background: var(--wx-bar-bg) !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  overflow: visible !important;\n}\nhtml[data-theme] body .header.c2-on .c2-left {\n  display: contents !important;\n}\nhtml[data-theme] body .header.c2-on .c2-top-avatar,\nhtml[data-theme] body .header.c2-on #c2-top-peer-ava {\n  display: none !important;\n}\n\n/* 返回键：一体成型 SVG 遮罩箭头，已放大 */\nhtml[data-theme] body .header.c2-on #c2-back {\n  grid-column: 1 !important;\n  justify-self: start !important;\n  position: relative !important;\n  display: inline-flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  width: 44px !important;\n  min-width: 44px !important;\n  height: 44px !important;\n  padding: 0 !important;\n  margin: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: transparent !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  -webkit-mask: none !important;\n  mask: none !important;\n  filter: none !important;\n  text-shadow: none !important;\n  color: transparent !important;\n  -webkit-text-fill-color: transparent !important;\n  font-size: 0 !important;\n  opacity: 1 !important;\n}\nhtml[data-theme] body .header.c2-on #c2-back > *,\nhtml[data-theme] body .header.c2-on #c2-back svg,\nhtml[data-theme] body .header.c2-on #c2-back img,\nhtml[data-theme] body .header.c2-on #c2-back i,\nhtml[data-theme] body .header.c2-on #c2-back span {\n  display: none !important;\n  visibility: hidden !important;\n  opacity: 0 !important;\n}\nhtml[data-theme] body .header.c2-on #c2-back::before {\n  content: \"\" !important;\n  display: block !important;\n  position: absolute !important;\n  left: 50% !important;\n  top: 50% !important;\n  width: 28px !important;\n  height: 28px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: var(--wx-ink) !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  -webkit-mask: var(--wx-icon-back) center / contain no-repeat !important;\n  mask: var(--wx-icon-back) center / contain no-repeat !important;\n  transform: translate(-50%, -50%) !important;\n}\nhtml[data-theme] body .header.c2-on #c2-back::after {\n  display: none !important;\n  content: none !important;\n}\n\n/* 中间昵称 */\nhtml[data-theme] body .header.c2-on #c2-name,\nhtml[data-theme] body .header.c2-on .c2-name {\n  grid-column: 2 !important;\n  justify-self: center !important;\n  min-width: 0 !important;\n  max-width: 100% !important;\n  margin: 0 !important;\n  padding: 0 6px !important;\n  color: var(--wx-ink) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 17px !important;\n  font-weight: 600 !important;\n  line-height: 1.25 !important;\n  letter-spacing: 0 !important;\n  text-align: center !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n  text-overflow: ellipsis !important;\n}\n\n/* 右侧菜单：炭黑三横线，间距拉大并放大 */\nhtml[data-theme] body .header.c2-on #c2-more {\n  grid-column: 3 !important;\n  justify-self: end !important;\n  position: relative !important;\n  display: inline-flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  width: 40px !important;\n  min-width: 40px !important;\n  height: 40px !important;\n  padding: 0 !important;\n  margin: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: transparent !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  color: var(--wx-ink) !important;\n  opacity: 1 !important;\n}\nhtml[data-theme] body .header.c2-on #c2-more > * {\n  display: none !important;\n}\nhtml[data-theme] body .header.c2-on #c2-more::before {\n  content: \"\" !important;\n  display: block !important;\n  width: 26px !important;\n  height: 26px !important;\n  background: var(--wx-ink) !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  -webkit-mask: var(--wx-icon-menu) center / contain no-repeat !important;\n  mask: var(--wx-icon-menu) center / contain no-repeat !important;\n}\nhtml[data-theme] body .header.c2-on #c2-back:active,\nhtml[data-theme] body .header.c2-on #c2-more:active {\n  opacity: .45 !important;\n  transform: none !important;\n}\n\n/* 底部输入区 */\nhtml[data-theme] body .input-area-wrapper {\n  position: fixed !important;\n  left: 0 !important;\n  right: 0 !important;\n  bottom: 0 !important;\n  box-sizing: border-box !important;\n  padding-top: 0 !important;\n  padding-left: env(safe-area-inset-left, 0px) !important;\n  padding-right: env(safe-area-inset-right, 0px) !important;\n  padding-bottom: max(var(--sab, env(safe-area-inset-bottom, 0px)), var(--safe-bottom-min, 0px)) !important;\n  background: var(--wx-bar-bg) !important;\n  background-color: var(--wx-bar-bg) !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-top: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n  transform: none !important;\n}\nhtml[data-kb=\"open\"] body .input-area-wrapper {\n  position: absolute !important;\n  padding-bottom: 0 !important;\n}\nhtml[data-theme] body .input-area {\n  position: relative !important;\n  display: flex !important;\n  flex-wrap: wrap !important;\n  align-items: center !important;\n  gap: 8px !important;\n  box-sizing: border-box !important;\n  width: 100% !important;\n  min-height: 56px !important;\n  padding: 8px 10px !important;\n  margin: 0 !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  transform: none !important;\n}\nhtml[data-theme] body .input-area .input-buttons {\n  display: contents !important;\n}\nhtml[data-theme] body .input-area #collapse-expand-btn {\n  order: 0 !important;\n  position: relative !important;\n  display: inline-flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  align-self: center !important;\n  box-sizing: border-box !important;\n  width: 32px !important;\n  height: 32px !important;\n  min-width: 32px !important;\n  max-width: 32px !important;\n  flex: 0 0 32px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  background: var(--wx-plus-bg) !important;\n  background-color: var(--wx-plus-bg) !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  color: var(--wx-plus-icon) !important;\n  opacity: 1 !important;\n  transform: none !important;\n}\nhtml[data-theme] body .input-area #collapse-expand-btn > * {\n  display: none !important;\n}\nhtml[data-theme] body .input-area #collapse-expand-btn::before {\n  content: \"\" !important;\n  display: block !important;\n  width: 26px !important;\n  height: 26px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  background: currentColor !important;\n  box-shadow: none !important;\n  -webkit-mask: var(--wx-icon-plus-line) center / contain no-repeat !important;\n  mask: var(--wx-icon-plus-line) center / contain no-repeat !important;\n}\nhtml[data-theme] body .input-area #collapse-expand-btn:active {\n  opacity: .55 !important;\n}\nhtml[data-theme] body .input-area #message-input {\n  order: 1 !important;\n  flex: 1 1 0 !important;\n  display: block !important;\n  align-self: center !important;\n  box-sizing: border-box !important;\n  min-width: 0 !important;\n  min-height: 36px !important;\n  max-height: 112px !important;\n  margin: 0 !important;\n  padding: 8px 58px 2px 18px !important;\n  background: var(--wx-input-bg) !important;\n  background-color: var(--wx-input-bg) !important;\n  background-image: none !important;\n  border: 1px solid var(--wx-input-border) !important;\n  border-radius: 999px !important;\n  box-shadow: none !important;\n  outline: none !important;\n  overflow-y: auto !important;\n  color: var(--wx-input-text) !important;\n  caret-color: var(--wx-blue) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 16px !important;\n  font-weight: 400 !important;\n  line-height: 1.4 !important;\n  letter-spacing: normal !important;\n  word-spacing: normal !important;\n  text-align: left !important;\n  white-space: pre-wrap !important;\n  overflow-wrap: break-word !important;\n  word-break: break-word !important;\n  transform: none !important;\n}\nhtml[data-theme] body .input-area #message-input:focus,\nhtml[data-theme] body .input-area #message-input:focus-visible {\n  background: var(--wx-input-bg) !important;\n  border-color: var(--wx-input-border) !important;\n  box-shadow: none !important;\n  outline: none !important;\n  transform: none !important;\n}\nhtml[data-theme] body .input-area #message-input::placeholder {\n  color: var(--wx-placeholder) !important;\n  opacity: 1 !important;\n  font-size: 15px !important;\n  font-weight: 400 !important;\n  font-family: var(--wx-font) !important;\n}\n\n/* 话筒 */\nhtml[data-theme] body .input-area-wrapper .input-area #attachment-btn {\n  order: 2 !important;\n  position: relative !important;\n  right: auto !important;\n  left: auto !important;\n  top: auto !important;\n  bottom: auto !important;\n  display: inline-flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  align-self: center !important;\n  box-sizing: border-box !important;\n  width: 36px !important;\n  height: 36px !important;\n  min-width: 36px !important;\n  max-width: 36px !important;\n  flex: 0 0 36px !important;\n  margin: 0 0 0 -44px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  color: var(--wx-placeholder) !important;\n  opacity: 1 !important;\n  transform: none !important;\n  z-index: 3 !important;\n}\nhtml[data-theme] body .input-area-wrapper .input-area #attachment-btn > * {\n  display: none !important;\n}\nhtml[data-theme] body .input-area-wrapper .input-area #attachment-btn::before {\n  content: \"\" !important;\n  display: block !important;\n  width: 26px !important;\n  height: 26px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  background: currentColor !important;\n  box-shadow: none !important;\n  -webkit-mask: var(--wx-icon-mic) center / contain no-repeat !important;\n  mask: var(--wx-icon-mic) center / contain no-repeat !important;\n}\nhtml[data-theme] body .input-area-wrapper .input-area #attachment-btn:active {\n  opacity: .5 !important;\n}\n\n/* 发送按钮隐藏 */\nhtml[data-theme] body .input-area #send-btn {\n  order: 0 !important;\n  position: absolute !important;\n  right: 0 !important;\n  bottom: 8px !important;\n  top: auto !important;\n  width: 10px !important;\n  height: 36px !important;\n  min-width: 10px !important;\n  max-width: 10px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: transparent !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  opacity: 0 !important;\n  z-index: 2 !important;\n}\nhtml[data-theme] body .input-area #send-btn > *,\nhtml[data-theme] body .input-area #send-btn::before,\nhtml[data-theme] body .input-area #send-btn::after {\n  display: none !important;\n  content: none !important;\n  background: none !important;\n  border: 0 !important;\n}\nhtml[data-theme] body .input-area #combo-btn,\nhtml[data-theme] body .input-area #red-packet-btn,\nhtml[data-theme] body .input-area #continue-btn,\nhtml[data-theme] body .input-area #batch-btn,\nhtml[data-theme] body .input-area #call-toolbar-btn {\n  display: none !important;\n}\nhtml[data-theme] body .input-area #reply-preview-container {\n  order: -1 !important;\n  flex: 0 0 100% !important;\n  width: 100% !important;\n  max-width: 100% !important;\n  box-sizing: border-box !important;\n  margin: 0 !important;\n  padding: 0 0 6px !important;\n}\nhtml[data-theme] body .input-area.reply-on {\n  border: 0 !important;\n  border-radius: 0 !important;\n  padding: 8px 10px !important;\n}\nhtml[data-theme] body .input-area .rp-bar {\n  box-sizing: border-box !important;\n  min-height: 34px !important;\n  padding: 6px 10px !important;\n  background: transparent !important;\n  border: 1px solid var(--wx-input-border) !important;\n  border-radius: 999px !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body .input-area .rp-text {\n  min-width: 0 !important;\n  color: var(--wx-quote-text) !important;\n  font-size: 13px !important;\n  font-weight: 400 !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n  text-overflow: ellipsis !important;\n}\nhtml[data-theme] body #collapsed-extras-panel {\n  max-height: 42vh !important;\n  overflow-x: hidden !important;\n  overflow-y: auto !important;\n  -webkit-overflow-scrolling: touch !important;\n  background: var(--wx-bar-bg) !important;\n  border-top: 0 !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body .collapsed-extras-inner {\n  padding: 18px 14px 16px !important;\n}\nhtml[data-theme] body .wx-extra-icon {\n  background: var(--wx-plus-bg) !important;\n  color: var(--wx-plus-icon) !important;\n  border: 0 !important;\n  border-radius: 16px !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body .wx-extra-label {\n  color: var(--wx-sub) !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body .wx-extra-item:active .wx-extra-icon {\n  opacity: .6 !important;\n  transform: scale(.94) !important;\n}\n\n/* 消息行与头像 */\nhtml[data-theme] body #chat-container .message-wrapper.message-wrapper {\n  position: relative !important;\n  box-sizing: border-box !important;\n  max-width: 84% !important;\n  margin-top: 0 !important;\n  margin-bottom: 14px !important;\n  gap: 10px !important;\n  align-items: flex-start !important;\n  overflow: visible !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.sent {\n  align-self: flex-end !important;\n  flex-direction: row-reverse !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.received {\n  align-self: flex-start !important;\n  flex-direction: row !important;\n}\nhtml[data-theme] body #chat-container .message-content-wrapper {\n  position: relative !important;\n  display: flex !important;\n  flex-direction: column !important;\n  gap: 0 !important;\n  min-width: 0 !important;\n  max-width: 100% !important;\n  overflow: visible !important;\n  background: transparent !important;\n  border: 0 !important;\n  padding: 0 !important;\n  margin: 0 !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.sent .message-content-wrapper {\n  align-items: flex-end !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.received .message-content-wrapper {\n  align-items: flex-start !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper .message-avatar,\nhtml[data-theme] body #chat-container .message-wrapper .message-avatar.hidden {\n  display: block !important;\n  visibility: visible !important;\n  opacity: 1 !important;\n  box-sizing: border-box !important;\n  width: 40px !important;\n  height: 40px !important;\n  min-width: 40px !important;\n  max-width: 40px !important;\n  flex: 0 0 40px !important;\n  align-self: flex-start !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  background-color: var(--wx-avatar-holder) !important;\n  box-shadow: none !important;\n  overflow: hidden !important;\n  clip-path: none !important;\n  -webkit-mask: none !important;\n  mask: none !important;\n  position: relative !important;\n  z-index: 2 !important;\n  will-change: transform !important;\n}\nhtml[data-theme] body #chat-container .message-avatar img {\n  display: block !important;\n  width: 100% !important;\n  height: 100% !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  object-fit: cover !important;\n  background: var(--wx-avatar-holder) !important;\n  will-change: transform !important;\n  -webkit-backface-visibility: hidden !important;\n  backface-visibility: hidden !important;\n}\nhtml[data-theme] body #chat-container .message-avatar > div {\n  border-radius: 50% !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.received + .message-wrapper.received .message-avatar {\n  visibility: hidden !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.sent:has(+ .message-wrapper.sent) .message-avatar {\n  visibility: hidden !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper::before {\n  display: none !important;\n  content: none !important;\n}\nhtml[data-theme] body #chat-container .group-sender-name {\n  margin: 0 0 3px !important;\n  padding: 0 2px !important;\n  color: var(--wx-sub) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 12px !important;\n  font-weight: 400 !important;\n  line-height: 1.25 !important;\n  opacity: 1 !important;\n}\n\n/* 胶囊气泡 */\nhtml[data-theme] body #chat-container .message.message-sent:not(.message-image-bubble-none),\nhtml[data-theme] body #chat-container .message.message-received:not(.message-image-bubble-none) {\n  position: relative !important;\n  box-sizing: border-box !important;\n  min-width: 0 !important;\n  max-width: 100% !important;\n  overflow: visible !important;\n  padding: 5px 12px !important;\n  border-radius: 20px !important;\n  box-shadow: none !important;\n  background-image: none !important;\n  font-family: var(--wx-font) !important;\n  font-size: 17px !important;\n  font-weight: 400 !important;\n  line-height: 1.4 !important;\n  letter-spacing: 0 !important;\n  overflow-wrap: anywhere !important;\n  word-break: break-word !important;\n}\nhtml[data-theme] body #chat-container .message.message-sent:not(.message-image-bubble-none) {\n  background: var(--wx-sent-bg) !important;\n  background-color: var(--wx-sent-bg) !important;\n  border: 1px solid var(--wx-sent-border) !important;\n  color: #FFFFFF !important;\n}\nhtml[data-theme] body #chat-container .message.message-received:not(.message-image-bubble-none) {\n  background: var(--wx-recv-bg) !important;\n  background-color: var(--wx-recv-bg) !important;\n  border: 1px solid var(--wx-recv-border) !important;\n  color: #FFFFFF !important;\n}\nhtml[data-theme] body #chat-container .message:not(.message-image-bubble-none) > div:not(.reply-indicator) {\n  color: #FFFFFF !important;\n  font-family: inherit !important;\n  font-size: inherit !important;\n}\n\n/* 右尾巴 */\nhtml[data-theme] body #chat-container .message.message-sent:not(.message-image-bubble-none)::after {\n  content: \"\" !important;\n  position: absolute !important;\n  right: -16px !important;\n  bottom: -5px !important;\n  left: auto !important;\n  top: auto !important;\n  width: 30px !important;\n  height: 39px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: var(--wx-sent-bg) !important;\n  background-color: var(--wx-sent-bg) !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  -webkit-mask-image: var(--wx-tail-right) !important;\n  mask-image: var(--wx-tail-right) !important;\n  -webkit-mask-size: contain !important;\n  mask-size: contain !important;\n  -webkit-mask-position: center !important;\n  mask-position: center !important;\n  -webkit-mask-repeat: no-repeat !important;\n  mask-repeat: no-repeat !important;\n  transform: rotate(15deg) !important;\n  transform-origin: center center !important;\n  will-change: transform, mask-image, -webkit-mask-image !important;\n  -webkit-backface-visibility: hidden !important;\n  backface-visibility: hidden !important;\n  z-index: 1 !important;\n  pointer-events: none !important;\n}\n\n/* 左尾巴 */\nhtml[data-theme] body #chat-container .message.message-received:not(.message-image-bubble-none)::after {\n  content: \"\" !important;\n  position: absolute !important;\n  left: -16px !important;\n  bottom: -5px !important;\n  right: auto !important;\n  top: auto !important;\n  width: 30px !important;\n  height: 39px !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  background: var(--wx-recv-bg) !important;\n  background-color: var(--wx-recv-bg) !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  -webkit-mask-image: var(--wx-tail-left) !important;\n  mask-image: var(--wx-tail-left) !important;\n  -webkit-mask-size: contain !important;\n  mask-size: contain !important;\n  -webkit-mask-position: center !important;\n  mask-position: center !important;\n  -webkit-mask-repeat: no-repeat !important;\n  mask-repeat: no-repeat !important;\n  transform: rotate(-15deg) !important;\n  transform-origin: center center !important;\n  will-change: transform, mask-image, -webkit-mask-image !important;\n  -webkit-backface-visibility: hidden !important;\n  backface-visibility: hidden !important;\n  z-index: 1 !important;\n  pointer-events: none !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.received + .message-wrapper.received .message::after {\n  display: none !important;\n  content: none !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.sent:has(+ .message-wrapper.sent) .message::after {\n  display: none !important;\n  content: none !important;\n}\n\n/* 引用条 */\n.reply-sep,\n.reply-indicator .reply-sep,\n.message .reply-sep {\n  display: none !important;\n  content: none !important;\n  border: 0 !important;\n  background: none !important;\n  height: 0 !important;\n  margin: 0 !important;\n  padding: 0 !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.message-wrapper:has(.reply-indicator),\nhtml[data-theme] body #chat-container .message-wrapper.message-wrapper:has(.reply-below) {\n  margin-bottom: 54px !important;\n  overflow: visible !important;\n}\n.reply-indicator {\n  position: absolute !important;\n  top: calc(100% + 4px) !important;\n  bottom: auto !important;\n  z-index: 3 !important;\n  display: flex !important;\n  flex-direction: row !important;\n  align-items: center !important;\n  justify-content: flex-start !important;\n  gap: 7px !important;\n  box-sizing: border-box !important;\n  width: auto !important;\n  max-width: min(78vw, 260px) !important;\n  min-width: 0 !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  color: #8E8E93;\n  font-family: var(--wx-font);\n  font-size: 14px;\n  line-height: 1.3;\n  text-align: left;\n  white-space: normal;\n  overflow: visible;\n}\n.reply-indicator::before,\n.reply-indicator::after {\n  display: none !important;\n  content: none !important;\n  border: 0 !important;\n  background: none !important;\n}\n.reply-indicator .reply-indicator-avatar {\n  display: block !important;\n  visibility: visible !important;\n  opacity: 1 !important;\n  flex: 0 0 20px !important;\n  box-sizing: border-box !important;\n  width: 20px !important;\n  height: 20px !important;\n  min-width: 20px !important;\n  max-width: 20px !important;\n  min-height: 20px !important;\n  max-height: 20px !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  background-size: cover !important;\n  background-position: center !important;\n  background-repeat: no-repeat !important;\n  overflow: hidden !important;\n  align-self: center !important;\n  will-change: transform;\n}\n.reply-indicator .reply-indicator-avatar img {\n  display: block !important;\n  visibility: visible !important;\n  opacity: 1 !important;\n  width: 100% !important;\n  height: 100% !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: 0 !important;\n  border-radius: 50% !important;\n  object-fit: cover !important;\n  background-size: cover !important;\n  background-position: center !important;\n  background-repeat: no-repeat !important;\n  will-change: transform;\n  -webkit-backface-visibility: hidden;\n  backface-visibility: hidden;\n}\n.reply-indicator .reply-indicator-body {\n  display: flex !important;\n  flex-direction: column !important;\n  justify-content: center !important;\n  align-items: flex-start !important;\n  flex: 1 1 auto !important;\n  min-width: 0 !important;\n  max-width: 100% !important;\n  box-sizing: border-box !important;\n  margin: 0 !important;\n  padding: 5px 13px !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  border: 1px solid var(--wx-input-border) !important;\n  border-radius: 999px !important;\n  box-shadow: none !important;\n  overflow: hidden !important;\n}\n.reply-indicator .reply-indicator-head,\n.reply-indicator .reply-indicator-name {\n  display: none !important;\n  visibility: hidden !important;\n  width: 0 !important;\n  height: 0 !important;\n  min-width: 0 !important;\n  max-width: 0 !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  overflow: hidden !important;\n  opacity: 0 !important;\n}\n.reply-indicator .reply-indicator-text,\n.reply-indicator .reply-indicator-preview {\n  display: block !important;\n  flex: 0 1 auto !important;\n  box-sizing: border-box !important;\n  min-width: 0 !important;\n  max-width: 100% !important;\n  width: 100% !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  color: #8E8E93 !important;\n  font-size: 14px !important;\n  font-weight: 400 !important;\n  font-style: normal !important;\n  line-height: 1.3 !important;\n  letter-spacing: 0 !important;\n  white-space: nowrap !important;\n  overflow: hidden !important;\n  text-overflow: ellipsis !important;\n  word-break: normal !important;\n  overflow-wrap: normal !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.received .reply-indicator,\nhtml[data-theme] body #chat-container .message-wrapper.received .message .reply-indicator {\n  left: 0 !important;\n  right: auto !important;\n  flex-direction: row !important;\n}\nhtml[data-theme] body #chat-container .message-wrapper.sent .reply-indicator,\nhtml[data-theme] body #chat-container .message-wrapper.sent .message .reply-indicator {\n  left: auto !important;\n  right: 0 !important;\n  flex-direction: row-reverse !important;\n}\nhtml[data-chat-night=\"1\"] .reply-indicator .reply-indicator-text,\nhtml[data-theme=\"dark\"] .reply-indicator .reply-indicator-text,\nhtml[data-chat-night=\"1\"] .reply-indicator .reply-indicator-preview,\nhtml[data-theme=\"dark\"] .reply-indicator .reply-indicator-preview {\n  color: #98989F !important;\n}\n\n/* 时间与日期 */\nhtml[data-theme] body #chat-container .message-wrapper .message-meta {\n  display: none !important;\n}\nhtml[data-theme] body #chat-container .date-divider,\nhtml[data-theme] body #chat-container .day-divider,\nhtml[data-theme] body #chat-container .chat-date-divider,\nhtml[data-theme] body #chat-container .date-separator {\n  display: flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  align-self: stretch !important;\n  box-sizing: border-box !important;\n  width: 100% !important;\n  margin: 14px 0 !important;\n  padding: 0 !important;\n  background: transparent !important;\n  border: 0 !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body #chat-container .date-divider::before,\nhtml[data-theme] body #chat-container .date-divider::after,\nhtml[data-theme] body #chat-container .day-divider::before,\nhtml[data-theme] body #chat-container .day-divider::after,\nhtml[data-theme] body #chat-container .chat-date-divider::before,\nhtml[data-theme] body #chat-container .chat-date-divider::after,\nhtml[data-theme] body #chat-container .date-separator::before,\nhtml[data-theme] body #chat-container .date-separator::after {\n  display: none !important;\n  content: none !important;\n  background: none !important;\n}\nhtml[data-theme] body #chat-container .time-separator,\nhtml[data-theme] body #chat-container .date-divider > span,\nhtml[data-theme] body #chat-container .day-divider > span,\nhtml[data-theme] body #chat-container .chat-date-divider > span,\nhtml[data-theme] body #chat-container .date-separator > span,\nhtml[data-theme] body #chat-container .date-divider .date-text {\n  display: flex !important;\n  flex-direction: column !important;\n  align-items: center !important;\n  justify-content: center !important;\n  box-sizing: border-box !important;\n  width: max-content !important;\n  max-width: 80vw !important;\n  margin: 0 auto !important;\n  padding: 0 !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n  color: var(--wx-sub) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 12px !important;\n  font-weight: 400 !important;\n  line-height: 1.7 !important;\n  letter-spacing: 0 !important;\n  text-align: center !important;\n  text-shadow: none !important;\n  white-space: normal !important;\n}\nhtml[data-theme] body #chat-container .time-separator::before,\nhtml[data-theme] body #chat-container .date-divider > span::before,\nhtml[data-theme] body #chat-container .day-divider > span::before,\nhtml[data-theme] body #chat-container .chat-date-divider > span::before,\nhtml[data-theme] body #chat-container .date-separator > span::before,\nhtml[data-theme] body #chat-container .date-divider .date-text::before {\n  content: \"信息•短信\" !important;\n  display: block !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  color: var(--wx-sub) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 12px !important;\n  font-weight: 400 !important;\n  line-height: 1.7 !important;\n}\n\n/* 系统消息 */\nhtml[data-theme] body #chat-container .system-message {\n  align-self: center !important;\n  box-sizing: border-box !important;\n  max-width: 86% !important;\n  margin: 8px auto !important;\n  padding: 4px 12px !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n  color: var(--wx-sub) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 12px !important;\n  font-weight: 400 !important;\n  line-height: 1.5 !important;\n  text-align: center !important;\n  text-shadow: none !important;\n}\nhtml[data-theme] body #chat-container .system-message::before,\nhtml[data-theme] body #chat-container .system-message::after {\n  display: none !important;\n  content: none !important;\n  background: none !important;\n}\n\n/* 图片 / 表情包 / 红包 / 卡片 */\nhtml[data-theme] body #chat-container .message.message-image-bubble-none,\nhtml[data-theme] body #chat-container .message-sticker,\nhtml[data-theme] body #chat-container .sticker-message,\nhtml[data-theme] body #chat-container .chat-sticker-message,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker),\nhtml[data-theme] body #chat-container .message:has(> .sticker-message),\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card),\nhtml[data-theme] body #chat-container .message:has(> .survey-card),\nhtml[data-theme] body #chat-container .message:has(> .sv-card),\nhtml[data-theme] body #chat-container .message:has(> .avreq-card) {\n  box-sizing: border-box !important;\n  width: auto !important;\n  min-width: 0 !important;\n  max-width: none !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  overflow: visible !important;\n  background: transparent !important;\n  background-color: transparent !important;\n  background-image: none !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  -webkit-backdrop-filter: none !important;\n  backdrop-filter: none !important;\n}\nhtml[data-theme] body #chat-container .message.message-image-bubble-none::before,\nhtml[data-theme] body #chat-container .message.message-image-bubble-none::after,\nhtml[data-theme] body #chat-container .message-sticker::before,\nhtml[data-theme] body #chat-container .message-sticker::after,\nhtml[data-theme] body #chat-container .sticker-message::before,\nhtml[data-theme] body #chat-container .sticker-message::after,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker)::before,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker)::after,\nhtml[data-theme] body #chat-container .message:has(> .sticker-message)::before,\nhtml[data-theme] body #chat-container .message:has(> .sticker-message)::after,\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card)::before,\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card)::after {\n  display: none !important;\n  content: none !important;\n  background: none !important;\n  border: 0 !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body #chat-container .message-image,\nhtml[data-theme] body #chat-container .message-image-only {\n  display: block !important;\n  width: 180px !important;\n  max-width: 62vw !important;\n  height: auto !important;\n  aspect-ratio: 3 / 4 !important;\n  object-fit: cover !important;\n  border: 0 !important;\n  border-radius: 16px !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body #chat-container .message-sticker img,\nhtml[data-theme] body #chat-container .sticker-message img,\nhtml[data-theme] body #chat-container .chat-sticker-message img,\nhtml[data-theme] body #chat-container .message-sticker-img {\n  display: block !important;\n  max-width: min(62vw, 220px) !important;\n  height: auto !important;\n  background: transparent !important;\n  border: 0 !important;\n  box-shadow: none !important;\n  object-fit: contain !important;\n}\nhtml[data-theme] body #chat-container .message-image-stack {\n  position: relative !important;\n  flex-shrink: 0 !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  background: transparent !important;\n  border: 0 !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  overflow: visible !important;\n}\nhtml[data-theme] body #chat-container .message-image-stack img {\n  background: var(--wx-recv-bg) !important;\n  border: 1px solid var(--wx-line) !important;\n  border-radius: 14px !important;\n  object-fit: cover !important;\n}\nhtml[data-theme] body #chat-container .red-packet-card,\nhtml[data-theme] body #chat-container .survey-card,\nhtml[data-theme] body #chat-container .sv-card,\nhtml[data-theme] body #chat-container .avreq-card {\n  position: relative !important;\n  z-index: 1 !important;\n  max-width: 100% !important;\n  pointer-events: auto !important;\n}\n\n/* 语音消息 */\nhtml[data-theme] body #chat-container .voice-message-bubble {\n  min-width: 110px !important;\n  padding: 0 !important;\n  background: transparent !important;\n  border: 0 !important;\n  box-shadow: none !important;\n  color: inherit !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body #chat-container .message .voice-message-bubble .voice-icon {\n  width: 24px !important;\n  height: 24px !important;\n  background: transparent !important;\n  border: 0 !important;\n  color: inherit !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body #chat-container .message .voice-message-bubble .voice-wave-bar {\n  background: currentColor !important;\n  opacity: .6 !important;\n}\nhtml[data-theme] body #chat-container .message .voice-message-bubble .voice-duration {\n  color: inherit !important;\n  font-size: 13px !important;\n  opacity: .8 !important;\n}\nhtml[data-theme] body #chat-container .voice-transcript {\n  box-sizing: border-box !important;\n  max-width: min(70vw, 300px) !important;\n  margin-top: 7px !important;\n  padding: 8px 12px !important;\n  background: transparent !important;\n  border: 1px solid var(--wx-input-border) !important;\n  border-radius: 999px !important;\n  color: var(--wx-quote-text) !important;\n  font-family: var(--wx-font) !important;\n  font-size: 13px !important;\n  line-height: 1.45 !important;\n  box-shadow: none !important;\n}\n\n/* 正在输入 / 表情弹层 / 长按菜单 */\nhtml[data-theme] body .typing-indicator {\n  background: var(--wx-recv-bg) !important;\n  color: var(--wx-sub) !important;\n  border: 1px solid var(--wx-line) !important;\n  border-radius: 14px !important;\n  box-shadow: none !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body .typing-indicator-label {\n  color: var(--wx-sub) !important;\n  font-weight: 400 !important;\n}\nhtml[data-theme] body .typing-indicator-avatar,\nhtml[data-theme] body .typing-indicator-avatar img {\n  border-radius: 50% !important;\n  box-shadow: none !important;\n}\nhtml[data-theme] body #typing-indicator-wrapper {\n  left: 0 !important;\n  right: 0 !important;\n  padding-left: calc(12px + env(safe-area-inset-left, 0px)) !important;\n  padding-right: calc(12px + env(safe-area-inset-right, 0px)) !important;\n  background: transparent !important;\n  pointer-events: none !important;\n}\nhtml[data-theme] body .typing-indicator {\n  pointer-events: auto !important;\n}\nhtml[data-theme] body .sticker-picker-popover,\nhtml[data-theme] body .csm-card {\n  background: var(--wx-bar-bg) !important;\n  border: 1px solid var(--wx-line) !important;\n  border-radius: 16px !important;\n  color: var(--wx-text) !important;\n  box-shadow: 0 12px 32px rgba(0, 0, 0, .14) !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body .sticker-picker-header,\nhtml[data-theme] body .csm-head,\nhtml[data-theme] body .csm-upload {\n  background: var(--wx-bar-bg) !important;\n  border-color: var(--wx-line) !important;\n  color: var(--wx-text) !important;\n}\nhtml[data-theme] body .sticker-group-tab,\nhtml[data-theme] body .csm-cat {\n  color: var(--wx-sub) !important;\n  border-color: var(--wx-line) !important;\n  font-family: var(--wx-font) !important;\n}\nhtml[data-theme] body .sticker-group-tab.active,\nhtml[data-theme] body .csm-cat.active {\n  color: var(--wx-blue) !important;\n  border-color: var(--wx-blue) !important;\n  background: transparent !important;\n}\nhtml[data-theme] body .c2-actionfloat {\n  background: var(--wx-bar-bg) !important;\n  border: 1px solid var(--wx-line) !important;\n  border-radius: 14px !important;\n  box-shadow: 0 10px 28px rgba(0, 0, 0, .14) !important;\n}\nhtml[data-theme] body .c2-actionfloat .meta-action-btn {\n  color: var(--wx-text) !important;\n}\n\n/* 点击与滚动细节 */\nhtml[data-theme] body #chat-container,\nhtml[data-theme] body .input-area-wrapper,\nhtml[data-theme] body #chat-container .message,\nhtml[data-theme] body #chat-container .message-avatar,\nhtml[data-theme] body .input-area button {\n  -webkit-tap-highlight-color: transparent !important;\n}\nhtml[data-theme] body #chat-container,\nhtml[data-theme] body #collapsed-extras-panel {\n  scrollbar-width: none !important;\n  -ms-overflow-style: none !important;\n}\nhtml[data-theme] body #chat-container::-webkit-scrollbar,\nhtml[data-theme] body #collapsed-extras-panel::-webkit-scrollbar {\n  display: none !important;\n  width: 0 !important;\n  height: 0 !important;\n}\n\n/* 兼容回退 */\n@supports not ((mask: url(#a)) or (-webkit-mask: url(#a))) {\n  html[data-theme] body #chat-container .message.message-sent:not(.message-image-bubble-none)::after {\n    width: 0 !important;\n    height: 0 !important;\n    background: transparent !important;\n    right: -6px !important;\n    bottom: 12px !important;\n    border-top: 5px solid transparent !important;\n    border-bottom: 5px solid transparent !important;\n    border-left: 6px solid var(--wx-sent-bg) !important;\n  }\n  html[data-theme] body #chat-container .message.message-received:not(.message-image-bubble-none)::after {\n    width: 0 !important;\n    height: 0 !important;\n    background: transparent !important;\n    left: -6px !important;\n    bottom: 12px !important;\n    border-top: 5px solid transparent !important;\n    border-bottom: 5px solid transparent !important;\n    border-right: 6px solid var(--wx-recv-bg) !important;\n  }\n}\n\n/* 窄屏与横屏 */\n@media (max-width: 360px) {\n  html[data-theme] body #chat-container {\n    padding-left: calc(9px + env(safe-area-inset-left, 0px)) !important;\n    padding-right: calc(9px + env(safe-area-inset-right, 0px)) !important;\n  }\n  html[data-theme] body #chat-container .message-wrapper.message-wrapper {\n    max-width: 90% !important;\n    gap: 8px !important;\n  }\n  html[data-theme] body .input-area {\n    gap: 6px !important;\n    padding-left: 8px !important;\n    padding-right: 8px !important;\n  }\n  html[data-theme] body .input-area #attachment-btn {\n    margin-left: -42px !important;\n  }\n  html[data-theme] body .input-area #message-input {\n    padding-left: 14px !important;\n    padding-right: 50px !important;\n  }\n}\n@media (orientation: landscape) and (max-height: 520px) {\n  html[data-theme] body .header.c2-on .c2-top {\n    padding-top: max(var(--sat, env(safe-area-inset-top, 0px)), var(--safe-top-min, 0px)) !important;\n    padding-bottom: 3px !important;\n  }\n  html[data-theme] body .input-area {\n    min-height: 50px !important;\n    padding-top: 6px !important;\n    padding-bottom: 6px !important;\n  }\n  html[data-theme] body #collapsed-extras-panel {\n    max-height: 52vh !important;\n  }\n}\n/* 结束 */";
    var WECHAT_FULL_CSS = "/* =========================================================\n   仿微信完整美化 · 纯 CSS\n   ========================================================= */\n\n:root {\n    --wx-font: -apple-system, BlinkMacSystemFont, \"SF Pro Text\",\n        \"PingFang SC\", \"Helvetica Neue\", \"Microsoft YaHei\", sans-serif;\n\n    /* 默认微信灰背景；主题编辑器仍可通过 --vx-chat-bg 换色 */\n    --wx-chat-bg: var(--vx-chat-bg, #EDEDED);\n    --wx-wallpaper: var(--chat-bg-image, none);\n\n    --wx-header-bg: #EDEDED;\n    --wx-bottom-bg: #F7F7F7;\n    --wx-divider: rgba(0, 0, 0, .12);\n\n    --wx-ink: #191919;\n    --wx-icon: #111111;\n    --wx-sub: #7F7F7F;\n\n    --wx-badge-bg: #D8D8D8;\n    --wx-badge-text: #111111;\n\n    --wx-sent-bg: #95EC69;\n    --wx-sent-border: #95EC69;\n    --wx-sent-text: #191919;\n\n    --wx-recv-bg: #FFFFFF;\n    --wx-recv-border: #FFFFFF;\n    --wx-recv-text: #191919;\n\n    --wx-input-bg: #FFFFFF;\n    --wx-input-border: #E3E3E3;\n    --wx-input-text: #191919;\n    --wx-placeholder: #B2B2B2;\n\n    --wx-quote-bg: rgba(245, 243, 241, .92);\n    --wx-quote-border: rgba(120, 120, 120, .2);\n    --wx-quote-text: #666666;\n\n    --wx-time-bg: #FFFFFF;\n    --wx-time-border: rgba(125, 125, 125, .18);\n    --wx-time-text: #777777;\n\n    /*\n       语音图标：\n       左侧为向外凸的实心扇面（已再次缩小）；\n       后方两道纵向较长、弯曲平缓的弧线。\n    */\n    --wx-icon-voice: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='16' cy='16' r='13'/%3E%3Cpath d='M14.2 11.8C16.5 14 16.5 18 14.2 20.2'/%3E%3Cpath d='M17.2 9.2C20.5 12.4 20.5 19.6 17.2 22.8'/%3E%3C/g%3E%3Cpath d='M9.7 16L11.8 13.2Q13 16 11.8 18.8Z' fill='black'/%3E%3C/svg%3E\");\n\n    /*\n       表情图标：\n       实心圆眼，嘴巴采用连续闭合贝塞尔曲线。\n    */\n    --wx-icon-smile: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='16' cy='16' r='12.5'/%3E%3Cpath d='M9.5 17H22.5C21.7 20.7 19.2 22.8 16 22.8C12.8 22.8 10.3 20.7 9.5 17Z'/%3E%3C/g%3E%3Ccircle cx='11.8' cy='11.9' r='1.7' fill='black'/%3E%3Ccircle cx='20.2' cy='11.9' r='1.7' fill='black'/%3E%3C/svg%3E\");\n\n    /* 加号发送图标 */\n    --wx-icon-plus: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='none' stroke='black' stroke-width='1.65' stroke-linecap='round'%3E%3Ccircle cx='16' cy='16' r='12.5'/%3E%3Cpath d='M16 9.5v13M9.5 16h13'/%3E%3C/g%3E%3C/svg%3E\");\n\n    /* 圆弧气泡尾巴 */\n    --wx-tail-shape: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 22'%3E%3Cpath d='M.8 2C3.2 4.8 5.8 7.9 8.9 9.9C9.8 10.5 9.8 11.5 8.9 12.1C5.8 14.1 3.2 17.2.8 20C2 14.6 2 7.4.8 2Z' fill='black'/%3E%3C/svg%3E\");\n}\n\n/*\n   全局暗黑与聊天独立夜间\n   发送气泡与输入框配色按截图提取\n*/\nhtml[data-theme=\"dark\"],\nhtml[data-chat-night=\"1\"] {\n    --wx-chat-bg: var(--vx-chat-bg, #000000);\n\n    --wx-header-bg: #1C1C1E;\n    --wx-bottom-bg: #1C1C1E;\n    --wx-divider: rgba(255, 255, 255, .12);\n\n    --wx-ink: #F2F2F7;\n    --wx-icon: #F2F2F7;\n    --wx-sub: #98989F;\n\n    --wx-badge-bg: #4A4A4C;\n    --wx-badge-text: #F2F2F7;\n\n    --wx-sent-bg: #27B561;\n    --wx-sent-border: #27B561;\n    --wx-sent-text: #FFFFFF;\n\n    --wx-recv-bg: #2C2C2E;\n    --wx-recv-border: #2C2C2E;\n    --wx-recv-text: #F2F2F7;\n\n    --wx-input-bg: #3A3A3C;\n    --wx-input-border: #3A3A3C;\n    --wx-input-text: #F2F2F7;\n    --wx-placeholder: #8E8E93;\n\n    --wx-quote-bg: rgba(46, 46, 48, .9);\n    --wx-quote-border: rgba(255, 255, 255, .12);\n    --wx-quote-text: rgba(255, 255, 255, .68);\n\n    --wx-time-bg: #3A3A3C;\n    --wx-time-border: rgba(255, 255, 255, .11);\n    --wx-time-text: #D1D1D6;\n}\n\n/* =========================================================\n   1. 微信灰聊天背景与刘海屏\n   ========================================================= */\n\nhtml[data-theme] body:not(.home-active)::before {\n    background-color: var(--wx-chat-bg) !important;\n    background-image: var(--wx-wallpaper) !important;\n    background-size: cover !important;\n    background-position: center center !important;\n    background-repeat: no-repeat !important;\n    filter: none !important;\n}\n\nhtml[data-theme] body:not(.home-active)::after {\n    background: none !important;\n    background-image: none !important;\n}\n\nhtml[data-theme] body:not(.home-active) .main-chat-area,\nhtml[data-theme] body:not(.home-active) #chat-container,\nhtml[data-theme] body:not(.home-active) .chat-container {\n    background: transparent !important;\n    background-color: transparent !important;\n    background-image: none !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body .main-chat-area {\n    padding-bottom:\n        calc(62px + max(\n            var(--sab, env(safe-area-inset-bottom, 0px)),\n            var(--safe-bottom-min, 0px)\n        )) !important;\n}\n\nhtml[data-theme] body #chat-container {\n    box-sizing: border-box !important;\n    gap: 0 !important;\n    padding-top: 12px !important;\n    padding-bottom: 16px !important;\n    padding-left: calc(12px + env(safe-area-inset-left, 0px)) !important;\n    padding-right: calc(12px + env(safe-area-inset-right, 0px)) !important;\n    scroll-padding-top:\n        calc(12px + max(\n            var(--sat, env(safe-area-inset-top, 0px)),\n            var(--safe-top-min, 0px)\n        )) !important;\n}\n\nhtml[data-kb=\"open\"] body .main-chat-area {\n    padding-bottom: 62px !important;\n}\n\n/* =========================================================\n   2. 顶栏\n   ========================================================= */\n\nhtml[data-theme] body .header.c2-on {\n    padding: 0 !important;\n    opacity: 1 !important;\n    background: var(--wx-header-bg) !important;\n    background-color: var(--wx-header-bg) !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-bottom: .5px solid var(--wx-divider) !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: none !important;\n    backdrop-filter: none !important;\n}\n\nhtml[data-theme] body .header.c2-on .c2-top {\n    display: grid !important;\n    grid-template-columns: 80px minmax(0, 1fr) 80px !important;\n    align-items: center !important;\n    gap: 0 !important;\n    box-sizing: border-box !important;\n    min-height: 0 !important;\n\n    padding-top:\n        calc(0px + max(\n            var(--sat, env(safe-area-inset-top, 0px)),\n            var(--safe-top-min, 0px)\n        )) !important;\n    padding-bottom: 2px !important;\n    padding-left: calc(8px + env(safe-area-inset-left, 0px)) !important;\n    padding-right: calc(8px + env(safe-area-inset-right, 0px)) !important;\n\n    background: var(--wx-header-bg) !important;\n    background-color: var(--wx-header-bg) !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    overflow: visible !important;\n}\n\nhtml[data-theme] body .header.c2-on .c2-left {\n    display: contents !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-back,\nhtml[data-theme] body .header.c2-on #c2-more {\n    position: relative !important;\n    grid-row: 1 !important;\n    display: inline-flex !important;\n    align-items: center !important;\n    justify-content: center !important;\n    box-sizing: border-box !important;\n    height: 34px !important;\n    padding: 0 !important;\n    margin: 0 !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    background: transparent !important;\n    color: var(--wx-icon) !important;\n    box-shadow: none !important;\n    opacity: 1 !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-back {\n    grid-column: 1 !important;\n    justify-self: start !important;\n    width: 34px !important;\n    min-width: 34px !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-more {\n    grid-column: 3 !important;\n    justify-self: end !important;\n    width: 40px !important;\n    min-width: 40px !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-back > *,\nhtml[data-theme] body .header.c2-on #c2-more > * {\n    display: none !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-back::before {\n    content: \"\" !important;\n    display: block !important;\n    width: 10px !important;\n    height: 10px !important;\n    margin-left: 4px !important;\n    border-left: 1.6px solid currentColor !important;\n    border-bottom: 1.6px solid currentColor !important;\n    transform: rotate(45deg) !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-more::before {\n    content: \"\" !important;\n    display: block !important;\n    width: 21px !important;\n    height: 6px !important;\n    background-image:\n        radial-gradient(circle, currentColor 1.55px, transparent 1.75px) !important;\n    background-size: 7px 6px !important;\n    background-position: left center !important;\n    background-repeat: repeat-x !important;\n}\n\n/* 返回键旁边的灰色圆形数字 11 */\nhtml[data-theme] body .header.c2-on .c2-top-avatar {\n    grid-column: 1 !important;\n    grid-row: 1 !important;\n    justify-self: start !important;\n    align-self: center !important;\n\n    display: inline-flex !important;\n    align-items: center !important;\n    justify-content: center !important;\n\n    box-sizing: border-box !important;\n    width: 25px !important;\n    height: 25px !important;\n    min-width: 25px !important;\n    max-width: 25px !important;\n    margin: 0 0 0 33px !important;\n    padding: 0 !important;\n\n    background: var(--wx-badge-bg) !important;\n    background-color: var(--wx-badge-bg) !important;\n    border: 0 !important;\n    border-radius: 50% !important;\n    box-shadow: none !important;\n    overflow: hidden !important;\n    color: var(--wx-badge-text) !important;\n}\n\nhtml[data-theme] body .header.c2-on .c2-top-avatar::before {\n    content: \"11\" !important;\n    display: block !important;\n    color: var(--wx-badge-text) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 13px !important;\n    font-weight: 400 !important;\n    line-height: 1 !important;\n    letter-spacing: 0 !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-top-peer-ava,\nhtml[data-theme] body .header.c2-on .c2-top-avatar img {\n    display: none !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-name,\nhtml[data-theme] body .header.c2-on .c2-name {\n    grid-column: 2 !important;\n    grid-row: 1 !important;\n    justify-self: center !important;\n    min-width: 0 !important;\n    max-width: 100% !important;\n    padding: 0 3px !important;\n    margin: 0 !important;\n\n    color: var(--wx-ink) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 17px !important;\n    font-weight: 400 !important;\n    line-height: 1.25 !important;\n    letter-spacing: 0 !important;\n    text-align: center !important;\n    white-space: nowrap !important;\n    overflow: hidden !important;\n    text-overflow: ellipsis !important;\n}\n\nhtml[data-theme] body .header.c2-on #c2-back:active,\nhtml[data-theme] body .header.c2-on #c2-more:active {\n    opacity: .42 !important;\n    transform: none !important;\n}\n\n/* =========================================================\n   3. 底部输入区\n   ========================================================= */\n\nhtml[data-theme] body .input-area-wrapper {\n    position: fixed !important;\n    left: 0 !important;\n    right: 0 !important;\n    bottom: 0 !important;\n    box-sizing: border-box !important;\n\n    padding-top: 2px !important;\n    padding-left: env(safe-area-inset-left, 0px) !important;\n    padding-right: env(safe-area-inset-right, 0px) !important;\n    padding-bottom:\n        max(\n            var(--sab, env(safe-area-inset-bottom, 0px)),\n            var(--safe-bottom-min, 0px)\n        ) !important;\n\n    background: var(--wx-bottom-bg) !important;\n    background-color: var(--wx-bottom-bg) !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-top: .5px solid var(--wx-divider) !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: none !important;\n    backdrop-filter: none !important;\n    transform: none !important;\n}\n\nhtml[data-kb=\"open\"] body .input-area-wrapper {\n    position: absolute !important;\n    padding-bottom: 0 !important;\n}\n\nhtml[data-theme] body .input-area {\n    display: flex !important;\n    flex-wrap: wrap !important;\n    align-items: center !important;\n    align-content: center !important;\n    gap: 8px !important;\n    box-sizing: border-box !important;\n    width: 100% !important;\n    min-height: 50px !important;\n    padding: 6px 10px !important;\n    margin: 0 !important;\n\n    background: transparent !important;\n    background-color: transparent !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    transform: none !important;\n}\n\n/* 输入框：补足行高与字距，避免文字上下重叠 */\nhtml[data-theme] body .input-area #message-input {\n    order: 2 !important;\n    flex: 1 1 0 !important;\n    align-self: center !important;\n    display: block !important;\n    box-sizing: border-box !important;\n    min-width: 0 !important;\n    min-height: 38px !important;\n    max-height: 112px !important;\n    margin: 0 !important;\n    padding: 8px 10px !important;\n\n    background: var(--wx-input-bg) !important;\n    background-color: var(--wx-input-bg) !important;\n    background-image: none !important;\n    border: 1px solid var(--wx-input-border) !important;\n    border-radius: 7px !important;\n    box-shadow: none !important;\n    outline: none !important;\n    overflow-y: auto !important;\n\n    color: var(--wx-input-text) !important;\n    caret-color: #07C160 !important;\n    font-family: var(--wx-font) !important;\n    font-size: 16px !important;\n    font-weight: 400 !important;\n    line-height: 1.5 !important;\n    letter-spacing: normal !important;\n    word-spacing: normal !important;\n    text-align: left !important;\n    white-space: pre-wrap !important;\n    overflow-wrap: break-word !important;\n    word-break: break-word !important;\n}\n\nhtml[data-theme] body .input-area #message-input:focus,\nhtml[data-theme] body .input-area #message-input:focus-visible {\n    background: var(--wx-input-bg) !important;\n    border-color: var(--wx-input-border) !important;\n    box-shadow: none !important;\n    outline: none !important;\n    transform: none !important;\n}\n\nhtml[data-theme] body .input-area #message-input::placeholder {\n    color: var(--wx-placeholder) !important;\n    opacity: 1 !important;\n    font-size: 15px !important;\n    font-weight: 400 !important;\n    font-family: var(--wx-font) !important;\n    line-height: 1.5 !important;\n    letter-spacing: normal !important;\n}\n\nhtml[data-theme] body .input-area .input-buttons {\n    order: 3 !important;\n    display: flex !important;\n    align-items: center !important;\n    justify-content: flex-end !important;\n    flex: 0 0 auto !important;\n    gap: 8px !important;\n    margin: 0 !important;\n    padding: 0 !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn {\n    order: 1 !important;\n    width: 36px !important;\n    height: 36px !important;\n    min-width: 36px !important;\n    max-width: 36px !important;\n    flex: 0 0 36px !important;\n    transform: translateY(4px) !important;\n}\n\nhtml[data-theme] body .input-area #combo-btn,\nhtml[data-theme] body .input-area #red-packet-btn,\nhtml[data-theme] body .input-area #continue-btn,\nhtml[data-theme] body .input-area #batch-btn,\nhtml[data-theme] body .input-area #call-toolbar-btn {\n    display: none !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn,\nhtml[data-theme] body .input-area #attachment-btn,\nhtml[data-theme] body .input-area #send-btn {\n    position: relative !important;\n    top: auto !important;\n    left: auto !important;\n    right: auto !important;\n\n    display: inline-flex !important;\n    align-items: center !important;\n    justify-content: center !important;\n    align-self: center !important;\n\n    box-sizing: border-box !important;\n    width: 34px !important;\n    height: 34px !important;\n    min-width: 34px !important;\n    max-width: 34px !important;\n    flex: 0 0 34px !important;\n\n    margin: 0 !important;\n    padding: 0 !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    background: transparent !important;\n    background-color: transparent !important;\n    background-image: none !important;\n    box-shadow: none !important;\n\n    color: var(--wx-icon) !important;\n    opacity: 1 !important;\n    transform: none !important;\n    filter: none !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn.open,\nhtml[data-theme] body .input-area #collapse-expand-btn:active,\nhtml[data-theme] body .input-area #attachment-btn:active,\nhtml[data-theme] body .input-area #send-btn:active {\n    background: transparent !important;\n    color: var(--wx-icon) !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn:active,\nhtml[data-theme] body .input-area #attachment-btn:active,\nhtml[data-theme] body .input-area #send-btn:active {\n    opacity: .42 !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn > *,\nhtml[data-theme] body .input-area #attachment-btn > *,\nhtml[data-theme] body .input-area #send-btn > * {\n    display: none !important;\n}\n\nhtml[data-theme] body .input-area #collapse-expand-btn::before,\nhtml[data-theme] body .input-area #attachment-btn::before,\nhtml[data-theme] body .input-area #send-btn::before {\n    content: \"\" !important;\n    display: block !important;\n    flex: 0 0 auto !important;\n    width: 30px !important;\n    height: 30px !important;\n    padding: 0 !important;\n    border: 0 !important;\n    background: currentColor !important;\n    background-color: currentColor !important;\n    box-shadow: none !important;\n    transform: none !important;\n}\n\n/* 左侧语音收纳图标 */\nhtml[data-theme] body .input-area #collapse-expand-btn::before {\n    width: 35px !important;\n    height: 35px !important;\n    -webkit-mask: var(--wx-icon-voice) center / contain no-repeat !important;\n    mask: var(--wx-icon-voice) center / contain no-repeat !important;\n}\n\n/* 表情图标 */\nhtml[data-theme] body .input-area #attachment-btn::before {\n    width: 34px !important;\n    height: 34px !important;\n    -webkit-mask: var(--wx-icon-smile) center / contain no-repeat !important;\n    mask: var(--wx-icon-smile) center / contain no-repeat !important;\n}\n\n/* 加号图标 */\nhtml[data-theme] body .input-area #send-btn::before {\n    width: 32px !important;\n    height: 32px !important;\n    -webkit-mask: var(--wx-icon-plus) center / contain no-repeat !important;\n    mask: var(--wx-icon-plus) center / contain no-repeat !important;\n}\n\n/* =========================================================\n   4. 输入引用预览与收纳面板\n   ========================================================= */\n\nhtml[data-theme] body .input-area #reply-preview-container {\n    order: 0 !important;\n    flex: 0 0 100% !important;\n    width: 100% !important;\n    max-width: 100% !important;\n    box-sizing: border-box !important;\n    margin: 0 !important;\n    padding: 0 0 3px !important;\n}\n\nhtml[data-theme] body .input-area.reply-on {\n    border: 0 !important;\n    border-radius: 0 !important;\n    padding: 6px 10px !important;\n}\n\nhtml[data-theme] body .input-area .rp-bar {\n    box-sizing: border-box !important;\n    min-height: 32px !important;\n    padding: 5px 9px 5px 11px !important;\n    background: var(--wx-quote-bg) !important;\n    border: .5px solid var(--wx-quote-border) !important;\n    border-radius: 5px !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: blur(14px) !important;\n    backdrop-filter: blur(14px) !important;\n}\n\nhtml[data-theme] body .input-area .rp-text {\n    min-width: 0 !important;\n    color: var(--wx-quote-text) !important;\n    font-size: 13.5px !important;\n    font-weight: 400 !important;\n    white-space: nowrap !important;\n    overflow: hidden !important;\n    text-overflow: ellipsis !important;\n}\n\nhtml[data-theme] body #collapsed-extras-panel {\n    max-height: 42vh !important;\n    overflow-x: hidden !important;\n    overflow-y: auto !important;\n    -webkit-overflow-scrolling: touch !important;\n    background: var(--wx-bottom-bg) !important;\n    border-top: .5px solid var(--wx-divider) !important;\n}\n\nhtml[data-theme] body .collapsed-extras-inner {\n    padding: 18px 14px 14px !important;\n}\n\nhtml[data-theme] body .wx-extra-icon {\n    background: var(--wx-input-bg) !important;\n    color: var(--wx-icon) !important;\n    border: 1px solid var(--wx-divider) !important;\n    border-radius: 12px !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body .wx-extra-label {\n    color: var(--wx-sub) !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body .wx-extra-item:active .wx-extra-icon {\n    background: var(--wx-quote-bg) !important;\n    transform: scale(.94) !important;\n}\n\n/* =========================================================\n   5. 消息行与双方头像\n   ========================================================= */\n\nhtml[data-theme] body #chat-container .message-wrapper.message-wrapper {\n    box-sizing: border-box !important;\n    max-width: 88% !important;\n    margin-top: 0 !important;\n    margin-bottom: 14px !important;\n    gap: 10px !important;\n    align-items: flex-start !important;\n    overflow: visible !important;\n}\n\nhtml[data-theme] body #chat-container .message-wrapper.sent {\n    align-self: flex-end !important;\n    flex-direction: row-reverse !important;\n}\n\nhtml[data-theme] body #chat-container .message-wrapper.received {\n    align-self: flex-start !important;\n    flex-direction: row !important;\n}\n\nhtml[data-theme] body #chat-container .message-content-wrapper {\n    position: relative !important;\n    min-width: 0 !important;\n    max-width: 100% !important;\n    overflow: visible !important;\n}\n\nhtml[data-theme] body #chat-container .message-wrapper .message-avatar,\nhtml[data-theme] body #chat-container .message-wrapper .message-avatar.hidden {\n    display: block !important;\n    visibility: visible !important;\n    opacity: 1 !important;\n\n    box-sizing: border-box !important;\n    width: 40px !important;\n    height: 40px !important;\n    min-width: 40px !important;\n    max-width: 40px !important;\n    flex: 0 0 40px !important;\n\n    align-self: flex-start !important;\n    margin: 0 !important;\n    padding: 0 !important;\n    border: 0 !important;\n    border-radius: 5px !important;\n    box-shadow: none !important;\n    overflow: hidden !important;\n    clip-path: none !important;\n    -webkit-mask: none !important;\n    mask: none !important;\n}\n\nhtml[data-theme] body #chat-container .message-avatar img {\n    display: block !important;\n    width: 100% !important;\n    height: 100% !important;\n    border: 0 !important;\n    border-radius: 5px !important;\n    object-fit: cover !important;\n}\n\nhtml[data-theme] body #chat-container .message-avatar > div {\n    border-radius: 5px !important;\n}\n\nhtml[data-theme] body #chat-container .group-sender-name {\n    margin: 0 0 3px !important;\n    padding: 0 2px !important;\n    color: var(--wx-sub) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 12px !important;\n    font-weight: 400 !important;\n    line-height: 1.25 !important;\n    opacity: 1 !important;\n}\n\n/* =========================================================\n   6. 气泡与圆弧尾巴\n   ========================================================= */\n\nhtml[data-theme] body #chat-container\n.message.message-sent:not(.message-image-bubble-none),\nhtml[data-theme] body #chat-container\n.message.message-received:not(.message-image-bubble-none) {\n    position: relative !important;\n    box-sizing: border-box !important;\n    min-width: 0 !important;\n    max-width: 100% !important;\n    overflow: visible !important;\n\n    padding: 8px 12px !important;\n    border-radius: 5px !important;\n    box-shadow: none !important;\n    background-image: none !important;\n\n    font-family: var(--wx-font) !important;\n    font-size: 17px !important;\n    font-weight: 400 !important;\n    line-height: 1.4 !important;\n    letter-spacing: 0 !important;\n    overflow-wrap: anywhere !important;\n    word-break: break-word !important;\n}\n\nhtml[data-theme] body #chat-container\n.message.message-sent:not(.message-image-bubble-none) {\n    background: var(--wx-sent-bg) !important;\n    background-color: var(--wx-sent-bg) !important;\n    border: 1px solid var(--wx-sent-border) !important;\n    color: var(--wx-sent-text) !important;\n}\n\nhtml[data-theme] body #chat-container\n.message.message-received:not(.message-image-bubble-none) {\n    background: var(--wx-recv-bg) !important;\n    background-color: var(--wx-recv-bg) !important;\n    border: 1px solid var(--wx-recv-border) !important;\n    color: var(--wx-recv-text) !important;\n}\n\nhtml[data-theme] body #chat-container\n.message:not(.message-image-bubble-none) > div:not(.reply-indicator) {\n    color: inherit !important;\n    font-family: inherit !important;\n}\n\nhtml[data-theme] body #chat-container\n.message.message-sent:not(.message-image-bubble-none)::after {\n    content: \"\" !important;\n    display: block !important;\n    position: absolute !important;\n    top: 8px !important;\n    right: -7px !important;\n    left: auto !important;\n\n    width: 10px !important;\n    height: 22px !important;\n    padding: 0 !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n\n    background: var(--wx-sent-bg) !important;\n    background-color: var(--wx-sent-bg) !important;\n\n    -webkit-mask: var(--wx-tail-shape) center / contain no-repeat !important;\n    mask: var(--wx-tail-shape) center / contain no-repeat !important;\n    transform: none !important;\n}\n\nhtml[data-theme] body #chat-container\n.message.message-received:not(.message-image-bubble-none)::after {\n    content: \"\" !important;\n    display: block !important;\n    position: absolute !important;\n    top: 8px !important;\n    left: -7px !important;\n    right: auto !important;\n\n    width: 10px !important;\n    height: 22px !important;\n    padding: 0 !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n\n    background: var(--wx-recv-bg) !important;\n    background-color: var(--wx-recv-bg) !important;\n\n    -webkit-mask: var(--wx-tail-shape) center / contain no-repeat !important;\n    mask: var(--wx-tail-shape) center / contain no-repeat !important;\n    transform: scaleX(-1) !important;\n}\n\n/* =========================================================\n   7. 引用消息\n   ========================================================= */\n\nhtml[data-theme] body #chat-container .message .reply-sep {\n    display: none !important;\n}\n\nhtml[data-theme] body #chat-container\n.message-wrapper.message-wrapper:has(.reply-indicator) {\n    margin-bottom: 46px !important;\n}\n\nhtml[data-theme] body #chat-container .message .reply-indicator {\n    display: flex !important;\n    align-items: center !important;\n    position: absolute !important;\n    top: calc(100% + 5px) !important;\n    bottom: auto !important;\n\n    box-sizing: border-box !important;\n    width: max-content !important;\n    max-width: min(68vw, 320px) !important;\n    min-width: 0 !important;\n    margin: 0 !important;\n    padding: 4px 9px !important;\n\n    background: var(--wx-quote-bg) !important;\n    background-color: var(--wx-quote-bg) !important;\n    border: .5px solid var(--wx-quote-border) !important;\n    border-radius: 4px !important;\n    box-shadow: none !important;\n\n    -webkit-backdrop-filter: blur(16px) saturate(125%) !important;\n    backdrop-filter: blur(16px) saturate(125%) !important;\n\n    color: var(--wx-quote-text) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 13px !important;\n    font-weight: 400 !important;\n    line-height: 1.35 !important;\n    letter-spacing: 0 !important;\n    text-align: left !important;\n    white-space: nowrap !important;\n    overflow: hidden !important;\n    opacity: 1 !important;\n}\n\nhtml[data-theme] body #chat-container\n.message-wrapper.received .message .reply-indicator {\n    left: 0 !important;\n    right: auto !important;\n}\n\nhtml[data-theme] body #chat-container\n.message-wrapper.sent .message .reply-indicator {\n    left: auto !important;\n    right: 0 !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator .reply-indicator-sender {\n    display: block !important;\n    flex: 0 0 auto !important;\n    min-width: 0 !important;\n    margin: 0 !important;\n    padding: 0 !important;\n    color: var(--wx-quote-text) !important;\n    font-size: inherit !important;\n    font-weight: 400 !important;\n    line-height: inherit !important;\n    opacity: 1 !important;\n    white-space: nowrap !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator .reply-indicator-sender::after {\n    content: \"：\" !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator[data-reply-name]::before,\nhtml[data-theme] body #chat-container\n.message .reply-indicator[data-wx-quote-name]::before {\n    display: block !important;\n    flex: 0 0 auto !important;\n    color: var(--wx-quote-text) !important;\n    font-size: inherit !important;\n    font-weight: 400 !important;\n    white-space: nowrap !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator[data-reply-name]::before {\n    content: attr(data-reply-name) \"：\" !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator[data-wx-quote-name]::before {\n    content: attr(data-wx-quote-name) \"：\" !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator .reply-indicator-text {\n    display: block !important;\n    flex: 1 1 auto !important;\n    min-width: 0 !important;\n    max-width: none !important;\n    margin: 0 !important;\n    padding: 0 !important;\n\n    color: var(--wx-quote-text) !important;\n    font-size: inherit !important;\n    font-weight: 400 !important;\n    font-style: normal !important;\n    line-height: inherit !important;\n    letter-spacing: 0 !important;\n    opacity: 1 !important;\n\n    white-space: nowrap !important;\n    overflow: hidden !important;\n    text-overflow: ellipsis !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .reply-indicator:hover,\nhtml[data-theme] body #chat-container\n.message .reply-indicator:active {\n    background: var(--wx-quote-bg) !important;\n    opacity: .72 !important;\n}\n\n/* =========================================================\n   8. 时间与日期\n   ========================================================= */\n\nhtml[data-theme] body #chat-container .message-wrapper .message-meta {\n    display: none !important;\n}\n\nhtml[data-theme] body #chat-container .date-divider,\nhtml[data-theme] body #chat-container .day-divider,\nhtml[data-theme] body #chat-container .chat-date-divider,\nhtml[data-theme] body #chat-container .date-separator {\n    display: flex !important;\n    align-items: center !important;\n    justify-content: center !important;\n    align-self: stretch !important;\n    box-sizing: border-box !important;\n    width: 100% !important;\n    margin: 12px 0 !important;\n    padding: 0 !important;\n    background: transparent !important;\n    border: 0 !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body #chat-container .date-divider::before,\nhtml[data-theme] body #chat-container .date-divider::after,\nhtml[data-theme] body #chat-container .day-divider::before,\nhtml[data-theme] body #chat-container .day-divider::after,\nhtml[data-theme] body #chat-container .chat-date-divider::before,\nhtml[data-theme] body #chat-container .chat-date-divider::after,\nhtml[data-theme] body #chat-container .date-separator::before,\nhtml[data-theme] body #chat-container .date-separator::after {\n    display: none !important;\n    content: none !important;\n}\n\nhtml[data-theme] body #chat-container .time-separator,\nhtml[data-theme] body #chat-container .date-divider > span,\nhtml[data-theme] body #chat-container .day-divider > span,\nhtml[data-theme] body #chat-container .chat-date-divider > span,\nhtml[data-theme] body #chat-container .date-separator > span,\nhtml[data-theme] body #chat-container .date-divider .date-text {\n    display: block !important;\n    align-self: center !important;\n    box-sizing: border-box !important;\n    width: max-content !important;\n    max-width: 80vw !important;\n    margin: 10px auto !important;\n    padding: 2px 6px !important;\n\n    background: var(--wx-time-bg) !important;\n    background-color: var(--wx-time-bg) !important;\n    border: .25px solid var(--wx-time-border) !important;\n    border-radius: 5px !important;\n    box-shadow: none !important;\n\n    -webkit-backdrop-filter: blur(14px) saturate(120%) !important;\n    backdrop-filter: blur(14px) saturate(120%) !important;\n\n    color: var(--wx-time-text) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 13px !important;\n    font-weight: 400 !important;\n    line-height: 1.25 !important;\n    letter-spacing: 0 !important;\n    text-align: center !important;\n    text-shadow: none !important;\n    white-space: nowrap !important;\n}\n\nhtml[data-theme] body #chat-container .date-divider > span,\nhtml[data-theme] body #chat-container .day-divider > span,\nhtml[data-theme] body #chat-container .chat-date-divider > span,\nhtml[data-theme] body #chat-container .date-separator > span {\n    margin: 0 auto !important;\n}\n\n/* =========================================================\n   9. 拍一拍与系统消息\n   ========================================================= */\n\nhtml[data-theme] body #chat-container .system-message {\n    align-self: center !important;\n    box-sizing: border-box !important;\n    max-width: 86% !important;\n    margin: 8px auto !important;\n    padding: 4px 12px !important;\n\n    background: transparent !important;\n    background-color: transparent !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: none !important;\n    backdrop-filter: none !important;\n\n    color: var(--wx-sub) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 12.5px !important;\n    font-weight: 400 !important;\n    line-height: 1.45 !important;\n    letter-spacing: 0 !important;\n    text-align: center !important;\n    text-shadow: none !important;\n}\n\nhtml[data-theme] body #chat-container .system-message::before,\nhtml[data-theme] body #chat-container .system-message::after {\n    display: none !important;\n    content: none !important;\n    background: none !important;\n}\n\n/* =========================================================\n   10. 图片、表情包、红包、卡片不受气泡影响\n   ========================================================= */\n\nhtml[data-theme] body #chat-container\n.message.message-image-bubble-none,\nhtml[data-theme] body #chat-container .message-sticker,\nhtml[data-theme] body #chat-container .sticker-message,\nhtml[data-theme] body #chat-container .chat-sticker-message,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker),\nhtml[data-theme] body #chat-container .message:has(> .sticker-message),\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card),\nhtml[data-theme] body #chat-container .message:has(> .survey-card),\nhtml[data-theme] body #chat-container .message:has(> .sv-card),\nhtml[data-theme] body #chat-container .message:has(> .avreq-card) {\n    box-sizing: border-box !important;\n    width: auto !important;\n    min-width: 0 !important;\n    max-width: none !important;\n    margin: 0 !important;\n    padding: 0 !important;\n    overflow: visible !important;\n\n    background: transparent !important;\n    background-color: transparent !important;\n    background-image: none !important;\n    border: 0 !important;\n    border-color: transparent !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: none !important;\n    backdrop-filter: none !important;\n}\n\nhtml[data-theme] body #chat-container\n.message.message-image-bubble-none::before,\nhtml[data-theme] body #chat-container\n.message.message-image-bubble-none::after,\nhtml[data-theme] body #chat-container .message-sticker::before,\nhtml[data-theme] body #chat-container .message-sticker::after,\nhtml[data-theme] body #chat-container .sticker-message::before,\nhtml[data-theme] body #chat-container .sticker-message::after,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker)::before,\nhtml[data-theme] body #chat-container .message:has(> .message-sticker)::after,\nhtml[data-theme] body #chat-container .message:has(> .sticker-message)::before,\nhtml[data-theme] body #chat-container .message:has(> .sticker-message)::after,\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card)::before,\nhtml[data-theme] body #chat-container .message:has(> .red-packet-card)::after,\nhtml[data-theme] body #chat-container .message:has(> .survey-card)::before,\nhtml[data-theme] body #chat-container .message:has(> .survey-card)::after,\nhtml[data-theme] body #chat-container .message:has(> .sv-card)::before,\nhtml[data-theme] body #chat-container .message:has(> .sv-card)::after,\nhtml[data-theme] body #chat-container .message:has(> .avreq-card)::before,\nhtml[data-theme] body #chat-container .message:has(> .avreq-card)::after {\n    display: none !important;\n    content: none !important;\n    background: none !important;\n    border: 0 !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body #chat-container .message-image,\nhtml[data-theme] body #chat-container .message-image-only {\n    display: block !important;\n    width: 180px !important;\n    max-width: 62vw !important;\n    height: auto !important;\n    aspect-ratio: 3 / 4 !important;\n    object-fit: cover !important;\n    border: 0 !important;\n    border-radius: 16px !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body #chat-container .message-sticker img,\nhtml[data-theme] body #chat-container .sticker-message img,\nhtml[data-theme] body #chat-container .chat-sticker-message img,\nhtml[data-theme] body #chat-container .message-sticker-img {\n    display: block !important;\n    max-width: min(62vw, 220px) !important;\n    height: auto !important;\n    background: transparent !important;\n    border: 0 !important;\n    box-shadow: none !important;\n    object-fit: contain !important;\n}\n\nhtml[data-theme] body #chat-container .message-image-stack {\n    position: relative !important;\n    flex-shrink: 0 !important;\n    margin: 0 !important;\n    padding: 0 !important;\n    background: transparent !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    box-shadow: none !important;\n    overflow: visible !important;\n}\n\nhtml[data-theme] body #chat-container .message-image-stack img {\n    background: var(--wx-recv-bg) !important;\n    border: 1px solid var(--wx-divider) !important;\n    border-radius: 8px !important;\n    box-shadow: 0 2px 7px rgba(0, 0, 0, .08) !important;\n    object-fit: cover !important;\n}\n\nhtml[data-theme] body #chat-container .red-packet-card,\nhtml[data-theme] body #chat-container .survey-card,\nhtml[data-theme] body #chat-container .sv-card,\nhtml[data-theme] body #chat-container .avreq-card {\n    position: relative !important;\n    z-index: 1 !important;\n    max-width: 100% !important;\n    pointer-events: auto !important;\n}\n\n/* =========================================================\n   11. 语音消息与语音转文字\n   ========================================================= */\n\nhtml[data-theme] body #chat-container\n.message-sent .voice-message-bubble,\nhtml[data-theme] body #chat-container\n.message-received .voice-message-bubble {\n    min-width: 110px !important;\n    padding: 0 !important;\n    background: transparent !important;\n    border: 0 !important;\n    box-shadow: none !important;\n    color: inherit !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .voice-message-bubble .voice-icon {\n    width: 26px !important;\n    height: 26px !important;\n    background: transparent !important;\n    border: 0 !important;\n    border-radius: 0 !important;\n    color: inherit !important;\n    font-size: 14px !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .voice-message-bubble .voice-wave-bar {\n    background: currentColor !important;\n    opacity: .58 !important;\n}\n\nhtml[data-theme] body #chat-container\n.message .voice-message-bubble .voice-duration {\n    color: inherit !important;\n    font-size: 13px !important;\n    font-weight: 400 !important;\n    opacity: .78 !important;\n}\n\nhtml[data-theme] body #chat-container .voice-transcript {\n    box-sizing: border-box !important;\n    max-width: min(68vw, 320px) !important;\n    margin-top: 6px !important;\n    padding: 5px 9px !important;\n    background: var(--wx-quote-bg) !important;\n    border: .5px solid var(--wx-quote-border) !important;\n    border-radius: 4px !important;\n    color: var(--wx-quote-text) !important;\n    font-family: var(--wx-font) !important;\n    font-size: 13.5px !important;\n    font-weight: 400 !important;\n    line-height: 1.45 !important;\n    box-shadow: none !important;\n    -webkit-backdrop-filter: blur(16px) !important;\n    backdrop-filter: blur(16px) !important;\n}\n\n/* =========================================================\n   12. 正在输入、表情弹层与长按菜单\n   ========================================================= */\n\nhtml[data-theme] body .typing-indicator {\n    background: var(--wx-recv-bg) !important;\n    color: var(--wx-sub) !important;\n    border: 1px solid var(--wx-divider) !important;\n    border-radius: 6px !important;\n    box-shadow: none !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body .typing-indicator-label {\n    color: var(--wx-sub) !important;\n    font-weight: 400 !important;\n    letter-spacing: 0 !important;\n}\n\nhtml[data-theme] body .typing-indicator-avatar,\nhtml[data-theme] body .typing-indicator-avatar img {\n    border-radius: 5px !important;\n    box-shadow: none !important;\n}\n\nhtml[data-theme] body #typing-indicator-wrapper {\n    left: 0 !important;\n    right: 0 !important;\n    padding-left: calc(12px + env(safe-area-inset-left, 0px)) !important;\n    padding-right: calc(12px + env(safe-area-inset-right, 0px)) !important;\n    background: transparent !important;\n    pointer-events: none !important;\n}\n\nhtml[data-theme] body .typing-indicator {\n    pointer-events: auto !important;\n}\n\nhtml[data-theme] body .sticker-picker-popover,\nhtml[data-theme] body .csm-card {\n    background: var(--wx-bottom-bg) !important;\n    background-color: var(--wx-bottom-bg) !important;\n    border: 1px solid var(--wx-divider) !important;\n    color: var(--wx-ink) !important;\n    box-shadow: 0 10px 32px rgba(0, 0, 0, .14) !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body .sticker-picker-header,\nhtml[data-theme] body .csm-head,\nhtml[data-theme] body .csm-upload {\n    background: var(--wx-bottom-bg) !important;\n    border-color: var(--wx-divider) !important;\n    color: var(--wx-ink) !important;\n}\n\nhtml[data-theme] body .sticker-group-tab,\nhtml[data-theme] body .csm-cat {\n    color: var(--wx-sub) !important;\n    border-color: var(--wx-divider) !important;\n    font-family: var(--wx-font) !important;\n}\n\nhtml[data-theme] body .sticker-group-tab.active,\nhtml[data-theme] body .csm-cat.active {\n    color: var(--wx-ink) !important;\n    border-color: #07C160 !important;\n    background: var(--wx-input-bg) !important;\n}\n\nhtml[data-theme] body .c2-actionfloat {\n    background: var(--wx-quote-bg) !important;\n    border: .5px solid var(--wx-quote-border) !important;\n    border-radius: 8px !important;\n    -webkit-backdrop-filter: blur(16px) !important;\n    backdrop-filter: blur(16px) !important;\n}\n\nhtml[data-theme] body .c2-actionfloat .meta-action-btn {\n    color: var(--wx-ink) !important;\n}\n\n/* =========================================================\n   13. 滚动条与点击细节\n   ========================================================= */\n\nhtml[data-theme] body #chat-container,\nhtml[data-theme] body .input-area-wrapper,\nhtml[data-theme] body #chat-container .message,\nhtml[data-theme] body #chat-container .message-avatar,\nhtml[data-theme] body .input-area button {\n    -webkit-tap-highlight-color: transparent !important;\n}\n\nhtml[data-theme] body #chat-container,\nhtml[data-theme] body #collapsed-extras-panel {\n    scrollbar-width: none !important;\n    -ms-overflow-style: none !important;\n}\n\nhtml[data-theme] body #chat-container::-webkit-scrollbar,\nhtml[data-theme] body #collapsed-extras-panel::-webkit-scrollbar {\n    display: none !important;\n    width: 0 !important;\n    height: 0 !important;\n}\n\n/* =========================================================\n   14. 兼容回退\n   ========================================================= */\n\n@supports not selector(:has(*)) {\n    html[data-theme] body #chat-container .message .reply-indicator {\n        position: relative !important;\n        top: auto !important;\n        left: auto !important;\n        right: auto !important;\n        bottom: auto !important;\n        width: 100% !important;\n        max-width: 100% !important;\n        margin-top: 6px !important;\n    }\n}\n\n@supports not ((backdrop-filter: blur(1px)) or\n               (-webkit-backdrop-filter: blur(1px))) {\n    html[data-theme] body #chat-container .message .reply-indicator,\n    html[data-theme] body .input-area .rp-bar,\n    html[data-theme] body .voice-transcript {\n        background: #F5F3F1 !important;\n    }\n\n    html[data-theme] body #chat-container .time-separator,\n    html[data-theme] body #chat-container .date-divider > span,\n    html[data-theme] body #chat-container .day-divider > span,\n    html[data-theme] body #chat-container .chat-date-divider > span,\n    html[data-theme] body #chat-container .date-separator > span {\n        background: #FFFFFF !important;\n    }\n\n    html[data-theme=\"dark\"] body #chat-container .message .reply-indicator,\n    html[data-chat-night=\"1\"] body #chat-container .message .reply-indicator,\n    html[data-theme=\"dark\"] body .input-area .rp-bar,\n    html[data-chat-night=\"1\"] body .input-area .rp-bar {\n        background: #2E2E30 !important;\n    }\n\n    html[data-theme=\"dark\"] body #chat-container .time-separator,\n    html[data-theme=\"dark\"] body #chat-container .date-divider > span,\n    html[data-chat-night=\"1\"] body #chat-container .time-separator,\n    html[data-chat-night=\"1\"] body #chat-container .date-divider > span {\n        background: #3A3A3C !important;\n    }\n}\n\n/* =========================================================\n   15. 窄屏、横屏与桌面端\n   ========================================================= */\n\n@media (max-width: 360px) {\n    html[data-theme] body #chat-container {\n        padding-left: calc(9px + env(safe-area-inset-left, 0px)) !important;\n        padding-right: calc(9px + env(safe-area-inset-right, 0px)) !important;\n    }\n\n    html[data-theme] body #chat-container .message-wrapper.message-wrapper {\n        max-width: 92% !important;\n        gap: 8px !important;\n    }\n\n    html[data-theme] body .header.c2-on .c2-top {\n        grid-template-columns: 72px minmax(0, 1fr) 72px !important;\n    }\n\n    html[data-theme] body .input-area {\n        gap: 5px !important;\n        padding-left: 7px !important;\n        padding-right: 7px !important;\n    }\n\n    html[data-theme] body .input-area .input-buttons {\n        gap: 4px !important;\n    }\n\n    html[data-theme] body .input-area #message-input {\n        padding-left: 8px !important;\n        padding-right: 8px !important;\n        font-size: 16px !important;\n    }\n}\n\n@media (orientation: landscape) and (max-height: 520px) {\n    html[data-theme] body .header.c2-on .c2-top {\n        padding-top:\n            max(\n                var(--sat, env(safe-area-inset-top, 0px)),\n                var(--safe-top-min, 0px)\n            ) !important;\n        padding-bottom: 1px !important;\n    }\n\n    html[data-theme] body .input-area {\n        min-height: 42px !important;\n        padding-top: 2px !important;\n        padding-bottom: 2px !important;\n    }\n\n    html[data-theme] body #chat-container {\n        padding-top: 8px !important;\n        padding-bottom: 10px !important;\n    }\n\n    html[data-theme] body #collapsed-extras-panel {\n        max-height: 52vh !important;\n    }\n}\n\n@media (min-width: 768px) {\n    html[data-theme] body #chat-container .message-wrapper.message-wrapper {\n        max-width: min(76%, 680px) !important;\n    }\n\n    html[data-theme] body #chat-container .message .reply-indicator {\n        max-width: min(54vw, 420px) !important;\n    }\n\n    html[data-theme] body .input-area {\n        padding-left: max(14px, calc((100vw - 880px) / 2)) !important;\n        padding-right: max(14px, calc((100vw - 880px) / 2)) !important;\n    }\n}";

    /* 内置预设有改动时递增：老用户下次打开外观页会原地升级内置项的 CSS，不动用户自己的预设 */
    var CHAT_BUILTIN_REV = 3;

    var CHAT_BUILTINS = [
        { id: 'pbuiltin-default', name: '默认美化', time: '内置 · 应用后回到原生默认', builtin: true, css: DEFAULT_BEAUTY_CSS },
        { id: 'pbuiltin-info-blue', name: '信息蓝', time: '内置 · iOS 信息风格完整版', builtin: true, css: INFO_BLUE_FULL_CSS },
        { id: 'pbuiltin-wechat', name: '微信美化', time: '内置 · 仿微信完整版', builtin: true, css: WECHAT_FULL_CSS }
    ];


    /* 内置补齐：每个内置只种一次（记在 settings.__chatBuiltinSeeded），
       老用户下次打开外观页会自动多出新的内置项；已有的同 id / 同名内置原地升级，不丢用户自己的预设 */
    function ensureChatSeeded() {
        var s = (typeof settings !== 'undefined') ? settings : null;
        var list = chatItems();
        var seeded = (s && Array.isArray(s.__chatBuiltinSeeded)) ? s.__chatBuiltinSeeded.slice() : [];
        var revStale = !s || s.__chatBuiltinRev !== CHAT_BUILTIN_REV;
        var changed = false;
        CHAT_BUILTINS.forEach(function (b) {
            if (seeded.indexOf(b.id) !== -1 && !revStale) return;
            var old = list.filter(function (x) { return x && (x.id === b.id || (x.name === b.name && x.time === '内置')); })[0];
            if (old) {
                old.id = b.id; old.name = b.name; old.time = b.time; old.css = b.css; old.builtin = true;
            } else {
                list.push({ id: b.id, name: b.name, time: b.time, builtin: true, css: b.css });
            }
            if (seeded.indexOf(b.id) === -1) seeded.push(b.id);
            changed = true;
        });
        if (s) { try { s.__chatBuiltinSeeded = seeded; s.__chatUiSeeded = true; s.__chatBuiltinRev = CHAT_BUILTIN_REV; } catch (e) { } }
        if (changed) { MIRROR[CHAT_KEY] = list; persist(); }
    }

    function saveChatPreset() {
        var ta = chatTextarea();
        var css = ta ? ta.value : '';
        if (!css || !css.trim()) {
            toast('先写一段聊天界面 CSS 再保存', 'error');
            return;
        }

        var nameEl = $('chat-ui-preset-name');
        var name = (nameEl && nameEl.value ? nameEl.value : '').trim();
        if (!name) name = '聊天界面 ' + (chatItems().length + 1);

        chatItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        var bar = $('chat-ui-name-bar');
        if (bar) bar.classList.remove('is-open');
        refreshChat();
        var drawer = $('chat-ui-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存聊天界面预设「' + name + '」', 'success');
    }

    function applyChatPreset(id, name) {
        var list = chatItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;

        var ta = chatTextarea();
        if (ta) ta.value = item.css;
        if (typeof settings !== 'undefined' && settings) settings.customChatUiCss = item.css;
        window.applyCustomChatUiCss(item.css);
        persist();
        setChatStatus('已应用「' + item.name + '」');
        toast('已应用「' + item.name + '」', 'success');
    }

    function deleteChatPreset(id, name) {
        var list = chatItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;
        if (item.builtin) { toast('内置预设不可删除', 'info'); return; }
        if (!window.confirm('删除聊天界面预设「' + item.name + '」？')) return;
        list.splice(list.indexOf(item), 1);
        persist();
        refreshChat();
        toast('已删除', 'success');
    }

    function setChatStatus(text) {
        var el = $('chat-ui-status');
        if (!el) return;
        el.textContent = text;
        el.classList.add('is-on');
        clearTimeout(el._timer);
        el._timer = setTimeout(function () { el.classList.remove('is-on'); }, 1800);
    }

    /* v95：恢复默认 —— 清空聊天界面 CSS 并立刻撤掉注入的 <style>，回到站点默认样式 */
    function resetChatCss() {
        var ta = chatTextarea();
        if (ta) ta.value = '';
        if (typeof settings !== 'undefined' && settings) settings.customChatUiCss = '';
        window.applyCustomChatUiCss('');
        persist();
        setChatStatus('已恢复默认样式');
        toast('已恢复默认聊天界面', 'success');
    }

    function exportChatCss() {
        var ta = chatTextarea();
        var css = ta ? ta.value : '';
        if (!css || !css.trim()) {
            toast('还没有可导出的 CSS', 'error');
            return;
        }
        var blob = new Blob([css], { type: 'text/css;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'chat-ui-' + stamp().replace(/[-: ]/g, '') + '.css';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        toast('已导出 CSS 文件', 'success');
    }

    /* ---------------- 初始化 ---------------- */

    function bindDrawer(drawerId) {
        var drawer = $(drawerId);
        if (!drawer) return;
        if (drawer.dataset.czBound !== '1') {
            drawer.dataset.czBound = '1';
            var head = drawer.querySelector('.cz-drawer-head');
            if (head) {
                head.addEventListener('click', function (event) {
                    event.preventDefault();
                    toggleDrawer(drawer);
                });
            }
        }
        bindPresetClicks();
    }

    /* 统一的点击委托（捕获阶段）：容器重建 / 层级再深 / 别人 stopPropagation 都不会丢事件 */
    function bindPresetClicks() {
        if (window.__czPresetClicks) return;
        window.__czPresetClicks = true;
        document.addEventListener('click', function (event) {
            var btn = event.target && event.target.closest ? event.target.closest('[data-act]') : null;
            if (!btn) return;
            var drawer = btn.closest('.cz-drawer');
            if (!drawer) return;
            var itemEl = btn.closest('.cz-item');
            if (!itemEl) return;
            var id = itemEl.getAttribute('data-id');
            var act = btn.getAttribute('data-act');
            var nameEl = itemEl.querySelector('.cz-item-name');
            var name = nameEl ? nameEl.textContent : '';
            if (drawer.id === 'bubble-preset-drawer') {
                if (act === 'apply') applyBubblePreset(id, name);
                if (act === 'del') deleteBubblePreset(id, name);
            } else if (drawer.id === 'chat-ui-preset-drawer') {
                if (act === 'apply') applyChatPreset(id, name);
                if (act === 'del') deleteChatPreset(id, name);
            } else if (drawer.id === 'global-css-preset-drawer') {
                if (act === 'apply') applyGlobalPreset(id, name);
                if (act === 'del') deleteGlobalPreset(id, name);
            }
        }, true);
    }

    /* ---------------- 全局主题 CSS 预设 ---------------- */

    function globalItems() { return store(GLOBAL_KEY); }

    function refreshGlobal() {
        renderList($('global-css-preset-list'), $('global-css-preset-count'), globalItems(), 'global');
    }

    function globalTextarea() { return $('custom-global-css'); }

    function saveGlobalPreset() {
        var ta = globalTextarea();
        var css = ta ? ta.value : '';
        if (!css || !css.trim()) { toast('先写一段全局 CSS 再保存', 'error'); return; }
        var nameEl = $('global-css-preset-name');
        var name = (nameEl && nameEl.value ? nameEl.value : '').trim();
        if (!name) name = '全局主题 ' + (globalItems().length + 1);
        globalItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        var bar = $('global-css-name-bar');
        if (bar) bar.classList.remove('is-open');
        refreshGlobal();
        var drawer = $('global-css-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存全局预设「' + name + '」', 'success');
    }

    function applyGlobalPreset(id, name) {
        var list = globalItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;
        var ta = globalTextarea();
        if (ta) ta.value = item.css;
        if (typeof settings !== 'undefined' && settings) settings.customGlobalCss = item.css;
        if (typeof window.applyGlobalThemeCss === 'function') {
            try { window.applyGlobalThemeCss(item.css); } catch (e) { }
        }
        persist();
        var st = $('global-css-status');
        if (st) {
            st.style.display = 'block';
            st.textContent = '✓ 已应用「' + item.name + '」';
            st.style.color = '#51cf66';
            clearTimeout(st._timer);
            st._timer = setTimeout(function () { st.style.display = 'none'; }, 2000);
        }
        toast('已应用「' + item.name + '」', 'success');
    }

    function deleteGlobalPreset(id, name) {
        var list = globalItems();
        var item = list.filter(function (x) { return x.id === id; })[0];
        if (!item && name) item = list.filter(function (x) { return x.name === name; })[0];
        if (!item) return;
        if (!window.confirm('删除全局预设「' + item.name + '」？')) return;
        list.splice(list.indexOf(item), 1);
        persist();
        refreshGlobal();
        toast('已删除', 'success');
    }

    function init() {
        /* --- 气泡预设 --- */
        var bubbleSave = $('bubble-preset-save');
        if (bubbleSave) {
            bubbleSave.addEventListener('click', function (event) {
                event.preventDefault();
                saveBubblePreset();
            });
        }
        var bubbleName = $('bubble-preset-name');
        if (bubbleName) {
            bubbleName.addEventListener('keydown', function (event) {
                if (event.key === 'Enter') { event.preventDefault(); saveBubblePreset(); }
            });
        }
        bindDrawer('bubble-preset-drawer');
        refreshBubble();

        /* 数据可能晚于脚本就绪：每次打开外观页都把三份列表跟真实数据对齐 */
        var ap = $('appearance-modal');
        if (ap && ap.dataset.czRefresh !== '1') {
            ap.dataset.czRefresh = '1';
            new MutationObserver(function () {
                if (getComputedStyle(ap).display !== 'none') {
                    refreshBubble(); refreshChat(); refreshGlobal();
                    var cta = chatTextarea();
                    var cSaved = (typeof settings !== 'undefined' && settings) ? (settings.customChatUiCss || '') : '';
                    if (cta && cSaved && !cta.value && document.activeElement !== cta) {
                        cta.value = cSaved;
                        window.applyCustomChatUiCss(cSaved);
                    }
                }
            }).observe(ap, { attributes: true, attributeFilter: ['style', 'class'] });
        }

        /* --- 聊天界面 CSS --- */
        var ta = chatTextarea();
        var saved = (typeof settings !== 'undefined' && settings) ? (settings.customChatUiCss || '') : '';
        if (ta && saved) ta.value = saved;
        if (saved) window.applyCustomChatUiCss(saved);

        if (ta) {
            var timer = null;
            ta.addEventListener('input', function () {
                clearTimeout(timer);
                timer = setTimeout(function () {
                    if (typeof settings !== 'undefined' && settings) settings.customChatUiCss = ta.value;
                    window.applyCustomChatUiCss(ta.value);
                    persist();
                    setChatStatus('已实时应用');
                }, 260);
            });
        }

        var chatSaveBtn = $('chat-ui-preset-save');
        if (chatSaveBtn) {
            chatSaveBtn.addEventListener('click', function (event) {
                event.preventDefault();
                var bar = $('chat-ui-name-bar');
                if (bar && !bar.classList.contains('is-open')) {
                    bar.classList.add('is-open');
                    var input = $('chat-ui-preset-name');
                    if (input) setTimeout(function () { input.focus(); }, 60);
                } else {
                    saveChatPreset();
                }
            });
        }

        var chatConfirm = $('chat-ui-name-confirm');
        if (chatConfirm) {
            chatConfirm.addEventListener('click', function (event) {
                event.preventDefault();
                saveChatPreset();
            });
        }

        var chatCancel = $('chat-ui-name-cancel');
        if (chatCancel) {
            chatCancel.addEventListener('click', function (event) {
                event.preventDefault();
                var bar = $('chat-ui-name-bar');
                if (bar) bar.classList.remove('is-open');
            });
        }

        var chatName = $('chat-ui-preset-name');
        if (chatName) {
            chatName.addEventListener('keydown', function (event) {
                if (event.key === 'Enter') { event.preventDefault(); saveChatPreset(); }
            });
        }

        var exportBtn = $('chat-ui-export');
        if (exportBtn) {
            exportBtn.addEventListener('click', function (event) {
                event.preventDefault();
                exportChatCss();
            });
        }

        var resetBtn = $('chat-ui-preset-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', function (event) {
                event.preventDefault();
                resetChatCss();
            });
        }

        bindDrawer('chat-ui-preset-drawer');

        /* --- 全局主题 CSS 预设 --- */
        bindDrawer('global-css-preset-drawer');
        refreshGlobal();
        var gSave = $('global-css-preset-save');
        if (gSave) {
            gSave.addEventListener('click', function (event) {
                event.preventDefault();
                var bar = $('global-css-name-bar');
                if (bar && !bar.classList.contains('is-open')) {
                    bar.classList.add('is-open');
                    var input = $('global-css-preset-name');
                    if (input) setTimeout(function () { input.focus(); }, 60);
                } else {
                    saveGlobalPreset();
                }
            });
        }
        var gConfirm = $('global-css-name-confirm');
        if (gConfirm) {
            gConfirm.addEventListener('click', function (event) {
                event.preventDefault();
                saveGlobalPreset();
            });
        }
        var gCancel = $('global-css-name-cancel');
        if (gCancel) {
            gCancel.addEventListener('click', function (event) {
                event.preventDefault();
                var bar = $('global-css-name-bar');
                if (bar) bar.classList.remove('is-open');
            });
        }
        var gName = $('global-css-preset-name');
        if (gName) {
            gName.addEventListener('keydown', function (event) {
                if (event.key === 'Enter') { event.preventDefault(); saveGlobalPreset(); }
            });
        }

        ensureChatSeeded();
        refreshChat();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();