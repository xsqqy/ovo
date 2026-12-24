import io, os, re

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(os.path.join(ROOT, p), 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(os.path.join(ROOT, p), 'wb').write(text.replace('\r\n', '\n').encode('utf-8'))

s = read('index.html')
assert s.count('bundle-v166') == 3, s.count('bundle-v166')
assert s.count('20261224v166') == 5, s.count('20261224v166')
s = s.replace('bundle-v166', 'bundle-v167')
s = s.replace('20261224v166', '20261224v167')
s = s.replace('· v166', '· v167')
assert 'v166' not in s, [m.start() for m in re.finditer('v166', s)]
write('index.html', s)
print('index ok', s.count('v167'))

h = read('_headers')
h = h.replace('bundle-v166', 'bundle-v167')
assert 'v166' not in h
write('_headers', h)

w = read('sw.js')
assert "var SW_VERSION = '2026-12-24.116';" in w
w = w.replace("var SW_VERSION = '2026-12-24.116';", "var SW_VERSION = '2026-12-24.117';")
write('sw.js', w)
print('headers + sw ok')
