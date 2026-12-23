# -*- coding: utf-8 -*-
"""v153c：引用头像改用页面头像节点（#avatar-me / #avatar-partner）优先。"""
import io, os, re, sys

ROOT = r'D:\projects\ovo'
JS = os.path.join(ROOT, 'js', 'bundle-v153.js')

def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

js = rd(JS).replace('\r\n', '\n')

new_block = '''        const __qAva = (function () {
            try {
                const pick = function (id) {
                    const e = document.getElementById(id);
                    return (e && e.src) ? e.src : '';
                };
                if (__qIsMe) {
                    let me = pick('avatar-me') || pick('profile-avatar-img') || pick('customize-avatar-me');
                    if (!me) {
                        const m1 = document.querySelector('.message-wrapper.sent .message-avatar img');
                        if (m1 && m1.src) me = m1.src;
                    }
                    if (!me) {
                        const p = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                            ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_myAvatar') : '';
                        me = p || settings.myAvatar || settings.userAvatar || '';
                    }
                    return me;
                }
                let peer = pick('avatar-partner') || pick('customize-avatar-partner');
                if (!peer) {
                    const p1 = document.querySelector('.message-wrapper.received .message-avatar img');
                    if (p1 && p1.src) peer = p1.src;
                }
                if (!peer) {
                    const gm = (typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(msg.replyTo.id) : null;
                    if (gm && gm.avatar) peer = gm.avatar;
                }
                if (!peer) {
                    const p3 = (typeof APP_PREFIX !== 'undefined' && typeof SESSION_ID !== 'undefined' && SESSION_ID)
                        ? AppStore.getItem(APP_PREFIX + SESSION_ID + '_partnerAvatar') : '';
                    peer = p3 || settings.partnerAvatar || '';
                }
                return peer;
            } catch (e) { return ''; }
        })();'''

pat = re.compile(r"        const __qAva = \(function \(\) \{.*?\n        \}\)\(\);", re.S)
m = pat.search(js)
if not m:
    print('avatar block not found'); sys.exit(1)
js = js[:m.start()] + new_block + js[m.end():]
wr(JS, js.replace('\n', '\r\n'))
print('avatar source patched')
