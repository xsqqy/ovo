import io, os

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(os.path.join(ROOT, p), 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(os.path.join(ROOT, p), 'wb').write(text.replace('\r\n', '\n').encode('utf-8'))

js = read('js/bundle-v166-src.js')
assert '__ovoLpsLoaded' not in js
old = 'timer = setTimeout(function () { openFloat(wrapper); }, 420);'
assert js.count(old) == 1, js.count(old)
new = "timer = setTimeout(function () { if (typeof window.__ovoOpenLps === 'function') { window.__ovoOpenLps(wrapper); } else { openFloat(wrapper); } }, 420);"
js = js.replace(old, new)
mod = read('_scratch/mod-v167.txt').strip() + '\n'
js = js.rstrip() + '\n\n' + mod
write('js/bundle-v167-src.js', js)
print('js src chars', len(js))

css = read('css/bundle-v166-src.css')
assert 'ovo-lps-sheet' not in css
css = css.rstrip() + '\n\n' + read('_scratch/v167.css').strip() + '\n'
write('css/bundle-v167-src.css', css)
print('css src chars', len(css))
