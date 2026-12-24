# -*- coding: utf-8 -*-
import io, os

ROOT = r'D:\projects\ovo'
js = io.open(os.path.join(ROOT, 'js', 'bundle-v161.js'), 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(os.path.join(ROOT, 'css', 'bundle-v161.css'), 'rb').read().decode('utf-8').replace('\r\n', '\n')


def rep(src, old, new, tag):
    if src.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (tag, src.count(old)))
    return src.replace(old, new)


# ---------------- 7b) 上线就冒消息：云端 inbox 去重 + 游标取最大值 + 时间兜底
js = rep(js,
         "  function pullPayload(message) {\n    if (!message) return;\n    var mid = Number(message.id || 0);\n    if (mid && state.seen[mid]) return;",
         "  function seenIds() {\n    try { return JSON.parse(storeGet('cfPushSeenIds', '[]')) || []; } catch (e) { return []; }\n  }\n  function markSeen(id) {\n    try {\n      var list = seenIds();\n      if (list.indexOf(id) === -1) list.push(id);\n      if (list.length > 400) list = list.slice(list.length - 400);\n      storeSet('cfPushSeenIds', JSON.stringify(list));\n    } catch (e) {}\n  }\n\n  function pullPayload(message) {\n    if (!message) return;\n    var mid = Number(message.id || 0);\n    if (mid && state.seen[mid]) return;\n    /* v162：跨会话/跨刷新记住已经落地的云端消息，避免每次上线又把同一条重新写一遍 */\n    if (mid && seenIds().indexOf(mid) !== -1) { state.seen[mid] = 1; return; }",
         'push:seen')

js = rep(js,
         "    window.__ovoAddMessage({\n      id: Date.now() + (mid || 0),\n      sender: sender,\n      text: text,\n      timestamp: new Date(ts || Date.now()),",
         "    window.__ovoAddMessage({\n      id: Date.now() + (mid || 0),\n      sender: sender,\n      text: text,\n      timestamp: ts ? new Date(ts) : new Date(),",
         'push:ts')

js = rep(js,
         "    if (mid) storeSet(K_LAST, String(mid));\n    if (mid) {\n      try { api('/api/ack', { method: 'POST', body: { id: mid } }).catch(function () {}); } catch (e) {}\n    }",
         "    if (mid) { storeSet(K_LAST, String(mid)); markSeen(mid); }\n    if (mid) {\n      try { api('/api/ack', { method: 'POST', body: { id: mid } }).catch(function () {}); } catch (e) {}\n    }",
         'push:ack')

js = rep(js,
         "      var data = await api('/api/inbox?after=' + encodeURIComponent(last));\n      var list = data.messages || [];\n      list.forEach(function (m) { pullPayload(m); });\n      if (list.length) {\n        var newest = list[list.length - 1].id;\n        if (newest) storeSet(K_LAST, String(newest));\n      }",
         "      var data = await api('/api/inbox?after=' + encodeURIComponent(last));\n      var list = (data.messages || []).slice().sort(function (a, b) {\n        return (Number(a.id) || 0) - (Number(b.id) || 0);\n      });\n      /* v162：接口可能一次吐出历史待收消息，也可能列表是倒序；\n         只收 id 大于游标的，游标按最大值推进，避免回退后每次上线重复补发。 */\n      var maxId = last;\n      list.forEach(function (m) {\n        var id = Number(m.id) || 0;\n        if (id && last && id <= last) return;\n        pullPayload(m);\n        if (id > maxId) maxId = id;\n      });\n      if (maxId > last) storeSet(K_LAST, String(maxId));",
         'push:inbox')

io.open(os.path.join(ROOT, 'js', 'bundle-v162.js'), 'w', encoding='utf-8', newline='\n').write(js)

# ---------------- CSS：暗黑整站 + 头像申请卡
add = r'''

/* ============================================================
   v162：整站暗黑（data-theme=dark 时逐块压暗，聊天共用同一套变量）
   ============================================================ */
html[data-theme="dark"] {
    --oq-dark-bg: #141416;
    --oq-dark-card: #1C1C1F;
    --oq-dark-line: #2C2C31;
    --oq-dark-ink: #ECECEF;
    --oq-dark-ink2: #9A9AA2;
}

html[data-theme="dark"] body { background: #101012; color: var(--oq-dark-ink); }

/* 通用弹窗壳 */
html[data-theme="dark"] .modal { background: rgba(0, 0, 0, .55) !important; }
html[data-theme="dark"] .modal .modal-content,
html[data-theme="dark"] .modal.ovo-page .modal-content {
    background: var(--oq-dark-bg) !important;
    color: var(--oq-dark-ink) !important;
    border-color: var(--oq-dark-line) !important;
}
html[data-theme="dark"] .modal-title,
html[data-theme="dark"] .modal-title span,
html[data-theme="dark"] .settings-section-title,
html[data-theme="dark"] .ovo-title,
html[data-theme="dark"] .ovo-topbar {
    color: var(--oq-dark-ink) !important;
    background: transparent !important;
}
html[data-theme="dark"] .modal .settings-section,
html[data-theme="dark"] .modal .settings-item,
html[data-theme="dark"] .modal .setting-row,
html[data-theme="dark"] .modal .cz-section,
html[data-theme="dark"] .modal .cz-drawer {
    background: var(--oq-dark-card) !important;
    border-color: var(--oq-dark-line) !important;
    color: var(--oq-dark-ink) !important;
}
html[data-theme="dark"] .modal input,
html[data-theme="dark"] .modal select,
html[data-theme="dark"] .modal textarea,
html[data-theme="dark"] .modal .cz-input {
    background: #232327 !important;
    border-color: var(--oq-dark-line) !important;
    color: var(--oq-dark-ink) !important;
    color-scheme: dark;
}
html[data-theme="dark"] .modal input::placeholder,
html[data-theme="dark"] .modal textarea::placeholder { color: #77777F !important; }
html[data-theme="dark"] .modal-btn-secondary,
html[data-theme="dark"] .cz-btn { background: #26262A !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }

/* 通讯记录 */
html[data-theme="dark"] #call-records-modal,
html[data-theme="dark"] #call-records-modal.cr-phone-modal,
html[data-theme="dark"] .cr-phone-page,
html[data-theme="dark"] .cr-phone-head,
html[data-theme="dark"] .cr-list-container { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] .cr-page-title,
html[data-theme="dark"] .cr-call-name,
html[data-theme="dark"] .cr-stats b { color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] .cr-filter-wrap { background: #232327 !important; }
html[data-theme="dark"] .cr-filter-wrap select { color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] .cr-call-item { border-bottom-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] .cr-date-label,
html[data-theme="dark"] .cr-call-duration,
html[data-theme="dark"] .cr-call-time { color: var(--oq-dark-ink2) !important; }

/* 商城 */
html[data-theme="dark"] #shop-container,
html[data-theme="dark"] #shop-container .shop-page,
html[data-theme="dark"] #shop-content,
html[data-theme="dark"] #shop-container .shop-panel,
html[data-theme="dark"] #shop-container .shop-tabs {
    background: var(--oq-dark-bg) !important;
    color: var(--oq-dark-ink) !important;
    border-color: var(--oq-dark-line) !important;
}
html[data-theme="dark"] #shop-container .shop-page-title,
html[data-theme="dark"] #shop-container .shop-product-name,
html[data-theme="dark"] #shop-container .shop-section-title { color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] #shop-container .shop-card,
html[data-theme="dark"] #shop-container .shop-product-card,
html[data-theme="dark"] #shop-container .shop-recommend-card { background: var(--oq-dark-card) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] #shop-container .shop-search-bar { background: #232327 !important; }
html[data-theme="dark"] #shop-container .shop-search-input { background: transparent !important; color: var(--oq-dark-ink) !important; }

/* TA 的手机 */
html[data-theme="dark"] #ta-phone-container { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] #ta-phone-container .ta-phone-header,
html[data-theme="dark"] #ta-phone-container .ta-phone-tabs,
html[data-theme="dark"] #ta-phone-container .ta-phone-content { background: var(--oq-dark-bg) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] #ta-phone-header-title,
html[data-theme="dark"] #ta-phone-container .ta-phone-name { color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] #ta-phone-container .ta-phone-card,
html[data-theme="dark"] #ta-phone-container .ta-list-item { background: var(--oq-dark-card) !important; border-color: var(--oq-dark-line) !important; }

/* 摸鱼小记 / 信封投递 / 同心记账 / 消息统计 / 外观配置 */
html[data-theme="dark"] #moyu-modal .modal-content,
html[data-theme="dark"] #envelope-modal .modal-content,
html[data-theme="dark"] #envelope-view-modal .modal-content,
html[data-theme="dark"] #accounting-modal .modal-content,
html[data-theme="dark"] #stats-modal .modal-content,
html[data-theme="dark"] #appearance-modal .modal-content {
    background: var(--oq-dark-bg) !important;
    color: var(--oq-dark-ink) !important;
}
html[data-theme="dark"] #moyu-modal .modal-content *,
html[data-theme="dark"] #moyu-modal .moyu-tabs,
html[data-theme="dark"] #moyu-time-filter { border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] #moyu-modal .moyu-tab-btn { color: var(--oq-dark-ink2) !important; }
html[data-theme="dark"] #moyu-modal .moyu-tab-btn.active { color: var(--oq-dark-ink) !important; background: #26262A !important; }
html[data-theme="dark"] #envelope-modal input,
html[data-theme="dark"] #envelope-modal textarea { background: #232327 !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] #accounting-modal #accounting-records-list-expense,
html[data-theme="dark"] #accounting-modal #accounting-records-list-income,
html[data-theme="dark"] #accounting-modal #accounting-stats-panel,
html[data-theme="dark"] #accounting-modal #accounting-labels-panel { background: var(--oq-dark-card) !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] #stats-modal #stats-panel,
html[data-theme="dark"] #stats-modal #stats-content { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] #appearance-modal .appearance-entry-list,
html[data-theme="dark"] #appearance-modal #appearance-panel-container { background: var(--oq-dark-card) !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }

/* 萌宠屋 */
html[data-theme="dark"] #pet-container,
html[data-theme="dark"] #pet-container .pet-stage { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] #pet-container .pet-card,
html[data-theme="dark"] #pet-container .pet-shop-item { background: var(--oq-dark-card) !important; border-color: var(--oq-dark-line) !important; }

/* 朋友圈：整页暗色，卡片白底改暗卡 */
html[data-theme="dark"] .moments-container,
html[data-theme="dark"] .moments-container .app-container,
html[data-theme="dark"] .moments-container .moments-list { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; }
html[data-theme="dark"] .moments-container .mo-topbar { background: #17171A !important; border-bottom-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] .moments-container .mo-title,
html[data-theme="dark"] .moments-container .mo-back svg,
html[data-theme="dark"] .moments-container .mo-icon-btn svg { color: var(--oq-dark-ink) !important; stroke: currentColor; }
html[data-theme="dark"] .moments-container .moment-card,
html[data-theme="dark"] .moments-container .moment-card.mo-card { background: var(--oq-dark-card) !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] .moments-container .visitor-panel,
html[data-theme="dark"] .moments-container .visitor-item,
html[data-theme="dark"] .moments-container .visitor-item-inner { background: var(--oq-dark-bg) !important; color: var(--oq-dark-ink) !important; border-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] .moments-container .visitor-header { background: #17171A !important; border-bottom-color: var(--oq-dark-line) !important; }
html[data-theme="dark"] .moments-container .visitor-streak-tag { background: var(--oq-dark-card) !important; border-color: var(--oq-dark-line) !important; color: var(--oq-dark-ink2) !important; }
html[data-theme="dark"] .moments-container .visitor-date-group { background: #17171A !important; color: var(--oq-dark-ink2) !important; }

/* 桌面 / 底栏 */
html[data-theme="dark"] #home-page-bg,
html[data-theme="dark"] #home-container { background-color: #101012 !important; }
html[data-theme="dark"] #home-container .app-name { color: #C9C9CF !important; }
html[data-theme="dark"] .home-nav-bar { background: rgba(22, 22, 24, .72) !important; border-top-color: #2A2A2E !important; }
html[data-theme="dark"] .home-nav-item { color: #7E7E86 !important; }
html[data-theme="dark"] .home-nav-item.active { color: #F2F2F4 !important; }

/* 头像申请卡：白色悬浮卡片观感（与收/退转账弹窗同一语言） */
.avreq-card {
    border-radius: 20px !important;
    background: #FFFFFF !important;
    border: 1px solid #E7E7EC !important;
    box-shadow: 0 18px 44px rgba(0, 0, 0, .12) !important;
    margin: 6px auto !important;
}
html[data-theme="dark"] .avreq-card {
    background: #1C1C1F !important;
    border-color: #2C2C31 !important;
    color: #ECECEF !important;
    box-shadow: 0 18px 44px rgba(0, 0, 0, .5) !important;
}
'''
css = css.rstrip('\n') + add
io.open(os.path.join(ROOT, 'css', 'bundle-v162.css'), 'w', encoding='utf-8', newline='\n').write(css)
print('ok', len(js), len(css))
