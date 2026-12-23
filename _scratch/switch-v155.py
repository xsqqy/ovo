import io, re

ROOT = r'D:\projects\ovo'
OLD = '20261223v154'
NEW = '20261223v155'
QFIX_OLD = '?v=20261223v154g'
QFIX_NEW = '?v=20261223v155a'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

html = read('index.html')
assert 'bundle-v155.css' not in html

html = html.replace('css/bundle-v154.css', 'css/bundle-v155.css')
html = html.replace('js/bundle-v154.js', 'js/bundle-v155.js')
html = html.replace(QFIX_OLD, QFIX_NEW)
html = html.replace('build 20261223v154 \u00b7 v154', 'build 20261223v155 \u00b7 v155')
html = html.replace("var BUILD = '" + OLD + "';", "var BUILD = '" + NEW + "';")

# 四向「引用位置」按钮
old_block = '''            <div class="cbg-hint">气泡内：引用贴在气泡内部下方（默认）。气泡下方：引用条挪到气泡外面单独一块，便于做独立卡片的引用美化。</div>
            <div class="ri-pos-group">
                <button type="button" class="ri-pos-btn" id="reply-pos-inside">气泡内</button>
                <button type="button" class="ri-pos-btn" id="reply-pos-below">气泡下方</button>
            </div>'''
new_block = '''            <div class="cbg-hint">四向可选：内上方 / 内下方（引用贴在气泡内部）、外上方 / 外下方（引用条挪到气泡外面单独一块）。位置只决定节点在哪，外观仍由你自己的 --ri-* 美化控制。</div>
            <div class="ri-pos-group">
                <button type="button" class="ri-pos-btn" data-pos="inside-top">气泡内上方</button>
                <button type="button" class="ri-pos-btn" data-pos="inside-bottom">气泡内下方</button>
                <button type="button" class="ri-pos-btn" data-pos="outside-top">气泡外上方</button>
                <button type="button" class="ri-pos-btn" data-pos="outside-bottom">气泡外下方</button>
            </div>'''
assert old_block in html, 'reply-pos block not found'
html = html.replace(old_block, new_block)

assert OLD not in html, 'old version string remains: ' + str(html.count(OLD))
write('index.html', html)

h = read('_headers')
h = h.replace('/css/bundle-v154.css', '/css/bundle-v155.css').replace('/js/bundle-v154.js', '/js/bundle-v155.js')
write('_headers', h)

s = read('sw.js')
s = s.replace("SW_VERSION = '2026-12-23.104'", "SW_VERSION = '2026-12-23.105'")
write('sw.js', s)
print('switch done')
