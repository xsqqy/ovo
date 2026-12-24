# -*- coding: utf-8 -*-
import io, sys
p = r'D:\projects\ovo\index.html'
s = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
old = sys.argv[1]
new = sys.argv[2]
n = s.count(old)
if n == 0:
    raise SystemExit('not found ' + old)
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('replaced', n)
