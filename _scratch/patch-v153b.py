# -*- coding: utf-8 -*-
"""v153b：加强引用头像取源链路，并补 CSS 空头像隐藏。"""
import io, os, re, sys

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v153.js')
CSS_OUT = os.path.join(ROOT, 'css', 'bundle-v153.css')
CSS_V153 = os.path.join(ROOT, 'css', 'v153.css')

def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

js = rd(JS).replace('\r\n', '\n')

new_block = '''        const __qAva = (function () {
            try {
                if (msg.replyTo.id) {
                    const w = document.querySelector('.message-wrapper[data-id="' + msg.replyTo.id + '"] .message-avatar img');
                    if (w && w.src) return w.src;
                }
                if (__qIsMe) {
                    const m1 = document.querySelector('.message-wrapper.sent .message-avatar img');
                    if (m1 && m1.src) return m1.src;
                    const m2 = document.getElementById('c2-top-my-ava');
                    if (m2 && m2.src) return m2.src;
                    const m3 = document.querySelector('.hero-avatar[data-side="me"] img, .hero-avatar.me img');
                    if (m3 && m3.src) return m3.src;
                    const p = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                        ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_myAvatar') : '';
                    return p || settings.myAvatar || settings.userAvatar || '';
                }
                const p1 = document.querySelector('.message-wrapper.received .message-avatar img');
                if (p1 && p1.src) return p1.src;
                const p2 = document.getElementById('c2-top-peer-ava');
                if (p2 && p2.src) return p2.src;
                const gm = (typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(msg.replyTo.id) : null;
                if (gm && gm.avatar) return gm.avatar;
                const p3 = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                    ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_partnerAvatar') : '';
                return p3 || settings.partnerAvatar || '';
            } catch (e) { return ''; }
        })();'''

pat = re.compile(r"        const __qAva = \(function \(\) \{.*?\n        \}\)\(\);", re.S)
m = pat.search(js)
if not m:
    print('avatar block not found')
    sys.exit(1)
js = js[:m.start()] + new_block + js[m.end():]
wr(JS, js.replace('\n', '\r\n'))
print('avatar chain patched')

css = rd(CSS_V153)
add = """
html body #chat-container .message-wrapper .message .reply-indicator .reply-indicator-avatar:empty {
    display: none !important;
}
"""
if ':empty' not in css:
    if not css.endswith('\n'):
        css += '\n'
    css += add.lstrip('\n')
    wr(CSS_V153, css)

base = rd(os.path.join(ROOT, 'css', 'bundle-v152.css'))
if not base.endswith('\n'):
    base += '\r\n'
wr(CSS_OUT, base + '\r\n' + rd(CSS_V153))
print('css rebuilt:', os.path.getsize(CSS_OUT))
