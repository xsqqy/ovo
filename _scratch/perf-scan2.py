import io, re
c = io.open(r'D:\projects\ovo\css\bundle-v163.css', 'rb').read().decode('utf-8')
j = io.open(r'D:\projects\ovo\js\bundle-v163.js', 'rb').read().decode('utf-8')
print('css size', len(c), 'js size', len(j))
for k in ['backdrop-filter', 'filter: blur', 'box-shadow', 'transition:', 'animation:', '!important']:
    print(k, len(re.findall(re.escape(k), c)))
# show intervals with period
for m in re.finditer(r'setInterval\([^,]{0,60},[^)]{0,20}\)', j):
    s = m.group(0).replace('\n', ' ')
    if len(s) > 110: s = s[:110]
    print('IV', s)
