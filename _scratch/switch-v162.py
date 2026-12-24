# -*- coding: utf-8 -*-
import io, os, re

ROOT = r'D:\projects\ovo'
p = os.path.join(ROOT, 'index.html')
t = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
pairs = [
    ('bundle-v161.css?v=20261224v161a', 'bundle-v162.css?v=20261224v162a'),
    ('build 20261224v161 · v161', 'build 20261224v162 · v162'),
    ('bundle-v161.js?v=20261224v161a', 'bundle-v162.js?v=20261224v162a'),
    ('var files = ["js/bundle-v161.js"];', 'var files = ["js/bundle-v162.js"];'),
    ("el.src = f + '?v=20261224v161a';", "el.src = f + '?v=20261224v162a';"),
    ("var BUILD = '20261224v161';", "var BUILD = '20261224v162';"),
]
for old, new in pairs:
    if t.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (old, t.count(old)))
    t = t.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(t)

hp = os.path.join(ROOT, '_headers')
h = io.open(hp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
h = h.replace('bundle-v161.css', 'bundle-v162.css').replace('bundle-v161.js', 'bundle-v162.js')
io.open(hp, 'w', encoding='utf-8', newline='\n').write(h)

sp = os.path.join(ROOT, 'sw.js')
s = io.open(sp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
s = re.sub(r"SW_VERSION = '[^']+'", "SW_VERSION = '2026-12-24.112'", s)
io.open(sp, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
