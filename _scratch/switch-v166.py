import io
p = r'D:\projects\ovo\index.html'
t = io.open(p, 'rb').read().decode('utf-8')
for a, b in [
    ('bundle-v165.css', 'bundle-v166.css'),
    ('bundle-v165.js', 'bundle-v166.js'),
    ('20261224v165', '20261224v166'),
    ('v165', 'v166'),
]:
    t = t.replace(a, b)
io.open(p, 'wb').write(t.encode('utf-8'))

h = r'D:\projects\ovo\_headers'
x = io.open(h, 'rb').read().decode('utf-8').replace('bundle-v165', 'bundle-v166')
io.open(h, 'wb').write(x.encode('utf-8'))

s = r'D:\projects\ovo\sw.js'
y = io.open(s, 'rb').read().decode('utf-8')
old = "SW_VERSION = '2026-12-24.115'"
assert y.count(old) == 1
y = y.replace(old, "SW_VERSION = '2026-12-24.116'")
io.open(s, 'wb').write(y.encode('utf-8'))
print('done')
