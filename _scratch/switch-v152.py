# -*- coding: utf-8 -*-
import io, re

ROOT = r'D:\projects\ovo'
p = ROOT + r'\index.html'
t = io.open(p, 'rb').read().decode('utf-8')

plain = [
    ('css/bundle-v151.css?v=20261223v151c', 'css/bundle-v152.css?v=20261223v152a'),
    ('js/bundle-v151.js?v=20261223v151c', 'js/bundle-v152.js?v=20261223v152a'),
    ('"js/bundle-v151.js"', '"js/bundle-v152.js"'),
    ('build 20261223v151 · v151', 'build 20261223v152 · v152'),
    ("var BUILD = '20261223v151'", "var BUILD = '20261223v152'"),
]
for a, b in plain:
    n = t.count(a)
    print(n, a)
    if n == 0:
        raise SystemExit('missing ' + a)
    t = t.replace(a, b)

io.open(p, 'wb').write(t.encode('utf-8'))
print('index.html updated')

# _headers
h = ROOT + r'\_headers'
s = io.open(h, 'rb').read().decode('utf-8')
s = s.replace('/css/bundle-v151.css', '/css/bundle-v152.css').replace('/js/bundle-v151.js', '/js/bundle-v152.js')
io.open(h, 'wb').write(s.encode('utf-8'))
print('_headers updated')

# sw.js
sw = ROOT + r'\sw.js'
s2 = io.open(sw, 'rb').read().decode('utf-8')
s2 = re.sub(r"SW_VERSION = '[^']+'", "SW_VERSION = '2026-12-23.102'", s2)
io.open(sw, 'wb').write(s2.encode('utf-8'))
print('sw.js updated')
