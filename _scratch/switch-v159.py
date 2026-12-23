import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, t):
    io.open(ROOT + '\\' + p, 'wb').write(t.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

base = read('css/bundle-v158.css').rstrip()
add = read('css/v159.css').strip()
write('css/bundle-v159.css', base + '\n\n' + add + '\n')

h = read('index.html')
h = h.replace('css/bundle-v158.css', 'css/bundle-v159.css').replace('js/bundle-v158.js', 'js/bundle-v159.js')
h = h.replace('?v=20261223v158a', '?v=20261223v159a')
h = h.replace('build 20261223v158 \u00b7 v158', 'build 20261223v159 \u00b7 v159')
h = h.replace("var BUILD = '20261223v158';", "var BUILD = '20261223v159';")
assert '20261223v159' in h and '20261223v158' not in h
write('index.html', h)

hd = read('_headers').replace('/css/bundle-v158.css', '/css/bundle-v159.css').replace('/js/bundle-v158.js', '/js/bundle-v159.js')
write('_headers', hd)

s = read('sw.js').replace("SW_VERSION = '2026-12-23.108'", "SW_VERSION = '2026-12-23.109'")
write('sw.js', s)
print('v159 switched')
