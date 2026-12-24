# -*- coding: utf-8 -*-
import io, os, re

ROOT = r'D:\projects\ovo'
idx_path = os.path.join(ROOT, 'index.html')
t = io.open(idx_path, 'rb').read().decode('utf-8').replace('\r\n', '\n')

# ---- 11) 删除收纳面板里多余的入口：字卡 / 占卜 / 退出
items = [
    '''                    <div class="wx-extra-item" onclick="(function(){document.getElementById('collapsed-extras-panel').style.display='none';document.getElementById('collapse-expand-btn').classList.remove('open');showModal(document.getElementById('custom-replies-modal'));})();">
                        <div class="wx-extra-icon"><i class="fas fa-comment-dots"></i></div>
                        <div class="wx-extra-label">字卡</div>
                    </div>
''',
    '''                    <div class="wx-extra-item" onclick="(function(){document.getElementById('collapsed-extras-panel').style.display='none';document.getElementById('collapse-expand-btn').classList.remove('open');generateFortune();})();">
                        <div class="wx-extra-icon"><i class="fas fa-star-and-crescent"></i></div>
                        <div class="wx-extra-label">占卜</div>
                    </div>
''',
    '''                    <div class="wx-extra-item" onclick="window.exitCollapseMode && window.exitCollapseMode()">
                        <div class="wx-extra-icon" style="background:rgba(255,80,80,0.08);color:#e74c3c;"><i class="fas fa-times"></i></div>
                        <div class="wx-extra-label">退出</div>
                    </div>
''',
]
for it in items:
    if t.count(it) != 1:
        raise SystemExit('[FAIL] drawer item count=%d' % t.count(it))
    t = t.replace(it, '')

# ---- 版本串切到 v161
pairs = [
    ('css/bundle-v160.css?v=20261223v160a', 'css/bundle-v161.css?v=20261224v161a'),
    ('build 20261223v160 · v160', 'build 20261224v161 · v161'),
    ('js/bundle-v160.js?v=20261223v160a', 'js/bundle-v161.js?v=20261224v161a'),
    ('var files = ["js/bundle-v160.js"];', 'var files = ["js/bundle-v161.js"];'),
    ("el.src = f + '?v=20261223v160a';", "el.src = f + '?v=20261224v161a';"),
    ("var BUILD = '20261223v160';", "var BUILD = '20261224v161';"),
]
for old, new in pairs:
    if t.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (old, t.count(old)))
    t = t.replace(old, new)

io.open(idx_path, 'w', encoding='utf-8', newline='\n').write(t)

# ---- _headers / sw.js
hp = os.path.join(ROOT, '_headers')
if os.path.exists(hp):
    h = io.open(hp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
    h = h.replace('bundle-v160.css', 'bundle-v161.css').replace('bundle-v160.js', 'bundle-v161.js')
    io.open(hp, 'w', encoding='utf-8', newline='\n').write(h)

sp = os.path.join(ROOT, 'sw.js')
s = io.open(sp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
m = re.search(r"SW_VERSION = '([^']+)'", s)
print('old sw', m.group(1) if m else None)
s = re.sub(r"SW_VERSION = '[^']+'", "SW_VERSION = '2026-12-24.111'", s)
io.open(sp, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
