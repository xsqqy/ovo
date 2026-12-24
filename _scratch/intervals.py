import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v163.js', 'rb').read().decode('utf-8')
for m in re.finditer(r'setInterval', t):
    i = m.start()
    seg = t[i:i+180].replace('\n', ' ')
    print(i, seg[:170])
    print('---')
