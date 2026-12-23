# -*- coding: utf-8 -*-
h = r'D:\projects\ovo\_headers'
t = open(h, 'rb').read().decode('utf-8')
t = t.replace('/css/bundle-v150.css', '/css/bundle-v151.css').replace('/js/bundle-v150.js', '/js/bundle-v151.js')
open(h, 'wb').write(t.encode('utf-8'))

s = r'D:\projects\ovo\sw.js'
u = open(s, 'rb').read().decode('utf-8')
old = "var SW_VERSION = '2026-12-23.100';"
new = "var SW_VERSION = '2026-12-23.101';"
assert u.count(old) == 1, u.count(old)
u = u.replace(old, new)
open(s, 'wb').write(u.encode('utf-8'))
print('headers+sw updated')
print(open(h, 'rb').read().decode('utf-8'))
