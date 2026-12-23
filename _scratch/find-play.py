import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
for m in re.finditer("addEventListener\\('play'", t):
    i = m.start()
    print(i, t[max(0, i - 300):i + 150].replace('\n', ' | '))
    print('---')
for m in re.finditer("querySelectorAll\\('audio", t):
    i = m.start()
    print(i, t[max(0, i - 200):i + 150].replace('\n', ' | '))
    print('===')
