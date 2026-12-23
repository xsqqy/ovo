# -*- coding: utf-8 -*-
"""v154：index.html 插入「引用位置」控件 + 切版本；_headers / sw.js。"""
import io, os, sys

ROOT = r'D:\projects\ovo'
INDEX = os.path.join(ROOT, 'index.html')
HEADERS = os.path.join(ROOT, '_headers')
SW = os.path.join(ROOT, 'sw.js')


def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))


t = rd(INDEX).replace('\r\n', '\n')

anchor = '        <!-- v107 红包样式 -->'
if t.count(anchor) != 1:
    print('anchor count', t.count(anchor)); sys.exit(1)

block = '''        <div class="settings-section">
            <div class="settings-section-title">
                <i class="fas fa-quote-left"></i>引用位置
            </div>
            <div class="cbg-hint">气泡内：引用贴在气泡内部下方（默认）。气泡下方：引用条挪到气泡外面单独一块，便于做独立卡片的引用美化。</div>
            <div class="ri-pos-group">
                <button type="button" class="ri-pos-btn" id="reply-pos-inside">气泡内</button>
                <button type="button" class="ri-pos-btn" id="reply-pos-below">气泡下方</button>
            </div>
        </div>

'''

if 'reply-pos-inside' not in t:
    t = t.replace(anchor, block + anchor)

# 版本切换
t = t.replace('bundle-v153.css?v=20261223v153h', 'bundle-v154.css?v=20261223v154a')
t = t.replace('bundle-v153.js?v=20261223v153h', 'bundle-v154.js?v=20261223v154a')
t = t.replace('build 20261223v153 · v153', 'build 20261223v154 · v154')
t = t.replace("BUILD='20261223v153'", "BUILD='20261223v154'")
wr(INDEX, t)

for name in ('bundle-v153',):
    pass

h = rd(HEADERS).replace('\r\n', '\n')
h = h.replace('/css/bundle-v153.css', '/css/bundle-v154.css').replace('/js/bundle-v153.js', '/js/bundle-v154.js')
wr(HEADERS, h)

s = rd(SW).replace('\r\n', '\n')
s = s.replace("SW_VERSION = '2026-12-23.103'", "SW_VERSION = '2026-12-23.104'")
wr(SW, s)

print('index/_headers/sw switched to v154')
