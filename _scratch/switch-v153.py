import io, os, re

ROOT = r'D:\projects\ovo'
IDX = os.path.join(ROOT, 'index.html')
HEAD = os.path.join(ROOT, '_headers')
SW = os.path.join(ROOT, 'sw.js')

def rd(p): return io.open(p, 'rb').read().decode('utf-8')
def wr(p, t): io.open(p, 'wb').write(t.encode('utf-8'))

h = rd(IDX)
h = h.replace('css/bundle-v152.css', 'css/bundle-v153.css')
h = h.replace('js/bundle-v152.js', 'js/bundle-v153.js')
h = h.replace('20261223v152d', '20261223v153a')
h = h.replace('build 20261223v152 · v152', 'build 20261223v153 · v153')
h = h.replace("var BUILD = '20261223v152'", "var BUILD = '20261223v153'")
wr(IDX, h)
print('index switched:', h.count('20261223v153a'), 'query refs;', 'BUILD' in h)

hd = rd(HEAD).replace('bundle-v152', 'bundle-v153')
wr(HEAD, hd)
print('headers:', 'bundle-v153' in hd)

s = rd(SW)
s = re.sub(r"var SW_VERSION = '[^']*';", "var SW_VERSION = '2026-12-23.103';", s)
wr(SW, s)
print('sw:', re.findall(r"var SW_VERSION = '[^']*';", s))
