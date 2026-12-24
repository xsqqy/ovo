import io
p = r'D:\projects\ovo\index.html'
t = io.open(p, 'rb').read().decode('utf-8')
pairs = [
    ('css/bundle-v163.css?v=20261224v163d', 'css/bundle-v164.css?v=20261224v164'),
    ('js/bundle-v163.js?v=20261224v163d', 'js/bundle-v164.js?v=20261224v164'),
    ('"js/bundle-v163.js"', '"js/bundle-v164.js"'),
    ('build 20261224v163 · v163', 'build 20261224v164 · v164'),
    ("var BUILD = '20261224v163d'", "var BUILD = '20261224v164'"),
]
for a, b in pairs:
    c = t.count(a)
    assert c == 1, (a, c)
    t = t.replace(a, b)
io.open(p, 'wb').write(t.encode('utf-8'))

h = r'D:\projects\ovo\_headers'
x = io.open(h, 'rb').read().decode('utf-8')
print([l for l in x.splitlines() if 'bundle-' in l][:3])
x = x.replace('bundle-v163', 'bundle-v164')
io.open(h, 'wb').write(x.encode('utf-8'))

s = r'D:\projects\ovo\sw.js'
y = io.open(s, 'rb').read().decode('utf-8')
old = "SW_VERSION = '2026-12-24.113'"
assert y.count(old) == 1, y.count(old)
y = y.replace(old, "SW_VERSION = '2026-12-24.114'")
io.open(s, 'wb').write(y.encode('utf-8'))
print('ok')
