# -*- coding: utf-8 -*-
p = r'D:\projects\ovo\index.html'
t = open(p, 'rb').read().decode('utf-8')
pairs = [
    ('css/bundle-v150.css?v=20261223v150f', 'css/bundle-v151.css?v=20261223v151a'),
    ('js/bundle-v150.js?v=20261223v150f', 'js/bundle-v151.js?v=20261223v151a'),
    ('js/bundle-v150.js', 'js/bundle-v151.js'),
    ("el.src = f + '?v=20261223v150f'", "el.src = f + '?v=20261223v151a'"),
    ('build 20261223v150 · v150', 'build 20261223v151 · v151'),
    ("var BUILD = '20261223v150'", "var BUILD = '20261223v151'"),
]
for a, b in pairs:
    print(repr(a[:44]), 'count', t.count(a))
    t = t.replace(a, b)
open(p, 'wb').write(t.encode('utf-8'))
print('done')
