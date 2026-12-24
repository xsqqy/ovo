import io, re

t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(r'D:\projects\ovo\css\bundle-v160.css', 'rb').read().decode('utf-8').replace('\r\n', '\n')

for kw in ['pbl-option', 'survey-option', 'sticker-panel', '头像更换', 'change-avatar',
           'paintDockApps', 'customAppIconSize', 'appIconMetrics', 'catchUp', 'offline',
           'moments-title', 'visitor-item', 'visitor-streak', 'cz-drawer-item', 'drawer-app',
           'reply-indicator-avatar', 'ovo-topbar']:
    print('==========', kw, 'JS', t.count(kw), 'CSS', css.count(kw))
    for m in list(re.finditer(re.escape(kw), t))[:3]:
        i = m.start()
        print('  js', i, t[max(0, i - 80):i + 140].replace('\n', ' | '))
    for m in list(re.finditer(re.escape(kw), css))[:3]:
        i = m.start()
        print('  css', i, css[max(0, i - 60):i + 110].replace('\n', ' | '))
