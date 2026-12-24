# -*- coding: utf-8 -*-
import io
p = r'D:\projects\ovo\index.html'
s = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
s = s.replace('20261224v163a', '20261224v163b')
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print(s.count('20261224v163b'))
