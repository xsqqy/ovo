# -*- coding: utf-8 -*-
import io
p = r'D:\projects\ovo\index.html'
t = io.open(p, 'rb').read().decode('utf-8')
old = "var BUILD = '20261223v153';"
new = "var BUILD = '20261223v154';"
assert t.count(old) == 1, t.count(old)
io.open(p, 'wb').write(t.replace(old, new).encode('utf-8'))
print('BUILD updated')
