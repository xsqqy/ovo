import io, re

t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(r'D:\projects\ovo\css\bundle-v160.css', 'rb').read().decode('utf-8').replace('\r\n', '\n')

KW = ['最近通话', '会话 ', '访客', 'moments-header', 'moments-top', 'call-record', 'call-records',
      'dock-stats', 'session-current', '收纳', '字卡', '占卜', '退出']

for kw in KW:
    print('==========', kw, 'JS', t.count(kw), 'CSS', css.count(kw))
    for m in list(re.finditer(re.escape(kw), t))[:4]:
        i = m.start()
        print('  js', i, t[max(0, i - 90):i + 90].replace('\n', ' | '))
    for m in list(re.finditer(re.escape(kw), css))[:3]:
        i = m.start()
        print('  css', i, css[max(0, i - 70):i + 70].replace('\n', ' | '))
