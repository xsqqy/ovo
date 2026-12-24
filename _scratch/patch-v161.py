# -*- coding: utf-8 -*-
import io, os, re, shutil

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v160.js')
CSS = os.path.join(ROOT, 'css', 'bundle-v160.css')
OUT_JS = os.path.join(ROOT, 'js', 'bundle-v161.js')
OUT_CSS = os.path.join(ROOT, 'css', 'bundle-v161.css')

js = io.open(JS, 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(CSS, 'rb').read().decode('utf-8').replace('\r\n', '\n')


def rep(src, old, new, tag):
    if src.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (tag, src.count(old)))
    return src.replace(old, new)


# ---------------------------------------------------------------- 1) 等我说完开关重同步
sync_code = r'''

/* ===== v161: 「等我说完再回复」开关状态重同步 =====
   设置对象是 IndexedDB 异步水合后才填进 window.settings 的，
   而开关初始化跑得更早，导致重新进入网站时开关显示「未开启」，
   但真实值仍是开启、发消息时依旧生效。这里在数据就绪/回到前台时补一次同步。 */
(function () {
    'use strict';
    var TOGGLES = {
        '#reply-toggle': 'replyEnabled',
        '#sound-toggle': 'soundEnabled',
        '#read-receipts-toggle': 'readReceiptsEnabled',
        '#read-no-reply-toggle': 'allowReadNoReply',
        '#emoji-mix-toggle': 'emojiMixEnabled',
        '#kaomoji-mix-toggle': 'kaomojiMixEnabled',
        '#enter-key-send-toggle': 'enterKeySendEnabled',
        '#pinyin-card-toggle': 'pinyinCardEnabled',
        '#wait-until-done-toggle': 'waitUntilDoneEnabled'
    };
    function syncToggleUI() {
        try {
            var s = window.settings || {};
            Object.keys(TOGGLES).forEach(function (sel) {
                var el = document.querySelector(sel);
                if (!el) return;
                var val = TOGGLES[sel] === 'emojiMixEnabled' || TOGGLES[sel] === 'kaomojiMixEnabled'
                    ? (s[TOGGLES[sel]] !== false)
                    : !!s[TOGGLES[sel]];
                el.classList.toggle('active', val);
            });
            var on = !!(s.waitUntilDoneEnabled);
            var box = document.getElementById('wait-until-done-settings');
            if (box) box.style.display = on ? 'block' : 'none';
            var sec = Math.max(1, Math.min(60, Number(s.waitUntilDoneSeconds) || 5));
            var slider = document.getElementById('wait-until-done-seconds-slider');
            if (slider) slider.value = sec;
            var valEl = document.getElementById('wait-until-done-seconds-value');
            if (valEl) valEl.textContent = sec + 's';
        } catch (e) {}
    }
    window.__ovoSyncToggleUI = syncToggleUI;
    window.addEventListener('ovo-settings-ready', function () {
        [0, 300, 1500].forEach(function (d) { setTimeout(syncToggleUI, d); });
    });
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') setTimeout(syncToggleUI, 80);
    });
    /* 打开设置弹窗时再补一次（面板可能是后建的） */
    document.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        if (t.closest('#data-settings') || t.closest('#c2-more') || t.closest('.settings-section')) {
            setTimeout(syncToggleUI, 60);
        }
    }, true);
})();
'''
js = js.rstrip('\n') + sync_code

# ---------------------------------------------------------------- 2) 通话记录：名称 & 去重
js = rep(js,
         "  async function collectAllCallRecords() {\n    const sessions = window.sessionList || [];\n    const records = [];",
         "  async function collectAllCallRecords() {\n    const sessions = window.sessionList || [];\n    const records = [];\n    const sessionNameMap = new Map();   /* v161：会话 id -> 梦角聊天昵称，日志补名用 */",
         'call:init')

js = rep(js,
         "        if (!partnerAvatar) {\n          try { partnerAvatar = AppStore.getItem(`${APP_PREFIX}${session.id}_partnerAvatar`) || ''; } catch (e) {}\n        }",
         "        if (!partnerAvatar) {\n          try { partnerAvatar = AppStore.getItem(`${APP_PREFIX}${session.id}_partnerAvatar`) || ''; } catch (e) {}\n        }\n        sessionNameMap.set(String(session.id), partnerName);",
         'call:map')

js = rep(js,
         "        const seen = new Set(records.map(r => String(r.timestamp.getTime()) + '|' + r.text));\n        for (const item of log) {\n          if (!item || !item.ts) continue;\n          const stamp = new Date(item.ts);\n          const text = (item.label || '通话') + (item.detail ? ' · ' + item.detail : '');\n          const key = String(stamp.getTime()) + '|' + text;\n          if (seen.has(key)) continue;\n          seen.add(key);\n          const sid = String(item.sessionId || '');\n          let name = '梦角';\n          const hit = sessions.find(s => String(s.id) === sid);\n          if (hit) name = hit.name || name;",
         "        /* v161：日志和聊天消息里的同一次通话文案不完全相同（「通话 · 46分40秒」vs「通话 46分40秒」），\n           旧的「毫秒|文案」去重会把同一次通话算成两条，还带出「会话 2026/12/22」这种默认会话名。\n           改成：同会话 + 同时长/同文案 + 3 分钟内视为同一次；名字统一取聊天昵称。 */\n        for (const item of log) {\n          if (!item || !item.ts) continue;\n          const stamp = new Date(item.ts);\n          const text = (item.label || '通话') + (item.detail ? ' · ' + item.detail : '');\n          const sid = String(item.sessionId || '');\n          const dup = records.some(r => String(r.sessionId) === sid &&\n              Math.abs(r.timestamp.getTime() - stamp.getTime()) < 180000 &&\n              (String(r.callDetail || '') === String(item.detail || '') || String(r.text || '') === text));\n          if (dup) continue;\n          let name = sessionNameMap.get(sid) || '';\n          if (!name) {\n            const hit = sessions.find(s => String(s.id) === sid);\n            name = (hit && hit.name && !/^会话\\s/.test(hit.name)) ? hit.name : '梦角';\n          }",
         'call:dedupe')

# ---------------------------------------------------------------- 6) 底栏去掉「消息统计」
js = rep(js,
         "        { id: 'dock-stats', name: '消息统计', icon: '<i class=\"fas fa-chart-bar\"></i>', nav: 2 },\n",
         "",
         'dock:remove')

# 底栏自定义图标按桌面尺寸显示（CSS 变量兜底）
js = rep(js,
         "                iconBox.innerHTML = customAppIcons[def.id]\n                    ? '<img src=\"' + customAppIcons[def.id] + '\" alt=\"\">'\n                    : (defaultAppIcons[def.id] || '');",
         "                iconBox.innerHTML = customAppIcons[def.id]\n                    ? '<img class=\"nav-custom-img\" src=\"' + customAppIcons[def.id] + '\" alt=\"\">'\n                    : (defaultAppIcons[def.id] || '');",
         'dock:img')

# ---------------------------------------------------------------- 8) 单图标尺寸/字号/颜色只影响该图标
js = rep(js,
         "    let customAppNames = {};\n    let appIconSize = 60;\n    let appNameSize = 11;\n    let appNameColor = '#7a7a7a';\n    let appIconRadius = 15;",
         "    let customAppNames = {};\n    let appIconSize = 60;\n    let appNameSize = 11;\n    let appNameColor = '#7a7a7a';\n    let appIconRadius = 15;\n    /* v161：单个图标的尺寸 / 名称字号 / 名称颜色覆盖，不再写回全局 */\n    let customAppIconSizes = {};\n    let customAppNameSizes = {};\n    let customAppNameColors = {};\n    try { customAppIconSizes = JSON.parse(homeGetItem('home_app_icon_sizes') || '{}') || {}; } catch (e) { customAppIconSizes = {}; }\n    try { customAppNameSizes = JSON.parse(homeGetItem('home_app_name_sizes') || '{}') || {}; } catch (e) { customAppNameSizes = {}; }\n    try { customAppNameColors = JSON.parse(homeGetItem('home_app_name_colors') || '{}') || {}; } catch (e) { customAppNameColors = {}; }\n\n    function applyAppIconOverride(app) {\n        const icon = document.querySelector('.app-icon[data-app=\"' + app + '\"]');\n        if (!icon) return;\n        const item = icon.closest('.app-item');\n        const label = item ? item.querySelector('.app-name') : null;\n        const size = customAppIconSizes[app];\n        if (size) {\n            icon.style.setProperty('width', size + 'px', 'important');\n            icon.style.setProperty('height', size + 'px', 'important');\n            icon.style.setProperty('flex-basis', size + 'px', 'important');\n        } else {\n            icon.style.removeProperty('width');\n            icon.style.removeProperty('height');\n            icon.style.removeProperty('flex-basis');\n        }\n        if (label) {\n            const ns = customAppNameSizes[app];\n            const nc = customAppNameColors[app];\n            if (ns) label.style.setProperty('font-size', ns + 'px', 'important');\n            else label.style.removeProperty('font-size');\n            if (nc) label.style.setProperty('color', nc, 'important');\n            else label.style.removeProperty('color');\n        }\n    }\n    window.applyAppIconOverride = applyAppIconOverride;\n    function saveAppIconOverrides() {\n        homeSetItem('home_app_icon_sizes', JSON.stringify(customAppIconSizes));\n        homeSetItem('home_app_name_sizes', JSON.stringify(customAppNameSizes));\n        homeSetItem('home_app_name_colors', JSON.stringify(customAppNameColors));\n    }",
         'icon:dicts')

js = rep(js,
         "        } catch (e) { }\n        /* 同步「功能图标 → 整体外观」四个控件 */",
         "        } catch (e) { }\n        /* v161：再补一遍单图标覆盖，保证全局改动不会盖掉它 */\n        Object.keys(customAppIconSizes).forEach(applyAppIconOverride);\n        Object.keys(customAppNameSizes).forEach(function (a) { applyAppIconOverride(a); });\n        Object.keys(customAppNameColors).forEach(function (a) { applyAppIconOverride(a); });\n        /* 同步「功能图标 → 整体外观」四个控件 */",
         'icon:applyall')

js = rep(js,
         "        const sizeRange = document.getElementById('icon-size-range');\n        if (sizeRange) sizeRange.value = appIconSize;\n        const nameRange = document.getElementById('name-size-range');\n        if (nameRange) nameRange.value = appNameSize;",
         "        const sizeRange = document.getElementById('icon-size-range');\n        if (sizeRange) sizeRange.value = customAppIconSizes[app] || appIconSize;\n        const nameRange = document.getElementById('name-size-range');\n        if (nameRange) nameRange.value = customAppNameSizes[app] || appNameSize;",
         'icon:open')

js = rep(js,
         "        const cEl = document.getElementById('name-color-input');\n        const cVal = document.getElementById('name-color-value');\n        if (cEl) cEl.value = appNameColor;\n        if (cVal) cVal.textContent = appNameColor;",
         "        const cEl = document.getElementById('name-color-input');\n        const cVal = document.getElementById('name-color-value');\n        const color = (currentIconTarget && customAppNameColors[currentIconTarget]) || appNameColor;\n        if (cEl) cEl.value = color;\n        if (cVal) cVal.textContent = color;",
         'icon:colorui')

js = rep(js,
         "    window.changeIconSize = function (value) {\n        const num = Number(value);\n        if (!num) return;\n        appIconSize = Math.min(84, Math.max(36, num));\n        applyIconMetrics();\n        homeSetItem('home_icon_size', String(appIconSize));\n        window.updateIconEditorValues();\n    };",
         "    window.changeIconSize = function (value) {\n        const num = Number(value);\n        if (!num) return;\n        const size = Math.min(96, Math.max(24, num));\n        if (currentIconTarget) {\n            customAppIconSizes[currentIconTarget] = size;\n            saveAppIconOverrides();\n            applyAppIconOverride(currentIconTarget);\n        } else {\n            appIconSize = Math.min(84, Math.max(36, size));\n            applyIconMetrics();\n            homeSetItem('home_icon_size', String(appIconSize));\n        }\n        window.updateIconEditorValues();\n    };",
         'icon:size')

js = rep(js,
         "    window.changeNameSize = function (value) {\n        const num = Number(value);\n        if (!num) return;\n        appNameSize = Math.min(16, Math.max(9, num));\n        applyIconMetrics();\n        homeSetItem('home_name_size', String(appNameSize));\n        window.updateIconEditorValues();\n    };",
         "    window.changeNameSize = function (value) {\n        const num = Number(value);\n        if (!num) return;\n        const size = Math.min(20, Math.max(7, num));\n        if (currentIconTarget) {\n            customAppNameSizes[currentIconTarget] = size;\n            saveAppIconOverrides();\n            applyAppIconOverride(currentIconTarget);\n        } else {\n            appNameSize = Math.min(16, Math.max(9, size));\n            applyIconMetrics();\n            homeSetItem('home_name_size', String(appNameSize));\n        }\n        window.updateIconEditorValues();\n    };",
         'icon:namesize')

js = rep(js,
         "    window.changeNameColor = function (value) {\n        const v = String(value || '').trim();\n        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return;\n        appNameColor = v;\n        applyIconMetrics();\n        homeSetItem('home_name_color', v);\n        window.updateIconEditorValues();\n    };",
         "    window.changeNameColor = function (value) {\n        const v = String(value || '').trim();\n        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return;\n        if (currentIconTarget) {\n            customAppNameColors[currentIconTarget] = v;\n            saveAppIconOverrides();\n            applyAppIconOverride(currentIconTarget);\n        } else {\n            appNameColor = v;\n            applyIconMetrics();\n            homeSetItem('home_name_color', v);\n        }\n        window.updateIconEditorValues();\n    };",
         'icon:namecolor')

js = rep(js,
         "    window.resetIconFromEditor = function () {\n        if (currentIconTarget) window.resetAppIcon(currentIconTarget);\n    };",
         "    window.resetIconFromEditor = function () {\n        if (!currentIconTarget) return;\n        delete customAppIconSizes[currentIconTarget];\n        delete customAppNameSizes[currentIconTarget];\n        delete customAppNameColors[currentIconTarget];\n        saveAppIconOverrides();\n        applyAppIconOverride(currentIconTarget);\n        window.resetAppIcon(currentIconTarget);\n    };",
         'icon:reset')

io.open(OUT_JS, 'w', encoding='utf-8', newline='\n').write(js)

# ---------------------------------------------------------------- CSS
add = r'''

/* ============================================================
   v161 修正段
   ============================================================ */

/* 1) 问卷：被选中的选项改灰色（原来紫色） */
.svg-opt-placeholder { color: inherit; }
html body .sv-opt.pick {
    background: #ECECEE !important;
    border-color: #D9D9DE !important;
    color: #1C1C1E !important;
    font-weight: 700 !important;
}
html[data-theme="dark"] .sv-opt.pick {
    background: #2E2E33 !important;
    border-color: #3C3C42 !important;
    color: #F2F2F5 !important;
}

/* 2) 引用条：没有头像时不画出灰色占位圈（左侧无头像的美化形态照样成立） */
.reply-indicator-avatar:not(:has(> img)) { display: none; }
.reply-indicator-avatar > img:not([src]),
.reply-indicator-avatar > img[src=""] { display: none; }
.reply-indicator-avatar:has(> img[src=""]) { display: none; }

/* 3) 底栏：自定义图标沿用桌面尺寸，不再缩成 22px 小图 */
html body .home-nav-icon .nav-custom-img {
    width: 36px !important;
    height: 36px !important;
    object-fit: cover;
    border-radius: 11px !important;
    display: block;
    margin: 0 auto;
}
html body .home-nav-icon img:not(.nav-badge) {
    max-width: none;
}

/* 4) 访客：连续来访标签改白底灰边，并贴右侧上下居中 */
.moments-container .visitor-item-inner { position: relative; }
.moments-container .visitor-streak-tag {
    position: absolute !important;
    right: 16px;
    top: 50%;
    transform: translateY(-50%);
    margin: 0 !important;
    padding: 3px 9px !important;
    background: #fff !important;
    background-image: none !important;
    border: 1px solid #E3E3E8 !important;
    border-radius: 8px !important;
    color: #8A8A92 !important;
    font-size: 11px !important;
    font-weight: 500 !important;
    line-height: 1.35;
}
.moments-container .visitor-info { padding-right: 96px; }

/* 5) 聊天表情面板：白底 / 灰边 / 黑字 / 方形微圆角 */
html body .sticker-picker-popover {
    background: #FFFFFF !important;
    border: 1px solid #E3E3E8 !important;
    border-radius: 12px !important;
    box-shadow: 0 10px 34px rgba(0, 0, 0, .10) !important;
    color: #111 !important;
}
html body .sticker-picker-popover .sticker-grid-item,
html body .sticker-picker-popover .sticker-item {
    border: 1px solid #E3E3E8 !important;
    border-radius: 8px !important;
    background: #FFFFFF !important;
}
html body .sticker-picker-popover .sticker-tabs,
html body .sticker-picker-popover .sticker-header,
html body .sticker-picker-popover .sticker-search-row {
    background: #FFFFFF !important;
    border-color: #ECECEF !important;
    color: #111 !important;
}
html body .sticker-picker-popover .sticker-tab,
html body .sticker-picker-popover .sticker-tabs button,
html body .sticker-picker-popover .sticker-empty {
    background: transparent !important;
    color: #111 !important;
    border-radius: 6px !important;
}
html body .sticker-picker-popover .sticker-tab.active,
html body .sticker-picker-popover .sticker-tabs button.active {
    background: #F2F2F4 !important;
    color: #111 !important;
    border: 1px solid #E3E3E8 !important;
}

/* 6) 通讯记录：整页撑满、列表独立滚动，底部不再留大面积空白 */
html body #call-records-modal.cr-phone-modal { height: 100% !important; min-height: 100% !important; }
html body #call-records-modal .cr-phone-page {
    height: 100% !important;
    min-height: 100% !important;
    display: flex !important;
    flex-direction: column !important;
}
html body #call-records-modal .cr-list-container {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
    padding-bottom: calc(max(var(--sab, env(safe-area-inset-bottom, 0px)), 10px) + 18px) !important;
}
html body .cr-empty { padding: 36px 20px !important; }
'''
css = css.rstrip('\n') + add
io.open(OUT_CSS, 'w', encoding='utf-8', newline='\n').write(css)
print('JS', len(js), 'CSS', len(css))
