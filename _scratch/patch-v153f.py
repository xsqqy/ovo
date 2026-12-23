# -*- coding: utf-8 -*-
"""v153f：聊天背景纯色模块改为「纯色模式标记 + 保留壁纸存储 + 清除时恢复壁纸」，
并在启动恢复阶段跳过壁纸（避免纯色被壁纸盖住）。"""
import io, os, re, sys

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v153.js')

def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

js = rd(JS).replace('\r\n', '\n')

NEW = '''/* ===== v153：聊天背景纯色（内置常用色 + 系统色盘 + 色值输入） ===== */
(function () {
  'use strict';
  if (window.__ovoChatBgColorV153) return;
  window.__ovoChatBgColorV153 = true;
  var KEY = 'chatBgColor';
  var FLAG = 'chatBgColorActive';

  function getItem(k) { try { return AppStore.getItem(k); } catch (e) { return null; } }
  function setItem(k, v) { try { AppStore.setItem(k, v); } catch (e) {} }
  function bgKey(k) {
    try { return (typeof getStorageKey === 'function') ? getStorageKey(k) : k; } catch (e) { return k; }
  }
  function storedWallpaper() {
    var v = getItem(bgKey('chatBackground'));
    if (!v) { try { v = localStorage.getItem(bgKey('chatBackground')); } catch (e) {} }
    return v || '';
  }

  function norm(v) {
    v = String(v || '').trim();
    if (!v) return '';
    var m = v.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!m) return '';
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return ('#' + h).toUpperCase();
  }

  function applyVar(hex) {
    var root = document.documentElement;
    root.style.setProperty('--chat-bg-color', hex);
    root.setAttribute('data-chat-bg', '1');
    if (document.body) document.body.classList.add('with-background');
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
    if (nat && hex && norm(nat.value) !== hex) nat.value = hex;
    var sw = document.querySelectorAll('.cbg-swatch');
    for (var i = 0; i < sw.length; i++) {
      var v = norm(sw[i].getAttribute('data-val'));
      sw[i].classList.toggle('active', !!hex && v === hex);
    }
  }

  /* 用户主动选色：进入纯色模式（壁纸暂时隐身，存储保留，可随时清除恢复） */
  function apply(hex) {
    hex = norm(hex);
    if (!hex) { clear(); return; }
    applyVar(hex);
    document.documentElement.style.removeProperty('--chat-bg-image');
    setItem(KEY, hex);
    setItem(FLAG, '1');
    paintUI(hex);
  }

  function clear() {
    var root = document.documentElement;
    root.style.removeProperty('--chat-bg-color');
    setItem(KEY, '');
    setItem(FLAG, '');
    paintUI('');
    var wp = storedWallpaper();
    if (wp && typeof applyBackground === 'function') {
      try { applyBackground(wp); } catch (e) {}
    }
    var img = (root.style.getPropertyValue('--chat-bg-image') || '').trim();
    if (!img) {
      root.removeAttribute('data-chat-bg');
      if (document.body) document.body.classList.remove('with-background');
    }
  }

  function restore() {
    var saved = norm(getItem(KEY));
    var active = getItem(FLAG) === '1';
    if (saved) {
      applyVar(saved);
      if (active) document.documentElement.style.removeProperty('--chat-bg-image');
    }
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
      var commit = function () { var v = norm(hexIn.value); if (v) apply(v); else paintUI(getItem(KEY) || ''); };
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
  window.__ovoIsColorBgMode = function () {
    try { return AppStore.getItem(FLAG) === '1' && !!norm(AppStore.getItem(KEY)); } catch (e) { return false; }
  };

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

start_marker = '/* ===== v153：聊天背景纯色'
i = js.index(start_marker)
tail = js[i:]
# 模块以 "})();\n" 结束（第一处出现在该模块末尾）
end = tail.index('\n})();\n') + len('\n})();\n')
js = js[:i] + NEW + js[i + end:]

# 启动阶段：纯色模式下跳过壁纸恢复
old_boot = """        if (savedChatBg) {
            applyBackground(savedChatBg);
        } else {"""
new_boot = """        var __bgColorMode = false;
        try { __bgColorMode = (typeof window.__ovoIsColorBgMode === 'function') ? window.__ovoIsColorBgMode() : false; } catch (e) {}
        if (__bgColorMode) {
            document.documentElement.style.removeProperty('--chat-bg-image');
        } else if (savedChatBg) {
            applyBackground(savedChatBg);
        } else {"""
if js.count(old_boot) != 1:
    print('boot anchor count', js.count(old_boot)); sys.exit(1)
js = js.replace(old_boot, new_boot)

wr(JS, js.replace('\n', '\r\n'))
print('bg color module rebuilt')
