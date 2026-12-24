import io, re
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8').replace('\r\n', '\n')
ids = list(dict.fromkeys(re.findall(r'id="([^"]+)"', t)))
for i in ids:
    if any(k in i for k in ['map', 'calendar', 'envelope-view', 'cv-']):
        print(i)
