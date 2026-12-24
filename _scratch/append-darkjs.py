# -*- coding: utf-8 -*-
import io
p = r'D:\projects\ovo\js\bundle-v163.js'
s = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

block = r'''

/* ============================================================
   v163c：暗黑强制层
   主题把 body / 顶栏 / 输入区 / 弹窗底色写成了内联 !important，
   CSS 再怎么加 !important 也压不过内联，这里在暗黑时直接用更高优先级的
   内联 !important 覆盖，切回亮色时还原原始 style。
   ============================================================ */
(function () {
    var orig = new WeakMap();
    var touched = [];

    function mark(el) {
        if (!orig.has(el)) orig.set(el, el.getAttribute('style'));
        if (touched.indexOf(el) === -1) touched.push(el);
    }
    function set(el, prop, val) {
        if (!el || !el.style) return;
        mark(el);
        el.style.setProperty(prop, val, 'important');
    }
    function restore() {
        touched.forEach(function (el) {
            var o = orig.get(el);
            if (o == null) el.removeAttribute('style');
            else el.setAttribute('style', o);
        });
        touched = [];
        orig = new WeakMap();
    }
    function paint() {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (!dark) { restore(); return; }
        set(document.documentElement, 'background-color', '#0E0E10');
        set(document.body, 'background-color', '#0E0E10');
        set(document.body, 'color', '#EDEDF0');
        Array.prototype.forEach.call(document.querySelectorAll('.header.c2-on, .header'), function (el) {
            set(el, 'background', '#151517');
            set(el, 'border-bottom-color', '#2C2C33');
        });
        Array.prototype.forEach.call(document.querySelectorAll('.input-area'), function (el) {
            set(el, 'background', '#151517');
            set(el, 'border-top-color', '#2C2C33');
        });
        Array.prototype.forEach.call(document.querySelectorAll('.message-input, .message-input-ph'), function (el) {
            set(el, 'background', '#232327');
            set(el, 'color', '#EDEDF0');
        });
        Array.prototype.forEach.call(document.querySelectorAll('#chat-modal .modal-content, #appearance-modal .modal-content, #custom-replies-modal .modal-content, #stats-modal .modal-content, #theme-editor-modal .modal-content, #session-modal .modal-content, #settings-modal .modal-content'), function (el) {
            set(el, 'background', '#151517');
            set(el, 'color', '#EDEDF0');
        });
        Array.prototype.forEach.call(document.querySelectorAll('#chat-modal .cs-header, #chat-modal .cs-body, #chat-modal .cs-panel'), function (el) {
            set(el, 'background', '#151517');
            set(el, 'color', '#EDEDF0');
        });
        Array.prototype.forEach.call(document.querySelectorAll('#chat-modal .setting-pill-row, #chat-modal .setting-pill, #chat-modal .cs-group'), function (el) {
            set(el, 'background', '#1D1D21');
            set(el, 'border-color', '#2C2C33');
        });
    }
    window.__ovoPaintDark = paint;
    try {
        new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
    setTimeout(paint, 500);
    setTimeout(paint, 1500);
    setInterval(function () { if (document.documentElement.getAttribute('data-theme') === 'dark') paint(); }, 2500);
})();
'''

s = s + block
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', len(s))
