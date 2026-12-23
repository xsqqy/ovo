import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

html = read('index.html')
html = html.replace('css/bundle-v155.css', 'css/bundle-v156.css')
html = html.replace('js/bundle-v155.js', 'js/bundle-v156.js')
html = html.replace('?v=20261223v155a', '?v=20261223v156a')
html = html.replace('build 20261223v155 \u00b7 v155', 'build 20261223v156 \u00b7 v156')
html = html.replace("var BUILD = '20261223v155';", "var BUILD = '20261223v156';")

hint_anchor = '                        <div class="setting-pill-row" id="server-reply-toggle"'
hint = '''                        <div style="padding:0 14px 10px;font-size:11px;line-height:1.55;color:var(--text-secondary);">
                            v156：保活音轨换成「近静音但非零」的波形（约 -58dB，基本听不见），系统才会判定它真的在出声——退到后台后 iOS 控制中心会出现一张「传讯 · 后台保活中」的播放卡片。原来的全静音波形会被系统当成没在播放，后台照样被回收。首次进入需在页面上任意点一下，浏览器才允许起播。
                        </div>
'''
assert hint_anchor in html
assert 'v156：保活音轨' not in html
html = html.replace(hint_anchor, hint + hint_anchor, 1)

assert '20261223v155' not in html, 'old build string remains'
write('index.html', html)

h = read('_headers')
h = h.replace('/css/bundle-v155.css', '/css/bundle-v156.css').replace('/js/bundle-v155.js', '/js/bundle-v156.js')
write('_headers', h)

s = read('sw.js')
s = s.replace("SW_VERSION = '2026-12-23.105'", "SW_VERSION = '2026-12-23.106'")
write('sw.js', s)
print('switch v156 done')
