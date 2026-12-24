import io, re
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8')
i = t.find('id="settings-modal"')
print('pos', i, len(t))
seg = re.sub(r'<[^>]+>', '|', t[i:i+2600])
print(re.sub(r'\|+', ' | ', seg)[:1500])
