# -*- coding: utf-8 -*-
"""v153：红包备注颜色可调 / 聊天背景纯色 / 引用框头像结构，并生成 v153 产物。"""
import io, os, re, sys

ROOT = r'D:\projects\ovo'
JS_IN = os.path.join(ROOT, 'js', 'bundle-v152.js')
JS_OUT = os.path.join(ROOT, 'js', 'bundle-v153.js')
CSS_IN = os.path.join(ROOT, 'css', 'bundle-v152.css')
CSS_OUT = os.path.join(ROOT, 'css', 'bundle-v153.css')
CSS_V153 = os.path.join(ROOT, 'css', 'v153.css')
HTML = os.path.join(ROOT, 'index.html')

def read(p):
    return io.open(p, 'rb').read().decode('utf-8')

def write(p, t):
    io.open(p, 'wb').write(t.encode('utf-8'))

js = read(JS_IN).replace('\r\n', '\n')
fails = []

def sub(old, new, expect=1, tag=''):
    global js
    n = js.count(old)
    if n != expect:
        fails.append('%s: found %d, expect %d' % (tag or old[:40], n, expect))
        return
    js = js.replace(old, new)

# ---------- 1. 红包备注颜色：默认值 ----------
sub("        icon: '#ffffff', text: '#ffffff', image: '',",
    "        icon: '#ffffff', text: '#ffffff', note: '#333333', image: '',",
    expect=2, tag='rpDefaults note')

# ---------- 2. 预览：备注颜色 ----------
sub("        var radius = Math.max(0, Math.min(28, Number(o.radius) === 0 ? 0 : (Number(o.radius) || rpDefaults.radius)));\n        box.innerHTML",
    "        var radius = Math.max(0, Math.min(28, Number(o.radius) === 0 ? 0 : (Number(o.radius) || rpDefaults.radius)));\n        var noteColor = o.note || rpDefaults.note;\n        box.innerHTML",
    tag='preview noteColor decl')

sub("'color:' + (o.text || '#fff') + ';\">恭喜发财</div>' +",
    "'--rp-note-color:' + noteColor + ';color:' + noteColor + ';\">恭喜发财</div>' +",
    tag='preview note style')

# ---------- 3. 实际卡片：备注颜色 ----------
sub("        var mainText = rpTheme.text || '#ffffff';",
    "        var mainText = rpTheme.text || '#ffffff';\n        var rpNote = rpTheme.note || '#333333';",
    tag='card rpNote decl')

sub("'<div class=\"v107-rp-bottom\" style=\"' + footerImageStyle + '\">' + safeMessage + '</div>' +",
    "'<div class=\"v107-rp-bottom\" style=\"' + footerImageStyle + '--rp-note-color:' + rpNote + ';\">' + safeMessage + '</div>' +",
    tag='card note style')

# ---------- 4. 面板输入同步 / 绑定：加一条 note ----------
sub("            ['rp-icon', 'rp-icon-hex', 'icon'],\n            ['rp-text', 'rp-text-hex', 'text']",
    "            ['rp-icon', 'rp-icon-hex', 'icon'],\n            ['rp-text', 'rp-text-hex', 'text'],\n            ['rp-note', 'rp-note-hex', 'note']",
    expect=2, tag='pairs note')

# ---------- 5. 引用条：加头像结构 ----------
quote_old = """        quoteHTML = `<div class="reply-indicator" data-reply-id="${msg.replyTo.id || ''}" title="${escQ(quoteLine)}" onclick="scrollToQuotedMessage(this)"><span class="reply-indicator-text"><span class="reply-indicator-name">${escQ(repliedSender)}：</span><span class="reply-indicator-preview">${escQ(replyPreview)}</span></span></div>`;"""
quote_new = """        /* v153：引用条补上「引用人头像」结构（.reply-indicator-avatar），供用户自定义美化命中 */
        const __qIsMe = msg.replyTo.sender === 'user';
        const __qAva = (function () {
            try {
                if (msg.replyTo.id) {
                    const w = document.querySelector('.message-wrapper[data-id="' + msg.replyTo.id + '"] .message-avatar img');
                    if (w && w.src) return w.src;
                }
                if (__qIsMe) {
                    const p = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                        ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_myAvatar') : '';
                    return p || settings.myAvatar || settings.userAvatar || '';
                }
                const gm = (typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(msg.replyTo.id) : null;
                if (gm && gm.avatar) return gm.avatar;
                const p2 = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                    ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_partnerAvatar') : '';
                return p2 || settings.partnerAvatar || '';
            } catch (e) { return ''; }
        })();
        quoteHTML = `<div class="reply-indicator quote-${__qIsMe ? 'me' : 'peer'}" data-reply-id="${msg.replyTo.id || ''}" data-from="${__qIsMe ? 'me' : 'peer'}" title="${escQ(quoteLine)}" onclick="scrollToQuotedMessage(this)"><span class="reply-indicator-avatar">${__qAva ? '<img src="' + __qAva + '" alt="">' : ''}</span><span class="reply-indicator-text"><span class="reply-indicator-name">${escQ(repliedSender)}：</span><span class="reply-indicator-preview">${escQ(replyPreview)}</span></span></div>`;"""
sub(quote_old, quote_new, tag='quote avatar')

# ---------- 6. 追加聊天背景颜色模块 ----------
MOD = r'''
/* ===== v153：聊天背景纯色（内置常用色 + 系统色盘 + 色值输入） ===== */
(function () {
  'use strict';
  if (window.__ovoChatBgColorV153) return;
  window.__ovoChatBgColorV153 = true;
  var KEY = 'chatBgColor';
  var COLOR_KEY = 'chatBgColor';

  function getItem(k) { try { return AppStore.getItem(k); } catch (e) { return null; } }
  function setItem(k, v) { try { AppStore.setItem(k, v); } catch (e) {} }

  function norm(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (v.charAt(0) !== '#') {
      if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v; else return '';
    }
    if (/^#[0-9a-fA-F]{3}$/.test(v)) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return '';
    return v.toUpperCase();
  }

  function applyVar(hex) {
    var root = document.documentElement;
    root.style.setProperty('--chat-bg-color', hex);
    root.setAttribute('data-chat-bg', '1');
    document.body.classList.add('with-background');
    var cc = document.getElementById('chat-container');
    if (cc) cc.style.removeProperty('background');
    var ma = document.querySelector('.main-chat-area');
    if (ma) { ma.style.removeProperty('background'); ma.style.removeProperty('background-color'); }
  }

  function paintUI(hex) {
    var dot = document.getElementById('cbg-dot');
    var hexIn = document.getElementById('cbg-hex');
    var nat = document.getElementById('cbg-native');
    if (dot) dot.style.background = hex || 'transparent';
    if (hexIn) hexIn.value = hex || '';
    if (nat && hex) nat.value = hex;
    var sw = document.querySelectorAll('.cbg-swatch');
    for (var i = 0; i < sw.length; i++) {
      var v = String(sw[i].getAttribute('data-val') || '').toUpperCase();
      sw[i].classList.toggle('active', !!hex && v === hex);
    }
  }

  /* 用户主动选色：清掉壁纸，纯色生效 */
  function apply(hex) {
    hex = norm(hex);
    if (!hex) { clear(); return; }
    applyVar(hex);
    document.documentElement.style.removeProperty('--chat-bg-image');
    setItem(KEY, hex);
    try { localStorage.removeItem('chatBackground'); } catch (e) {}
    try { if (typeof localforage !== 'undefined') localforage.removeItem('chatBackground'); } catch (e) {}
    try { if (typeof window.syncChatBgToHome === 'function') window.syncChatBgToHome(hex); } catch (e) {}
    try { if (typeof window.renderBackgroundGallery === 'function') window.renderBackgroundGallery(); } catch (e) {}
    paintUI(hex);
  }

  function clear() {
    document.documentElement.style.removeProperty('--chat-bg-color');
    setItem(KEY, '');
    var img = (document.documentElement.style.getPropertyValue('--chat-bg-image') || '').trim();
    if (!img) {
      document.documentElement.removeAttribute('data-chat-bg');
      document.body.classList.remove('with-background');
    }
    paintUI('');
  }

  function restore() {
    var saved = norm(getItem(KEY));
    if (saved) applyVar(saved);
    paintUI(saved);
  }

  function bind() {
    var nat = document.getElementById('cbg-native');
    var hexIn = document.getElementById('cbg-hex');
    var clearBtn = document.getElementById('cbg-clear');
    if (nat && !nat.__v153) {
      nat.__v153 = true;
      nat.addEventListener('input', function () { apply(nat.value); });
    }
    if (hexIn && !hexIn.__v153) {
      hexIn.__v153 = true;
      var commit = function () { var v = norm(hexIn.value); if (v) apply(v); else paintUI(''); };
      hexIn.addEventListener('change', commit);
      hexIn.addEventListener('blur', commit);
    }
    if (clearBtn && !clearBtn.__v153) {
      clearBtn.__v153 = true;
      clearBtn.addEventListener('click', function () { clear(); });
    }
    var sw = document.querySelectorAll('.cbg-swatch');
    for (var i = 0; i < sw.length; i++) {
      (function (b) {
        if (b.__v153) return;
        b.__v153 = true;
        b.addEventListener('click', function () { apply(b.getAttribute('data-val')); });
      })(sw[i]);
    }
    var reset = document.getElementById('reset-default-bg');
    if (reset && !reset.__v153b) {
      reset.__v153b = true;
      reset.addEventListener('click', function () { setTimeout(function () { clear(); }, 60); });
    }
    restore();
  }

  window.applyChatBgColor = apply;
  window.clearChatBgColor = clear;

  function boot() {
    bind();
    setTimeout(bind, 600);
    setTimeout(bind, 1800);
  }
  window.addEventListener('load', boot);
  window.addEventListener('ovo-settings-ready', function () { setTimeout(bind, 120); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
'''

if 'chatBgColorV153' not in js:
    if not js.endswith('\n'):
        js += '\r\n'
    js += MOD.lstrip('\n')

if fails:
    print('PATCH FAILURES:')
    for f in fails:
        print('  -', f)
    sys.exit(1)

write(JS_OUT, js.replace('\n', '\r\n'))
print('js written:', len(js))

CSS = r'''/* ============================================================
   v153 · 红包备注颜色 / 聊天背景纯色 / 引用条头像结构
   ============================================================ */

/* ---------- 1. 红包备注颜色（预览与真实卡片同一来源） ---------- */
html body #rp-theme-preview .v107-rp-bottom,
html body .v107-rp-card .v107-rp-bottom,
html body .rp-msg-card .v107-rp-bottom {
    color: var(--rp-note-color, #333333) !important;
}
html body .rp-transfer-note {
    color: var(--rp-note-color, #1C1C1E) !important;
}

/* ---------- 2. 聊天背景纯色 ---------- */
html body::before {
    background-color: var(--chat-bg-color, var(--primary-bg)) !important;
}
html[data-chat-night="1"] body::before {
    background-color: var(--chat-bg-color, var(--primary-bg)) !important;
}

/* ---------- 3. 引用条头像结构（只给结构，样式留给用户美化覆盖） ---------- */
html body #chat-container .message-wrapper .message .reply-indicator {
    display: flex !important;
    align-items: center !important;
    gap: 5px !important;
}
html body #chat-container .message-wrapper .message .reply-indicator .reply-indicator-avatar {
    flex: 0 0 auto !important;
    width: 16px !important;
    height: 16px !important;
    border-radius: 50% !important;
    overflow: hidden !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: rgba(0, 0, 0, 0.05);
}
html body #chat-container .message-wrapper .message .reply-indicator .reply-indicator-avatar img {
    width: 100% !important;
    height: 100% !important;
    object-fit: cover !important;
    display: block !important;
}
html body #chat-container .message-wrapper .message .reply-indicator .reply-indicator-text {
    flex: 1 1 auto !important;
    min-width: 0 !important;
}

/* ---------- 4. 背景颜色控件 ---------- */
.cbg-hint {
    font-size: 11px;
    color: var(--text-secondary);
    opacity: .75;
    line-height: 1.5;
    margin-bottom: 8px;
}
.cbg-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}
.cbg-pick {
    position: relative;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid rgba(0, 0, 0, .12);
    overflow: hidden;
    display: inline-flex;
    cursor: pointer;
}
.cbg-pick input[type="color"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    border: 0;
    cursor: pointer;
    padding: 0;
}
.cbg-dot {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    pointer-events: none;
}
.cbg-swatch {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid rgba(0, 0, 0, .12);
    padding: 0;
    cursor: pointer;
    transition: transform .15s ease;
}
.cbg-swatch.active {
    box-shadow: 0 0 0 2px var(--accent-color, #333333);
}
.cbg-swatch:active { transform: scale(.94); }
.cbg-hex {
    width: 92px;
    height: 26px;
    border: 1px solid var(--border-color, #E7E3EC);
    border-radius: 8px;
    background: #fff;
    color: var(--text-primary, #1C1C1E);
    font-size: 11px;
    letter-spacing: .04em;
    padding: 0 8px;
    outline: none;
}
.cbg-actions { margin-top: 10px; display: flex; gap: 8px; }
'''

if os.path.exists(CSS_V153):
    os.remove(CSS_V153)
write(CSS_V153, CSS.replace('\r\n', '\n'))

base = read(CSS_IN)
if not base.endswith('\n'):
    base += '\r\n'
write(CSS_OUT, base + '\r\n' + CSS)
print('css written:', os.path.getsize(CSS_OUT))

# ---------- 7. index.html：控件 ----------
html = read(HTML).replace('\r\n', '\n')
hfail = []

def hsub(old, new, tag):
    global html
    if html.count(old) != 1:
        hfail.append('%s: %d' % (tag, html.count(old)))
        return
    html = html.replace(old, new)

rp_row = """            <div class="v107-color-row" data-key="text"><span>红包字体颜色</span><input type="color" id="rp-text" value="#ffffff"><input type="text" class="v107-hex" id="rp-text-hex" maxlength="7" value="#ffffff"></div>"""
rp_row_new = rp_row + """
            <div class="v107-color-row" data-key="note"><span>红包备注颜色</span><input type="color" id="rp-note" value="#333333"><input type="text" class="v107-hex" id="rp-note-hex" maxlength="7" value="#333333"></div>"""
hsub(rp_row, rp_row_new, 'rp note row')

anchor = """            <div style="text-align: center; margin-top: 10px;">
                <button class="modal-btn modal-btn-secondary" id="reset-default-bg" style="font-size: 12px; padding: 6px 12px;">
                    <i class="fas fa-undo"></i> 恢复默认背景
                </button>
            </div>
        </div>"""
swatches = ''.join([
    '<button type="button" class="cbg-swatch" data-val="%s" style="background:%s"></button>' % (c, c)
    for c in ['#F7F4FB', '#FFFFFF', '#F5F5F7', '#E9E9EC', '#EDE5F2', '#E6EDF3', '#EFEDE6', '#1C1C1E']
])
color_block = anchor + """

        <div class="settings-section">
            <div class="settings-section-title">
                <i class="fas fa-palette"></i>背景颜色
            </div>
            <div class="cbg-hint">点常用色或系统色盘即可把聊天背景换成纯色（会替换当前背景图）；输入框支持 #RRGGBB 或直接写 RRGGBB。之后点图库里任意图片可切回图片背景。</div>
            <div class="cbg-strip">
                <label class="cbg-pick" title="系统色盘">
                    <input type="color" id="cbg-native" value="#F7F4FB">
                    <span class="cbg-dot" id="cbg-dot" style="background:#F7F4FB"></span>
                </label>""" + swatches + """
                <input type="text" class="cbg-hex" id="cbg-hex" value="" maxlength="7" spellcheck="false" autocomplete="off" placeholder="#F7F4FB">
            </div>
            <div class="cbg-actions">
                <button class="modal-btn modal-btn-secondary" id="cbg-clear" style="font-size:12px;padding:6px 12px;">清除颜色</button>
            </div>
        </div>"""
hsub(anchor, color_block, 'bg color block')

if hfail:
    print('HTML FAILURES:', hfail)
    sys.exit(1)
write(HTML, html.replace('\n', '\r\n'))
print('index.html updated')
