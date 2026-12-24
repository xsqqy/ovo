# -*- coding: utf-8 -*-
import io, os, re

ROOT = r'D:\projects\ovo'
p = os.path.join(ROOT, 'index.html')
t = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
pairs = [
    ('bundle-v162.css?v=20261224v162a', 'bundle-v163.css?v=20261224v163a'),
    ('build 20261224v162 · v162', 'build 20261224v163 · v163'),
    ('bundle-v162.js?v=20261224v162a', 'bundle-v163.js?v=20261224v163a'),
    ('var files = ["js/bundle-v162.js"];', 'var files = ["js/bundle-v163.js"];'),
    ("el.src = f + '?v=20261224v162a';", "el.src = f + '?v=20261224v163a';"),
    ("var BUILD = '20261224v162';", "var BUILD = '20261224v163';"),
]
for old, new in pairs:
    if t.count(old) != 1:
        raise SystemExit('[FAIL] %s count=%d' % (old, t.count(old)))
    t = t.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(t)

hp = os.path.join(ROOT, '_headers')
h = io.open(hp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
h = h.replace('bundle-v162.css', 'bundle-v163.css').replace('bundle-v162.js', 'bundle-v163.js')
io.open(hp, 'w', encoding='utf-8', newline='\n').write(h)

sp = os.path.join(ROOT, 'sw.js')
s = io.open(sp, 'rb').read().decode('utf-8').replace('\r\n', '\n')
s = re.sub(r"SW_VERSION = '[^']+'", "SW_VERSION = '2026-12-24.113'", s)
io.open(sp, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
