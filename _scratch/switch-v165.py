import io
p = r'D:\projects\ovo\index.html'
t = io.open(p, 'rb').read().decode('utf-8')
pairs = [
    ('css/bundle-v164.css?v=20261224v164', 'css/bundle-v165.css?v=20261224v165'),
    ('js/bundle-v164.js', 'js/bundle-v165.js'),
    ('20261224v164', '20261224v165'),
    ('build 20261224v164 · v164', 'build 20261224v165 · v165'),
    ("var BUILD = '20261224v164'", "var BUILD = '20261224v165'"),
]
for a, b in pairs:
    c = t.count(a)
    if c == 0:
        print('skip', a); continue
    # for generic build string replace all occurrences
    t = t.replace(a, b)
io.open(p, 'wb').write(t.encode('utf-8'))

h = r'D:\projects\ovo\_headers'
x = io.open(h, 'rb').read().decode('utf-8').replace('bundle-v164', 'bundle-v165')
io.open(h, 'wb').write(x.encode('utf-8'))

s = r'D:\projects\ovo\sw.js'
y = io.open(s, 'rb').read().decode('utf-8')
old = "SW_VERSION = '2026-12-24.114'"
assert y.count(old) == 1
y = y.replace(old, "SW_VERSION = '2026-12-24.115'")
io.open(s, 'wb').write(y.encode('utf-8'))
print('done')
