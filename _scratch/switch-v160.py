import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, t):
    io.open(ROOT + '\\' + p, 'wb').write(t.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

h = read('index.html')
h = h.replace('css/bundle-v159.css', 'css/bundle-v160.css').replace('js/bundle-v159.js', 'js/bundle-v160.js')
h = h.replace('?v=20261223v159a', '?v=20261223v160a')
h = h.replace('build 20261223v159 \u00b7 v159', 'build 20261223v160 \u00b7 v160')
h = h.replace("var BUILD = '20261223v159';", "var BUILD = '20261223v160';")
assert '20261223v160' in h and '20261223v159' not in h
write('index.html', h)

write('_headers', read('_headers').replace('/css/bundle-v159.css', '/css/bundle-v160.css').replace('/js/bundle-v159.js', '/js/bundle-v160.js'))
write('sw.js', read('sw.js').replace("SW_VERSION = '2026-12-23.109'", "SW_VERSION = '2026-12-23.110'"))
print('v160 switched')
