import io, re

t = io.open(r'D:\projects\ovo\js\bundle-v160.js', 'rb').read().decode('utf-8').replace('\r\n', '\n')
css = io.open(r'D:\projects\ovo\css\bundle-v160.css', 'rb').read().decode('utf-8').replace('\r\n', '\n')

KW = ['night', 'darkMode', 'dark-mode', 'data-theme', 'theme-dark', 'globalDark', 'isNight']

for kw in KW:
    print('==========', kw, 'JS', t.count(kw), 'CSS', css.count(kw))
    for m in list(re.finditer(re.escape(kw), t))[:5]:
        i = m.start()
        print('  js', i, t[max(0, i - 100):i + 100].replace('\n', ' | '))
    for m in list(re.finditer(re.escape(kw), css))[:4]:
        i = m.start()
        print('  css', i, css[max(0, i - 80):i + 80].replace('\n', ' | '))
