# -*- coding: utf-8 -*-
import io, os

ROOT = r'D:\projects\ovo'
js = io.open(os.path.join(ROOT, 'js', 'bundle-v162.js'), 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(os.path.join(ROOT, 'css', 'bundle-v162.css'), 'rb').read().decode('utf-8').replace('\r\n', '\n')


def rep(src, old, new, tag):
    if src.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (tag, src.count(old)))
    return src.replace(old, new)


# ---------- 1) 单图标覆盖在每次重绘后重新生效（否则刷新就被整体参数盖回去） ----------
js = rep(js,
         "        if (typeof paintDockApps === 'function') paintDockApps();\n        applyIconMetrics();\n        if (typeof applyDeskPositions === 'function') applyDeskPositions();",
         "        if (typeof paintDockApps === 'function') paintDockApps();\n        applyIconMetrics();\n        /* v163：整体参数应用完之后，再把单图标的尺寸 / 字号 / 颜色盖回去 */\n        try {\n            appIconOrder.forEach(function (a) { applyAppIconOverride(a); });\n        } catch (e) {}\n        if (typeof applyDeskPositions === 'function') applyDeskPositions();",
         'icon:paint')

# ---------- 2) 引用头像：从真实 DOM（#my-avatar / #partner-avatar）和 profileData 取 ----------
js = rep(js,
         "        const __qIsMe = msg.replyTo.sender === 'user';\n        const __qAva = (function () {\n            try {\n                const pick = function (id) {\n                    const e = document.getElementById(id);\n                    return (e && e.src) ? e.src : '';\n                };",
         "        /* v163：按被引用那条消息的真正发送者判断左右，而不是只看 replyTo.sender */\n        const __qSrc = (function () {\n            try {\n                const arr = (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : (window.messages || []);\n                for (let i = arr.length - 1; i >= 0; i--) {\n                    const m = arr[i];\n                    if (m && String(m.id) === String(msg.replyTo.id)) return m;\n                }\n            } catch (e) {}\n            return null;\n        })();\n        const __qIsMe = __qSrc ? (__qSrc.sender === 'user' || __qSrc.sender === 'me') : (msg.replyTo.sender === 'user');\n        const __qAva = (function () {\n            try {\n                /* v163：真实头像在 #my-avatar / #partner-avatar 里以 <img> 存在，\n                   之前取 avatar-me / avatar-partner（不存在），所以有头像也读不到。 */\n                const pick = function (id) {\n                    const e = document.getElementById(id);\n                    if (!e) return '';\n                    if (e.tagName === 'IMG' && e.src) return e.src;\n                    const im = e.querySelector ? e.querySelector('img') : null;\n                    return (im && im.src) ? im.src : '';\n                };\n                const __prof = (function () { try { return window.profileData || null; } catch (e) { return null; } })();",
         'avatar:pick')

js = rep(js,
         "                    let me = pick('avatar-me') || pick('profile-avatar-img') || pick('customize-avatar-me');",
         "                    let me = pick('my-avatar') || pick('profile-avatar-img') || pick('customize-avatar-me');\n                    if (!me && __prof && __prof.me && __prof.me.avatar) me = __prof.me.avatar;",
         'avatar:me')

js = rep(js,
         "                let peer = pick('avatar-partner') || pick('customize-avatar-partner');",
         "                let peer = pick('partner-avatar') || pick('customize-avatar-partner');\n                if (!peer && __prof && __prof.partner && __prof.partner.avatar) peer = __prof.partner.avatar;",
         'avatar:peer')

# ---------- 3) 引用头像兜底：渲染早于头像加载时，稍后补齐 ----------
js += r'''

/* ============================================================
   v163：引用条头像补齐（有头像但渲染时刻还没加载出来的 bug）
   ============================================================ */
(function () {
    function srcOf(id) {
        try {
            var e = document.getElementById(id);
            if (!e) return '';
            if (e.tagName === 'IMG' && e.src) return e.src;
            var im = e.querySelector ? e.querySelector('img') : null;
            return (im && im.src) ? im.src : '';
        } catch (err) { return ''; }
    }
    function fixQuoteAvatars() {
        try {
            var peer = srcOf('partner-avatar');
            var me = srcOf('my-avatar');
            var prof = window.profileData || null;
            if (!peer && prof && prof.partner) peer = prof.partner.avatar || '';
            if (!me && prof && prof.me) me = prof.me.avatar || '';
            var list = document.querySelectorAll('.reply-indicator-avatar');
            for (var i = 0; i < list.length; i++) {
                var sp = list[i];
                var q = sp.closest ? sp.closest('.reply-indicator') : null;
                var isMe = q && q.getAttribute('data-from') === 'me';
                var src = isMe ? me : peer;
                var img = sp.querySelector('img');
                if (src) {
                    if (!img) { img = document.createElement('img'); img.alt = ''; sp.appendChild(img); }
                    if (img.getAttribute('src') !== src) img.src = src;
                    sp.style.removeProperty('display');
                } else if (!img) {
                    sp.style.display = 'none';
                }
            }
        } catch (e) {}
    }
    window.__ovoFixQuoteAvatars = fixQuoteAvatars;
    setTimeout(fixQuoteAvatars, 400);
    setTimeout(fixQuoteAvatars, 1500);
    setInterval(function () {
        if (document.querySelector('.reply-indicator-avatar')) fixQuoteAvatars();
    }, 1500);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) setTimeout(fixQuoteAvatars, 300);
    });
})();

/* ============================================================
   v163：「等我说完再回复」开关单一归属，避免多处 click 互相抵消
   ============================================================ */
(function () {
    function sync() {
        var s = window.settings || {};
        var t = document.querySelector('#wait-until-done-toggle');
        if (t) t.classList.toggle('active', !!s.waitUntilDoneEnabled);
        var box = document.getElementById('wait-until-done-settings');
        if (box) box.style.display = s.waitUntilDoneEnabled ? 'block' : 'none';
        var sl = document.getElementById('wait-until-done-seconds-slider');
        if (sl && !sl.dataset.touched) sl.value = Math.max(1, Math.min(60, Number(s.waitUntilDoneSeconds) || 5));
        var sv = document.getElementById('wait-until-done-seconds-value');
        if (sv) sv.textContent = (Math.max(1, Math.min(60, Number(s.waitUntilDoneSeconds) || 5))) + 's';
    }
    function persist() {
        try {
            if (typeof window.saveData === 'function') return window.saveData();
            if (typeof window.throttledSaveData === 'function') return window.throttledSaveData();
            if (typeof window.saveSettings === 'function') return window.saveSettings();
        } catch (e) {}
    }
    document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('#wait-until-done-toggle') : null;
        if (!t) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        var s = window.settings;
        if (!s) return;
        s.waitUntilDoneEnabled = !s.waitUntilDoneEnabled;
        persist();
        sync();
        try {
            if (typeof window.showNotification === 'function') {
                window.showNotification('等我说完再回复已' + (s.waitUntilDoneEnabled ? '开启' : '关闭'), 'success');
            }
        } catch (err) {}
    }, true);
    document.addEventListener('ovo-settings-ready', function () { setTimeout(sync, 80); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(sync, 150); });
    setTimeout(sync, 700);
    setTimeout(sync, 2000);
    setInterval(sync, 2500);
})();

/* ============================================================
   v163：上线不再把云端历史一次性灌进聊天（游标丢失时只对齐，不补发）
   ============================================================ */
(function () {
    function store(k, v) {
        try {
            if (typeof window.AppStore !== 'undefined' && AppStore && typeof AppStore.getItem === 'function') return AppStore.getItem(k);
            return localStorage.getItem('ovo:' + k);
        } catch (e) { return null; }
    }
    window.__ovoPushBaseline = function () { return store('cfPushBaselineDone') === '1'; };
})();
'''

# ---------- 4) 云端 inbox：首次基线 ----------
js = rep(js,
         "      var list = (data.messages || []).slice().sort(function (a, b) {\n        return (Number(a.id) || 0) - (Number(b.id) || 0);\n      });",
         "      var list = (data.messages || []).slice().sort(function (a, b) {\n        return (Number(a.id) || 0) - (Number(b.id) || 0);\n      });\n      /* v163：游标为空（首次配置 / 本地存储被清）时，只把游标对齐到最新，\n         不再把云端 7 天内的历史消息当成新消息灌进聊天，避免每次上线都蹦出一串。 */\n      if (!last && list.length) {\n        var baselineId = Number(list[list.length - 1].id) || 0;\n        if (baselineId) {\n          storeSet(K_LAST, String(baselineId));\n          storeSet('cfPushBaselineDone', '1');\n        }\n        state.pulling = false;\n        return;\n      }",
         'push:baseline')

io.open(os.path.join(ROOT, 'js', 'bundle-v163.js'), 'w', encoding='utf-8', newline='\n').write(js)

dark = r'''


/* ============================================================
   v163：暗黑二次梳理（炭黑不是纯黑，每个区域分区可读）
   ============================================================ */
html[data-theme="dark"] {
    color-scheme: dark;
    --oq-dark-bg: #141416;
    --oq-dark-card: #1C1C20;
    --oq-dark-line: #2C2C33;
    --oq-dark-ink: #ECECEF;
    --oq-dark-ink2: #9C9CA4;
    --primary-bg: #121214 !important;
    --secondary-bg: #1A1A1E !important;
    --page-bg: #101012 !important;
    --page-surface: #17171A !important;
    --page-card: #1E1E22 !important;
    --page-border: #2C2C33 !important;
    --page-text: #EDEDF0 !important;
    --page-text-2: #9C9CA4 !important;
    --text-primary: #EDEDF0 !important;
    --text-secondary: #9C9CA4 !important;
    --border-color: #2C2C33 !important;
    --header-bg: #151517 !important;
    --input-area-bg: #1A1A1E !important;
    --message-received-bg: #242428 !important;
    --message-received-text: #EDEDF0 !important;
    --cream: #1B1B1F !important;
    --white: #232327 !important;
    --text: #EDEDF0 !important;
    --text-light: #9C9CA4 !important;
    --shadow: 0 0 0 1px rgba(255,255,255,0.05), 0 6px 18px rgba(0,0,0,0.45) !important;
}

/* 聊天本体：壁纸压暗 + 顶底栏炭黑，但不改主题色 */
html[data-theme="dark"] body:not(.home-active)::before {
    filter: brightness(.42) saturate(.9);
}
html[data-theme="dark"] .chat-container,
html[data-theme="dark"] .main-chat-area { background-color: transparent !important; }
html[data-theme="dark"] .chat-header,
html[data-theme="dark"] .header { background: #151517 !important; border-bottom-color: #2C2C33 !important; }
html[data-theme="dark"] .input-area { background: #151517 !important; border-top-color: #2C2C33 !important; }
html[data-theme="dark"] .message-input { background: #222226 !important; color: #EDEDF0 !important; border-color: #2C2C33 !important; }
html[data-theme="dark"] .message-input::placeholder { color: #77777F !important; }
html[data-theme="dark"] .message { color: var(--message-received-text) !important; }
html[data-theme="dark"] .message-wrapper.sent .message { color: var(--message-sent-text, #fff) !important; }

/* 引用条：没有头像就不要留灰点 */
html[data-theme="dark"] .reply-indicator,
html[data-theme="dark"] .reply-indicator-body { background: rgba(255,255,255,.06) !important; border-color: #2C2C33 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] .reply-indicator-name { color: #CFCFD6 !important; }
html[data-theme="dark"] .reply-indicator-preview { color: #A8A8B0 !important; }
html body .reply-indicator-avatar:not(:has(> img)) { display: none !important; }

/* 聊天设置菜单（独立区域） */
html[data-theme="dark"] #chat-modal .modal-content,
html[data-theme="dark"] #chat-modal .cs-header,
html[data-theme="dark"] #chat-modal .cs-body,
html[data-theme="dark"] #chat-modal .cs-panel { background: #151517 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] #chat-modal .cs-tabs,
html[data-theme="dark"] #chat-modal .cs-tabbar { background: #191919 !important; border-color: #2C2C33 !important; }
html[data-theme="dark"] #chat-modal .cs-tab { color: #A8A8B0 !important; }
html[data-theme="dark"] #chat-modal .cs-tab.active { color: #EDEDF0 !important; }
html[data-theme="dark"] #chat-modal :is(.cs-group,.cs-card,.setting-pill,.setting-pill-row,.cs-row,.cs-slider-row,.cs-switch-row,.cs-section) {
    background: #1D1D21 !important;
    border-color: #2C2C33 !important;
    color: #EDEDF0 !important;
}
html[data-theme="dark"] #chat-modal :is(.cs-group-label,.cs-slider-label,.setting-pill-label,.cs-title,.cs-desc,.cs-note,.cs-value,.cs-hint) { color: #EDEDF0 !important; }
html[data-theme="dark"] #chat-modal .cs-slider-val { color: #A8A8B0 !important; }

/* 通用弹窗（外观 / 字卡 / 统计 / 主题编辑器 / 会话 / 高级 / 数据） */
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal,#diary-modal,#mood-modal,#accounting-modal,#moyu-modal,#envelope-modal,#envelope-view-modal) .modal-content {
    background: #151517 !important;
    color: #EDEDF0 !important;
}
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal,#diary-modal,#mood-modal,#accounting-modal,#moyu-modal,#envelope-modal,#envelope-view-modal) .modal-content :is(h1,h2,h3,h4,h5,p,label,li,b,em,strong,small,td,th,span) {
    color: #EDEDF0;
}
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal,#diary-modal,#mood-modal,#accounting-modal,#moyu-modal,#envelope-modal,#envelope-view-modal) .modal-content :is(.settings-section,.settings-item,.setting-row,.cz-section,.an-entry-list,.an-row,.appearance-sub-panel,.cr-card,.card,.cs-card,.accounting-card,.stat-card,.list-item,.session-item) {
    background: #1D1D21 !important;
    border-color: #2C2C33 !important;
}
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal) .modal-content input,
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal) .modal-content textarea,
html[data-theme="dark"] :is(#appearance-modal,#custom-replies-modal,#stats-modal,#theme-editor-modal,#session-modal,#data-modal,#advanced-modal,#settings-modal) .modal-content select {
    background: #232327 !important; color: #EDEDF0 !important; border-color: #2C2C33 !important;
}

/* 外观设置入口列表（原来写死白底） */
html[data-theme="dark"] .an-entry-list { background: #1B1B1F !important; border-color: #2C2C33 !important; }
html[data-theme="dark"] .an-row { background: #1D1D21 !important; border-color: #2C2C33 !important; }
html[data-theme="dark"] .an-row-main b { color: #EDEDF0 !important; }
html[data-theme="dark"] .an-row-main em { color: #9C9CA4 !important; }

/* 日历（全屏仿 iOS） */
html[data-theme="dark"] .mini-calendar-overlay { background: #0E0E10 !important; }
html[data-theme="dark"] .cal-app { background: #0E0E10 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] .cal-app-monthhead h1 { color: #F2F2F5 !important; }
html[data-theme="dark"] .cal-app-monthsub,
html[data-theme="dark"] .cal-app-weekdays span,
html[data-theme="dark"] .cal-app-lunar { color: #8E8E96 !important; }
html[data-theme="dark"] .cal-app-weekdays,
html[data-theme="dark"] .cal-app-grid { border-bottom-color: #2A2A30 !important; }
html[data-theme="dark"] .cal-app-day { border-bottom-color: #232328 !important; }
html[data-theme="dark"] .cal-app-num { color: #EDEDF0 !important; }
html[data-theme="dark"] .cal-app-monthnav button { background: #232328 !important; color: #C9C9D0 !important; }
html[data-theme="dark"] .mini-calendar-card { background: #17171A !important; color: #EDEDF0 !important; }

/* 朋友圈 */
html[data-theme="dark"] #moments-container,
html[data-theme="dark"] .moments-container,
html[data-theme="dark"] #moments-container .moments-list,
html[data-theme="dark"] #moments-container .mo-topbar { background: #121214 !important; }
html[data-theme="dark"] #moments-container .mo-title,
html[data-theme="dark"] #moments-container .mo-back { color: #EDEDF0 !important; }
html[data-theme="dark"] #moments-container .moment-card,
html[data-theme="dark"] #moments-container .moment-body,
html[data-theme="dark"] #moments-container .moment-footer { background: #1B1B1F !important; border-color: #2A2A30 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] #moments-container .visitor-panel,
html[data-theme="dark"] #moments-container .visitor-item-inner { background: #1B1B1F !important; border-color: #2A2A30 !important; }
html[data-theme="dark"] #moments-container .visitor-name,
html[data-theme="dark"] #moments-container .visitor-time { color: #C9C9D0 !important; }
html[data-theme="dark"] .visitor-streak-tag { background: #1D1D21 !important; border-color: #2C2C33 !important; color: #C9C9D0 !important; }

/* TA 的手机 */
html[data-theme="dark"] #ta-phone-container,
html[data-theme="dark"] .ta-phone-container { background: #101012 !important; }
html[data-theme="dark"] #ta-phone-container :is(.ta-phone-screen,.ta-phone-chat,.ta-phone-header,.ta-phone-input) { background: #17171A !important; border-color: #2A2A30 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] #ta-phone-container .ta-phone-bubble { background: #242428 !important; color: #EDEDF0 !important; }

/* 萌宠屋：本地粉彩变量压暗，文字提亮 */
html[data-theme="dark"] #pet-container {
    --white: #232327;
    --cream: #1B1B1F;
    --pink: #C98C99;
    --pink-light: #33262A;
    --pink-dark: #D89AA8;
    --lavender: #8C93B8;
    --lavender-light: #262836;
    --lavender-dark: #A0A7CC;
    --mint: #7FBFA9;
    --mint-light: #21302B;
    --mint-dark: #8FD2BB;
    --yellow: #D8C681;
    --yellow-light: #302B1E;
    --peach: #D5AE93;
    --text: #EDEDF0;
    --text-light: #9C9CA4;
    --border: #2C2C33;
    background: #141416 !important;
}
html[data-theme="dark"] #pet-container :is(.pet-panel,.pet-card,.pet-main,.pet-bottom,.pet-section,.pet-status-card,.pet-shop-card) {
    background: #1C1C20 !important; border-color: #2C2C33 !important; color: #EDEDF0 !important;
}

/* 商城 */
html[data-theme="dark"] #shop-container,
html[data-theme="dark"] .shop-container { background: #101012 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] #shop-container :is(.shop-header,.shop-main-tabs,.shop-search-bar,.shop-recommend-panel,.shop-food-panel,.shop-cart-panel,.shop-order-panel,.shop-product-card,.shop-item) {
    background: #17171A !important; border-color: #2A2A30 !important; color: #EDEDF0 !important;
}
html[data-theme="dark"] .shop-modal { background: #151517 !important; color: #EDEDF0 !important; }
html[data-theme="dark"] .shop-modal :is(.shop-modal-name,.shop-modal-desc,.shop-modal-price) { color: #EDEDF0 !important; }

/* 消息统计 */
html[data-theme="dark"] #stats-modal .modal-content,
html[data-theme="dark"] #stats-panel,
html[data-theme="dark"] #timeline-panel,
html[data-theme="dark"] #wordcloud-panel,
html[data-theme="dark"] #favorites-panel { background: #151517 !important; color: #EDEDF0 !important; }

/* 桌面 */
html[data-theme="dark"] #home-container { background: #101012 !important; }
html[data-theme="dark"] .home-nav-bar { background: #17171A !important; border-color: #2A2A30 !important; }
html[data-theme="dark"] .home-nav-label { color: #C9C9D0 !important; }
html[data-theme="dark"] #home-container .app-name { color: #C9C9D0 !important; }

/* 问卷选中灰（含暗黑） */
html body .sv-opt.pick,
html body .sv-opt.selected {
    background: #ECECEE !important; border-color: #D9D9DE !important; color: #1C1C1E !important; font-weight: 700 !important;
}
html[data-theme="dark"] .sv-opt.pick,
html[data-theme="dark"] .sv-opt.selected {
    background: #2E2E33 !important; border-color: #3D3D44 !important; color: #F2F2F5 !important;
}

/* 表情 / 拍一拍面板：白底、灰边、黑字、方形微圆 */
html body .sticker-picker-popover {
    background: #FFFFFF !important;
    border: 1px solid #E3E3E8 !important;
    border-radius: 14px !important;
    box-shadow: 0 12px 34px rgba(0,0,0,.12) !important;
}
html body .combo-tabs-header {
    background: #FFFFFF !important;
    border-bottom: 1px solid #ECECEF !important;
}
html body .combo-tab-btn {
    background: #FFFFFF !important;
    color: #111114 !important;
    border: 1px solid #E3E3E8 !important;
    border-radius: 8px !important;
    box-shadow: none !important;
}
html body .combo-tab-btn.active {
    background: #F3F3F5 !important;
    color: #111114 !important;
    border-color: #D8D8DE !important;
    box-shadow: none !important;
}
html body .combo-tab-btn:hover { background: #F7F7F9 !important; }
html body .combo-content-area { background: #FFFFFF !important; color: #111114 !important; }
html body #user-sticker-picker .sticker-grid-item,
html body #user-sticker-picker .sticker-item {
    background: #FFFFFF !important;
    border: 1px solid #E3E3E8 !important;
    border-radius: 8px !important;
}

/* 底栏自定义图标：和桌面一样按满格显示，不再缩成一点点 */
html body .home-nav-bar .home-nav-icon img.nav-custom-img {
    width: 34px !important;
    height: 34px !important;
    border-radius: 9px !important;
    object-fit: cover !important;
    display: block !important;
    margin: 0 auto !important;
}

/* 头像更换 / 备注更换：从独立整屏页改成悬浮框（与问卷卡同一观感） */
html body .an-page {
    inset: auto !important;
    left: 50% !important;
    top: 50% !important;
    transform: translate(-50%, -50%) !important;
    width: min(560px, 92vw) !important;
    height: auto !important;
    max-height: min(78vh, 720px) !important;
    border-radius: 20px !important;
    overflow: hidden !important;
    background: #FFFFFF !important;
    box-shadow: 0 0 0 100vmax rgba(0,0,0,.38), 0 26px 70px rgba(0,0,0,.32) !important;
}
html body .an-page .an-top {
    border-radius: 20px 20px 0 0 !important;
    border-bottom: 1px solid #ECECEF !important;
    background: #FFFFFF !important;
}
'''

css = css + dark
io.open(os.path.join(ROOT, 'css', 'bundle-v163.css'), 'w', encoding='utf-8', newline='\n').write(css)

print('JS', len(js), 'CSS', len(css))
