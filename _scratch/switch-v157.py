import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

html = read('index.html')
html = html.replace('css/bundle-v156.css', 'css/bundle-v157.css')
html = html.replace('js/bundle-v156.js', 'js/bundle-v157.js')
html = html.replace('?v=20261223v156a', '?v=20261223v157a')
html = html.replace('build 20261223v156 \u00b7 v156', 'build 20261223v157 \u00b7 v157')
html = html.replace("var BUILD = '20261223v156';", "var BUILD = '20261223v157';")
html = html.replace(
    'v156：保活音轨换成「近静音但非零」的波形（约 -58dB，基本听不见），系统才会判定它真的在出声——退到后台后 iOS 控制中心会出现一张「传讯 · 后台保活中」的播放卡片。原来的全静音波形会被系统当成没在播放，后台照样被回收。首次进入需在页面上任意点一下，浏览器才允许起播。',
    'v157：看视频/听语音时保活音轨会主动让出音频会话（不会和视频抢声音、也不会把视频卡住），视频结束约 0.3–0.4 秒后自动接回；音轨是「近静音但非零」的低幅波形（约 -62dB，基本听不见），系统会判定它在出声，退到后台后 iOS 控制中心会出现「传讯 · 后台保活中」的播放卡片。首次进入需在页面上任意点一下，浏览器才允许起播。')
assert 'v157：看视频' in html
assert '20261223v156' not in html
write('index.html', html)

h = read('_headers')
h = h.replace('/css/bundle-v156.css', '/css/bundle-v157.css').replace('/js/bundle-v156.js', '/js/bundle-v157.js')
write('_headers', h)

s = read('sw.js')
s = s.replace("SW_VERSION = '2026-12-23.106'", "SW_VERSION = '2026-12-23.107'")
write('sw.js', s)
print('switch v157 done')
