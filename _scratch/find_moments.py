import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
for kw in ['cover-area', 'cover-nav', 'momentsHeader', 'moments-header-title', 'cover-title', 'moments-back']:
    print('==', kw, t.count(kw))
    for m in list(re.finditer(re.escape(kw), t))[:3]:
        i = m.start()
        print(' ', i, t[max(0, i - 300):i + 300].replace('\n', ' | '))
