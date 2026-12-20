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
            return '<div class="cz-item" data-id="' + esc(item.id) + '">' +
                '<div class="cz-item-main">' +
                '<div class="cz-item-name">' + esc(item.name || '未命名') + '</div>' +
                '<div class="cz-item-meta">' + esc(item.time || '') + '</div>' +
                '</div>' +
                '<div class="cz-item-actions">' +
                '<button type="button" class="cz-mini" data-act="apply">应用</button>' +
                '<button type="button" class="cz-mini cz-mini-danger" data-act="del">删除</button>' +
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

    function refreshChat() {
        ensureChatSeeded();
        renderList($('chat-ui-preset-list'), $('chat-ui-preset-count'), chatItems(), 'chat');
    }

    var CHAT_BUILTIN = {
        id: 'pbuiltin-old-card',
        name: '经典字卡（旧版）',
        time: '内置',
        css: [
            "/* 经典字卡（旧版聊天界面） */",
            ".main-chat-area, .message-input, .message-text, .message, .header, .chat-container { font-family: 'Noto Serif SC', serif !important; }",
            ".message-received { background: #f0f0f0 !important; border-radius: 18px 18px 18px 6px !important; }",
            ".message-sent { background: #333333 !important; border-radius: 18px 18px 6px 18px !important; }",
            ".message { box-shadow: 0 6px 18px rgba(0,0,0,0.05) !important; }",
            ".message-input { background: #ffffff !important; border: 1px solid #ebebeb !important; }",
            ".input-area { padding: 10px 12px !important; }",
            ".message-meta { opacity: 0.8 !important; font-size: 11px !important; }"
        ].join('\n')
    };

    /* 只在「一份预设都没有且从未种过」时补一条内置的，用户删空后不会再冒出来 */
    function ensureChatSeeded() {
        var s = (typeof settings !== 'undefined') ? settings : null;
        if (s && s.__chatUiSeeded) return;
        if (!chatItems().length) chatItems().push(CHAT_BUILTIN);
        if (s) { try { s.__chatUiSeeded = true; } catch (e) { } }
        persist();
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