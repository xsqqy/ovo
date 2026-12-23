# -*- coding: utf-8 -*-
"""v154：引用条结构契约
1) 从 bundle-v153.css 移除所有旧引用条强规则（含 !important 布局锁）
2) 追加 css/v154.css 契约段
3) bundle-v154.js：quoteHTML 增加 body/head 分层 + 引用位置迁移模块
"""
import io, os, re, sys

ROOT = r'D:\projects\ovo'
CSS_IN = os.path.join(ROOT, 'css', 'bundle-v153.css')
CSS_OUT = os.path.join(ROOT, 'css', 'bundle-v154.css')
V154_CSS = os.path.join(ROOT, 'css', 'v154.css')
JS_IN = os.path.join(ROOT, 'js', 'bundle-v153.js')
JS_OUT = os.path.join(ROOT, 'js', 'bundle-v154.js')


def rd(p):
    return io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')


def wr(p, t):
    io.open(p, 'wb').write(t.replace('\n', '\r\n').encode('utf-8'))


def parse_rules(css):
    out = []
    i, n = 0, len(css)
    stack = []
    prelude_start = 0
    while i < n:
        c = css[i]
        if c == '{':
            stack.append((prelude_start, css[prelude_start:i]))
            prelude_start = i + 1
        elif c == '}':
            if stack:
                ps, pre = stack.pop()
                sel = pre.strip()
                if not sel.startswith('@'):
                    out.append({
                        'start': ps, 'end': i + 1,
                        'pre': pre, 'sel': sel, 'body': css[prelude_start:i],
                        'depth': len(stack)
                    })
                prelude_start = i + 1
        i += 1
    return out


css = rd(CSS_IN)
rules = parse_rules(css)
hits = [r for r in rules if ('reply-indicator' in r['sel'] or 'reply-sep' in r['sel'])]

edits = []  # (start, end, replacement)
removed = 0
kept = 0
for r in hits:
    # 选择器列表里如果还混着别的选择器，只摘掉引用相关项
    parts = [p for p in re.split(',', r['sel'])]
    reply_parts = [p for p in parts if 'reply-indicator' in p or 'reply-sep' in p]
    other_parts = [p for p in parts if not ('reply-indicator' in p or 'reply-sep' in p)]
    if other_parts:
        # 保留非引用选择器
        pre_new = ',\n'.join(p.strip() for p in other_parts) + ' '
        edits.append((r['start'], r['end'], pre_new + '{' + r['body'] + '}'))
        kept += 1
    else:
        edits.append((r['start'], r['end'], ''))
        removed += 1

edits.sort(key=lambda x: x[0], reverse=True)
for s, e, rep in edits:
    css = css[:s] + rep + css[e:]

print('reply rules removed', removed, 'trimmed', kept)

# 追加契约段
extra = rd(V154_CSS)
css_out = css.rstrip('\n') + '\n\n' + extra.rstrip('\n') + '\n'

wr(CSS_OUT, css_out)
print('bundle-v154.css written, bytes', os.path.getsize(CSS_OUT))

# ---------- JS ----------
js = rd(JS_IN)

OLD_TPL = ("quoteHTML = `<div class=\"reply-indicator quote-${__qIsMe ? 'me' : 'peer'}\" "
           "data-reply-id=\"${msg.replyTo.id || ''}\" data-from=\"${__qIsMe ? 'me' : 'peer'}\" "
           "title=\"${escQ(quoteLine)}\" onclick=\"scrollToQuotedMessage(this)\">"
           "<span class=\"reply-indicator-avatar\">${__qAva ? '<img src=\"' + __qAva + '\" alt=\"\">' : ''}</span>"
           "<span class=\"reply-indicator-text\"><span class=\"reply-indicator-name\">${escQ(repliedSender)}：</span>"
           "<span class=\"reply-indicator-preview\">${escQ(replyPreview)}</span></span></div>`;")

NEW_TPL = ("quoteHTML = `<div class=\"reply-indicator quote-${__qIsMe ? 'me' : 'peer'}\" "
           "data-reply-id=\"${msg.replyTo.id || ''}\" data-from=\"${__qIsMe ? 'me' : 'peer'}\" "
           "data-quote=\"${escQ(repliedSender)}\" "
           "title=\"${escQ(quoteLine)}\" onclick=\"scrollToQuotedMessage(this)\">"
           "<span class=\"reply-indicator-avatar\">${__qAva ? '<img src=\"' + __qAva + '\" alt=\"\">' : ''}</span>"
           "<span class=\"reply-indicator-body\">"
           "<span class=\"reply-indicator-head\"><span class=\"reply-indicator-name\">${escQ(repliedSender)}：</span></span>"
           "<span class=\"reply-indicator-text\"><span class=\"reply-indicator-preview\">${escQ(replyPreview)}</span></span>"
           "</span></div>`;")

if js.count(OLD_TPL) != 1:
    print('quote template anchor count', js.count(OLD_TPL)); sys.exit(1)
js = js.replace(OLD_TPL, NEW_TPL)

NEW_MODULE = '''
/* ===== v154：引用位置（气泡内 / 气泡下方）——只搬 DOM，不写美化 ===== */
(function () {
  'use strict';
  if (window.__ovoReplyPlacementV154) return;
  window.__ovoReplyPlacementV154 = true;
  var KEY = 'replyPlacement';
  var SEL_MSG = '#chat-container .message > .reply-indicator';
  var SEL_OUT = '#chat-container .message-content-wrapper > .reply-indicator.reply-below';

  function get() {
    try { return AppStore.getItem(KEY) || 'inside'; } catch (e) { return 'inside'; }
  }
  function set(v) { try { AppStore.setItem(KEY, v); } catch (e) {} }

  function moveBelow() {
    var list = document.querySelectorAll(SEL_MSG);
    for (var i = 0; i < list.length; i++) {
      var ri = list[i];
      var msg = ri.parentNode;
      var cw = msg && msg.parentNode;
      if (!cw || !cw.classList.contains('message-content-wrapper')) continue;
      cw.insertBefore(ri, msg.nextSibling);
      ri.classList.add('reply-below');
    }
  }

  function moveInside() {
    var list = document.querySelectorAll(SEL_OUT);
    for (var i = 0; i < list.length; i++) {
      var ri = list[i];
      var cw = ri.parentNode;
      var msg = cw && cw.querySelector('.message');
      if (!msg) continue;
      msg.appendChild(ri);
      ri.classList.remove('reply-below');
    }
  }

  function paintUI() {
    var mode = get();
    var inside = document.getElementById('reply-pos-inside');
    var below = document.getElementById('reply-pos-below');
    if (inside) inside.classList.toggle('active', mode !== 'below');
    if (below) below.classList.toggle('active', mode === 'below');
  }

  function apply(silent) {
    var mode = get();
    document.body.classList.toggle('reply-outside', mode === 'below');
    if (mode === 'below') moveBelow(); else moveInside();
    if (!silent) paintUI();
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; apply(true); }, 150);
  }

  function observe() {
    try {
      var host = document.getElementById('chat-container');
      if (!host || host.__v154obs) return;
      host.__v154obs = true;
      var mo = new MutationObserver(function () {
        if (get() === 'below') schedule();
      });
      mo.observe(host, { childList: true, subtree: true });
    } catch (e) {}
  }

  function choose(v) {
    set(v);
    apply();
  }

  function bind() {
    var inside = document.getElementById('reply-pos-inside');
    var below = document.getElementById('reply-pos-below');
    if (inside && !inside.__v154) {
      inside.__v154 = true;
      inside.addEventListener('click', function () { choose('inside'); });
    }
    if (below && !below.__v154) {
      below.__v154 = true;
      below.addEventListener('click', function () { choose('below'); });
    }
    paintUI();
  }

  function boot() {
    apply(true);
    observe();
    bind();
    setTimeout(function () { apply(true); }, 700);
    setTimeout(function () { apply(true); }, 1800);
  }

  window.ovoReplyPlacement = choose;
  window.addEventListener('load', boot);
  window.addEventListener('ovo-settings-ready', function () { setTimeout(bind, 120); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
'''

js = js.replace('\r\n', '\n').rstrip('\n') + '\n' + NEW_MODULE
wr(JS_OUT, js)
print('bundle-v154.js written, bytes', os.path.getsize(JS_OUT))
