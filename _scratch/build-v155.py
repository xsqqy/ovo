import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

base_css = read('css/bundle-v154.css')
marker_css = '/* ============================================================\n   v154 \u00b7 \u5f15\u7528\u6761\u7ed3\u6784\u5951\u7ea6'
idx = base_css.find(marker_css)
assert idx > 0, 'v154 contract marker not found'
base_css = base_css[:idx].rstrip() + '\n\n'
assert '\u5f15\u7528\u6761\u7ed3\u6784\u5951\u7ea6' not in base_css[:idx], 'base still contains contract'
contract = read('css/v155.css').rstrip() + '\n'
bundle_css = base_css + contract
write('css/bundle-v155.css', bundle_css)
print('css bytes', len(bundle_css.encode('utf-8')))

base_js = read('js/bundle-v154.js')
marker_js = '/* ===== v154\uff1a\u5f15\u7528\u4f4d\u7f6e'
idx_js = base_js.find(marker_js)
assert idx_js > 0, 'v154 js module not found'
mod = read('_scratch/mod-v155.txt').strip() + '\n'
bundle_js = base_js[:idx_js].rstrip() + '\n\n' + mod
write('js/bundle-v155.js', bundle_js)
print('js bytes', len(bundle_js.encode('utf-8')))
