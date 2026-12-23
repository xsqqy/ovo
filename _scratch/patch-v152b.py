# -*- coding: utf-8 -*-
"""v152b：追加「开关快照回填」与「表情包面板底部化」两个模块，并重建 CSS。"""
import io, os, sys

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v152.js')
CSS_BASE = os.path.join(ROOT, 'css', 'bundle-v151.css')
CSS_OUT = os.path.join(ROOT, 'css', 'bundle-v152.css')
CSS_V152 = os.path.join(ROOT, 'css', 'v152.css')

MOD_TOGGLE = r'''
/* ===== v152：开关显示状态回填（修「重进网站后开关显示关闭、但功能仍在生效」） ===== */
(function () {
  'use strict';
  if (window.__ovoToggleSnapshotV152) return;
  window.__ovoToggleSnapshotV152 = true;
  var PREFIX = '__ovo_tgl_';
  /* 自动态/由体类推导的开关不做快照覆盖 */
  var SKIP = { 'theme-toggle': 1, 'immersive-toggle': 1, 'keepalive-audio-switch': 1, 'keepalive-audio-toggle': 1, 'global-css-live-toggle': 1 };
  function isToggle(el) {
    if (!el || !el.id || !/-(toggle|switch)$/.test(el.id)) return false;
    return !SKIP[el.id];
  }
  function save(id, on) { try { localStorage.setItem(PREFIX + id, on ? '1' : '0'); } catch (e) {} }
  function read(id) { try { var v = localStorage.getItem(PREFIX + id); return v === null ? null : v === '1'; } catch (e) { return null; } }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[id]') : null;
    if (!isToggle(t)) return;
    var id = t.id;
    setTimeout(function () {
      var el = document.getElementById(id);
      if (!el) return;
      save(id, el.classList.contains('active'));
    }, 0);
  }, true);
  function apply() {
    var list = document.querySelectorAll('[id$="-toggle"],[id$="-switch"]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!isToggle(el)) continue;
      var v = read(el.id);
      if (v === null) continue;
      if (el.classList.contains('active') !== v) el.classList.toggle('active', v);
    }
  }
  function run() { setTimeout(apply, 260); setTimeout(apply, 1400); setTimeout(apply, 2600); }
  window.addEventListener('ovo-settings-ready', run);
  window.addEventListener('load', run);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.__ovoApplyToggleSnapshots = apply;
})();

/* ===== v152：表情包面板改成「收纳」同款底部整宽面板（非模态） ===== */
(function () {
  'use strict';
  if (window.__ovoStickerDockV152) return;
  window.__ovoStickerDockV152 = true;
  function dock() {
    var el = document.getElementById('chat-sticker-modal');
    var wrap = document.querySelector('.input-area-wrapper');
    if (!el || !wrap) return;
    if (el.parentNode === wrap) return;
    var area = wrap.querySelector('.input-area');
    try {
      if (area) wrap.insertBefore(el, area);
      else wrap.appendChild(el);
    } catch (e) {}
  }
  function closeDock() {
    var el = document.getElementById('chat-sticker-modal');
    if (el) el.classList.remove('show');
    var up = document.getElementById('csm-upload');
    if (up) up.classList.remove('show');
  }
  try {
    var mo = new MutationObserver(function () { dock(); });
    mo.observe(document.body, { childList: true, subtree: false });
  } catch (e) {}
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el = document.getElementById('chat-sticker-modal');
    if (!el || !el.classList.contains('show')) return;
    if (el.contains(t)) return;
    if (t && t.closest && t.closest('#attachment-btn')) {
      /* 面板已开时再点表情键 = 收起，并挡掉浏览器后面那段「打开」逻辑 */
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      closeDock();
      return;
    }
    closeDock();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var el = document.getElementById('chat-sticker-modal');
    if (el && el.classList.contains('show')) closeDock();
  }, true);
  setTimeout(dock, 400);
  window.__ovoStickerDock = { dock: dock, close: closeDock };
})();
'''

CSS = r'''/* ============================================================
   v152 · 表情包面板改为「收纳面板」同款底部整宽面板（非模态）
   ============================================================ */
#chat-sticker-modal.csm-overlay {
    position: static !important;
    inset: auto !important;
    width: 100% !important;
    padding: 0 !important;
    background: #f7f7f7 !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
    border-top: 1px solid #e5e5e5 !important;
    border-radius: 0 !important;
    z-index: auto !important;
    display: none !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    overflow: hidden;
}
#chat-sticker-modal.csm-overlay.show {
    display: block !important;
    animation: collapseSlideUp 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
#chat-sticker-modal .csm-card {
    width: 100% !important;
    max-width: 100% !important;
    max-height: min(46svh, 420px) !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
}
#chat-sticker-modal.csm-overlay,
#chat-sticker-modal .csm-card {
    transform: none !important;
    margin: 0 !important;
}
#chat-sticker-modal .csm-head {
    height: 46px !important;
    background: transparent !important;
    border-bottom: 1px solid #e5e5e5 !important;
}
html[data-theme="dark"] #chat-sticker-modal.csm-overlay {
    background: #1e1e1e !important;
    border-top-color: #333 !important;
}
html[data-theme="dark"] #chat-sticker-modal .csm-head { border-bottom-color: #333 !important; }
html[data-theme="dark"] #chat-sticker-modal .csm-cats { border-bottom-color: #333 !important; }
@media (min-width: 760px) {
    #chat-sticker-modal .csm-card { max-height: 320px !important; }
}
'''

def read(p):
    return io.open(p, 'rb').read().decode('utf-8')

def write(p, t):
    io.open(p, 'wb').write(t.encode('utf-8'))

js = read(JS)
if '__ovoToggleSnapshotV152' not in js:
    if not js.endswith('\n'):
        js += '\r\n'
    js += MOD_TOGGLE.replace('\n', '\r\n')
    write(JS, js)
    print('js patched')
else:
    print('js already patched, skip')

write(CSS_V152, CSS.replace('\r\n', '\n'))
base = read(CSS_BASE)
if not base.endswith('\n'):
    base += '\r\n'
write(CSS_OUT, base + '\r\n' + CSS)
print('css rebuilt:', os.path.getsize(CSS_OUT))
