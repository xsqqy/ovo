# -*- coding: utf-8 -*-
"""v152 打包：以 v151 产物为基线，打补丁生成 v152 产物。
补丁清单：
  P1 回复条数硬上限（表情/颜文字/表情包/语音也计入条数，不再超出「最多」）
  P2 时空来信区间先换算再排序，避免单位倒挂导致疯狂触发
  P3 后台保活等 IndexedDB 就绪后再读开关，避免「开关关了但功能还在跑」
  P4 设置值加载完成后统一回填所有开关 UI（不再只按默认值画一次）
"""
import io, re

ROOT = r'D:\projects\ovo'
js_in = ROOT + r'\js\bundle-v151.js'
js_out = ROOT + r'\js\bundle-v152.js'
css_in = ROOT + r'\css\bundle-v151.css'
css_out = ROOT + r'\css\bundle-v152.css'

text = io.open(js_in, 'rb').read().decode('utf-8')
CRLF = '\r\n' in text
NL = '\r\n' if CRLF else '\n'


def once(old, new, label):
    global text
    n = text.count(old)
    if n != 1:
        raise SystemExit('FAIL[%s] count=%d' % (label, n))
    text = text.replace(old, new, 1)
    print('ok ', label)


# ---------------- P1：回复条数硬上限 ----------------
once(
    '            showTypingIndicator();' + NL +
    '            let delay = 0;',
    '            showTypingIndicator();' + NL +
    '            /* v152：本条回复的「总气泡预算」= 设置里的条数；' + NL +
    '               表情 / 颜文字 / 表情包 / 语音都从这里扣，保证一轮不会超过「最多」 */' + NL +
    '            let __msgBudget = replyCount;' + NL +
    '            let __roundEnded = false;' + NL +
    '            function __spend() { if (__msgBudget <= 0) return false; __msgBudget -= 1; return true; }' + NL +
    '            function __endOnce(d) { if (__roundEnded) return; __roundEnded = true; window._endPartnerReplyRound(__replyEpoch, d); }' + NL +
    '            let delay = 0;',
    'P1-a budget vars'
)

once(
    '                    if (window._partnerReplyEpoch !== __replyEpoch) return;' + NL +
    '                    try {' + NL +
    '                    const replyPool = replyPoolOnce;',
    '                    if (window._partnerReplyEpoch !== __replyEpoch) return;' + NL +
    '                    if (__msgBudget <= 0) { __endOnce(1800); return; }' + NL +
    '                    if (!__spend()) { __endOnce(1800); return; }' + NL +
    '                    try {' + NL +
    '                    const replyPool = replyPoolOnce;',
    'P1-b budget guard'
)

once(
    '                    if (!replyText && i === replyCount - 1) {' + NL +
    '                        window._endPartnerReplyRound(__replyEpoch, 0);',
    '                    if (!replyText && i === replyCount - 1) {' + NL +
    '                        __endOnce(0);',
    'P1-c empty reply end'
)

once('                    if (shouldSendSticker) {', '                    if (shouldSendSticker && __spend()) {', 'P1-d sticker')
once('                    if (separateEmoji) {', '                    if (separateEmoji && __spend()) {', 'P1-e emoji')
once('                    if (separateKaomoji) {', '                    if (separateKaomoji && __spend()) {', 'P1-f kaomoji')
once('                    if (shouldSendVoice) {', '                    if (shouldSendVoice && __spend()) {', 'P1-g voice')

once(
    '                    if (i === replyCount - 1) {' + NL +
    '                        /* v138：这一轮最后一条已发出；给表情/语音等尾随消息留一点时间，然后立即收尾 */' + NL +
    '                        window._endPartnerReplyRound(__replyEpoch, 1500);',
    '                    if (i === replyCount - 1) {' + NL +
    '                        /* v138：这一轮最后一条已发出；给表情/语音等尾随消息留一点时间，然后立即收尾 */' + NL +
    '                        __endOnce(1500);',
    'P1-h round end'
)

# ---------------- P2：时空来信区间归一 ----------------
once(
    '    const minMs = minVal * minUnit;' + NL +
    '    const maxMs = maxVal * maxUnit;' + NL +
    '    const randomMs = Math.random() * (maxMs - minMs) + minMs;',
    '    /* v152：两端各自带单位，先各自换算成毫秒再排序，' + NL +
    '       避免「最少 1 天 / 最多 3 小时」这种倒挂后一直立即触发、连续写信 */' + NL +
    '    const __msA = minVal * minUnit;' + NL +
    '    const __msB = maxVal * maxUnit;' + NL +
    '    const minMs = Math.min(__msA, __msB);' + NL +
    '    const maxMs = Math.max(__msA, __msB);' + NL +
    '    const randomMs = Math.max(60 * 1000, Math.random() * (maxMs - minMs) + minMs);',
    'P2 envelope range'
)

# ---------------- P3：保活等存储就绪 ----------------
once(
    '  if (document.readyState === \'loading\') {' + NL +
    '    document.addEventListener(\'DOMContentLoaded\', boot);' + NL +
    '  } else {' + NL +
    '    boot();' + NL +
    '  }' + NL +
    '})();' + NL +
    '' + NL +
    '/* ===== js/features/notify.js ===== */',
    '  /* v152：等 IndexedDB 里的开关值加载完再决定开不开，' + NL +
    '     否则首次进入时读到空值会按默认 true 把保活打开，看起来像「开关关了功能还在跑」 */' + NL +
    '  function bootWhenReady() {' + NL +
    '    var r = (window.AppStore && window.AppStore.ready) || null;' + NL +
    '    if (r && typeof r.then === \'function\') { r.then(boot, boot); } else { boot(); }' + NL +
    '  }' + NL +
    '  if (document.readyState === \'loading\') {' + NL +
    '    document.addEventListener(\'DOMContentLoaded\', bootWhenReady);' + NL +
    '  } else {' + NL +
    '    bootWhenReady();' + NL +
    '  }' + NL +
    '})();' + NL +
    '' + NL +
    '/* ===== js/features/notify.js ===== */',
    'P3 keepalive boot'
)

# ---------------- P4：设置就绪后统一回填开关 UI ----------------
once(
    '        envelopeAutoSendHint.textContent = \'开启后，\' + pName + \'会随机主动写信\';' + NL +
    '    }' + NL +
    '};' + NL +
    '' + NL +
    'updateEnvelopeSettingsUI();',
    '        envelopeAutoSendHint.textContent = \'开启后，\' + pName + \'会随机主动写信\';' + NL +
    '    }' + NL +
    '};' + NL +
    'try { window.updateEnvelopeSettingsUI = updateEnvelopeSettingsUI; } catch (e) {}' + NL +
    '' + NL +
    'updateEnvelopeSettingsUI();',
    'P4-a expose envelope sync'
)

text = text.rstrip('\r\n') + NL + NL + NL.join([
    '/* ===== v152：设置回填（开关状态与存储值保持一致） ===== */',
    '(function () {',
    '  \'use strict\';',
    '  function resync() {',
    '    try { if (typeof window.syncChatSettingsUI === \'function\') window.syncChatSettingsUI(); } catch (e) {}',
    '    try { if (window.KeepAlive && typeof window.KeepAlive.init === \'function\') window.KeepAlive.init(); } catch (e) {}',
    '    try { if (typeof window.updateEnvelopeSettingsUI === \'function\') window.updateEnvelopeSettingsUI(); } catch (e) {}',
    '  }',
    '  window.__ovoResyncSettings = resync;',
    '  window.addEventListener(\'ovo-settings-ready\', function () { setTimeout(resync, 0); });',
    '  window.addEventListener(\'load\', function () { setTimeout(resync, 300); });',
    '  setTimeout(resync, 1800);',
    '})();',
]) + NL

io.open(js_out, 'wb').write(text.encode('utf-8'))
print('js written', len(text), 'crlf', CRLF)

css = io.open(css_in, 'rb').read()
io.open(css_out, 'wb').write(css)
print('css copied', len(css))
