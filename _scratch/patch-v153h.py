# -*- coding: utf-8 -*-
"""v153h：红包备注色改动即时同步到已渲染的红包卡片。"""
import io, os, sys

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v153.js')

def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

js = rd(JS).replace('\r\n', '\n')
if '__ovoRpNoteSyncV153' in js:
    print('already patched'); sys.exit(0)

NEW = '''
/* ===== v153：红包备注色改动即时同步到已渲染卡片 ===== */
(function () {
  'use strict';
  if (window.__ovoRpNoteSyncV153) return;
  window.__ovoRpNoteSyncV153 = true;
  function norm(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (v.charAt(0) !== '#') v = '#' + v;
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '';
  }
  function sync(hex) {
    if (!hex) return;
    var nodes = document.querySelectorAll('.v107-rp-bottom, .rp-transfer-note');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.closest && n.closest('#rp-theme-preview')) continue;
      n.style.setProperty('--rp-note-color', hex);
    }
  }
  function bind() {
    var inp = document.getElementById('rp-note');
    if (!inp || inp.__v153s) { return; }
    inp.__v153s = true;
    inp.addEventListener('input', function () { sync(norm(inp.value)); });
    inp.addEventListener('change', function () { sync(norm(inp.value)); });
  }
  window.addEventListener('load', bind);
  window.addEventListener('ovo-settings-ready', function () { setTimeout(bind, 120); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  setTimeout(bind, 900);
})();
'''

js = js.rstrip('\n') + '\n' + NEW
wr(JS, js.replace('\n', '\r\n'))
print('rp note sync appended')
