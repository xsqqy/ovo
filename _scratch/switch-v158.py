import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, t):
    io.open(ROOT + '\\' + p, 'wb').write(t.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

h = read('index.html')
h = h.replace('css/bundle-v157.css', 'css/bundle-v158.css').replace('js/bundle-v157.js', 'js/bundle-v158.js')
h = h.replace('?v=20261223v157a', '?v=20261223v158a')
h = h.replace('build 20261223v157 \u00b7 v157', 'build 20261223v158 \u00b7 v158')
h = h.replace("var BUILD = '20261223v157';", "var BUILD = '20261223v158';")
assert '20261223v157' not in h
write('index.html', h)

hd = read('_headers').replace('/css/bundle-v157.css', '/css/bundle-v158.css').replace('/js/bundle-v157.js', '/js/bundle-v158.js')
write('_headers', hd)

s = read('sw.js').replace("SW_VERSION = '2026-12-23.107'", "SW_VERSION = '2026-12-23.108'")
write('sw.js', s)
print('switched v158')
