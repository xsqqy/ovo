# -*- coding: utf-8 -*-
import io
p = r'D:\projects\ovo\js\bundle-v163.js'
s = io.open(p, 'rb').read().decode('utf-8').replace('\r\n', '\n')
old = "        { id: 'dock-moments', name: '朋友圈', icon: '<i class=\"fas fa-users\"></i>', nav: 3 }"
new = "        { id: 'dock-moments', name: '朋友圈', icon: '<i class=\"fas fa-users\"></i>', nav: 2 }"
print('count', s.count(old))
if s.count(old) != 1:
    raise SystemExit('fail')
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
