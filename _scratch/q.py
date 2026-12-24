import io, re
c = io.open(r'D:\projects\ovo\css\bundle-v161.css', 'rb').read().decode('utf-8')
for kw in ['.mo-topbar', '.mo-title', '.mo-back', '.mo-topline']:
    print('=====', kw, c.count(kw))
    for m in list(re.finditer(re.escape(kw), c))[:6]:
        i = m.start()
        print(' ', i, c[max(0, i - 60):i + 220].replace('\n', ' | '))
