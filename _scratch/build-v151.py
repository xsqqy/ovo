# -*- coding: utf-8 -*-
import re, io, sys

ROOT = r'D:\projects\ovo'
css150 = ROOT + r'\css\bundle-v150.css'
css151 = ROOT + r'\css\v151.css'
js150 = ROOT + r'\js\bundle-v150.js'
js151 = ROOT + r'\js\bundle-v151.js'
cssOut = ROOT + r'\css\bundle-v151.css'

# ---------- CSS ----------
base = open(css150, 'rb').read().decode('utf-8')
add = open(css151, 'rb').read().decode('utf-8')
out = base
if not out.endswith('\n'):
    out += '\n'
out += '\n/* ================= v151 覆盖层 ================= */\n' + add
open(cssOut, 'wb').write(out.encode('utf-8'))
print('css written', len(out))

# ---------- JS ----------
text = open(js150, 'rb').read().decode('utf-8')
crlf = '\r\n' in text

def rep(pattern, repl, label, count=1):
    global text
    m = re.findall(pattern, text)
    if len(m) != count:
        print('WARN[%s] matches=%d expected=%d' % (label, len(m), count))
    new, n = pattern.subn(lambda _m: repl, text, count=count)
    if n != count:
        raise SystemExit('FAIL %s: replaced %d' % (label, n))
    text = new

NL = '\r\n' if crlf else '\n'

# A. 引用预览：去掉 6 字省略
pA = re.compile(
    r'[ \t]*/\* v150：引用名称完整显示；消息压成单行，超过 6 个字直接省略 \*/'
    r'\r?\n[ \t]*const replyPreviewChars = Array\.from\([^\n]*\);'
    r'\r?\n[ \t]*const replyPreview = replyPreviewChars\.length > 6[^\n]*;'
)
replA = (
    '        /* v151：名称完整；消息原样输出（换行压成空格），超出由容器直接裁切，不加省略号 */' + NL +
    "        const replyPreview = String(repliedText == null ? '' : repliedText).replace(/[\\r\\n\\t]+/g, ' ').replace(/\\s+/g, ' ').trim();"
)
rep(pA, replA, 'replyPreview')

# B. 新增 topBar 变量
pB = re.compile(r'    var active = false;\r?\n    var selected = Object\.create\(null\);\r?\n    var bar = null;\r?\n    var container = null;')
replB = (
    '    var active = false;' + NL +
    '    var selected = Object.create(null);' + NL +
    '    var bar = null;' + NL +
    '    var topBar = null;' + NL +
    '    var container = null;'
)
rep(pB, replB, 'topBarVar')

# C. updateBar
pC = re.compile(
    r'    function updateBar\(\) \{\r?\n'
    r'        if \(!bar\) return;\r?\n'
    r'        var n = selectedIds\(\)\.length;\r?\n'
    r'        var count = bar\.querySelector\(\'\.batch-delete-count\'\);\r?\n'
    r'        var del = bar\.querySelector\(\'\.batch-delete-confirm\'\);\r?\n'
    r'        if \(count\) count\.textContent = n \? \(\'已选 \' \+ n \+ \' 条\'\) : \'选择消息\';\r?\n'
    r'        if \(del\) \{\r?\n'
    r'            del\.textContent = n \? \(\'删除 \' \+ n\) : \'删除\';\r?\n'
    r'            del\.disabled = n === 0;\r?\n'
    r'            del\.classList\.toggle\(\'is-disabled\', n === 0\);\r?\n'
    r'        \}\r?\n'
    r'    \}'
)
replC = NL.join([
    '    function updateBar() {',
    '        var n = selectedIds().length;',
    '        if (topBar) {',
    "            var t = topBar.querySelector('.batch-delete-top-title');",
    "            if (t) t.textContent = '已选择 ' + n + ' 条消息';",
    '        }',
    '        if (!bar) return;',
    "        var del = bar.querySelector('.batch-delete-confirm');",
    '        if (del) {',
    "            del.textContent = '删除';",
    '            del.disabled = n === 0;',
    "            del.classList.toggle('is-disabled', n === 0);",
    '        }',
    '    }'
])
rep(pC, replC, 'updateBar')

# D. showBars（原 showBar）
pD = re.compile(
    r'    function showBar\(\) \{\r?\n'
    r'        if \(bar\) return;\r?\n'
    r'        bar = document\.createElement\(\'div\'\);\r?\n'
    r'        bar\.className = \'batch-delete-actions\';\r?\n'
    r'        bar\.innerHTML =\r?\n'
    r'            \'<span class="batch-delete-count">选择消息</span>\' \+\r?\n'
    r'            \'<button type="button" class="batch-delete-cancel">取消</button>\' \+\r?\n'
    r'            \'<button type="button" class="batch-delete-confirm is-disabled" disabled>删除</button>\';\r?\n'
    r'        document\.body\.appendChild\(bar\);'
)
replD = NL.join([
    '    function showBar() {',
    '        if (bar) return;',
    "        /* v151：顶部整宽计数条 */",
    '        topBar = document.createElement(\'div\');',
    "        topBar.className = 'batch-delete-top';",
    "        topBar.innerHTML = '<span class=\"batch-delete-top-title\">已选择 0 条消息</span>';",
    '        document.body.appendChild(topBar);',
    "        /* v151：底部整宽操作条，左取消 / 右删除 */",
    '        bar = document.createElement(\'div\');',
    "        bar.className = 'batch-delete-actions';",
    '        bar.innerHTML =',
    "            '<button type=\"button\" class=\"batch-delete-cancel\">取消</button>' +",
    "            '<button type=\"button\" class=\"batch-delete-confirm is-disabled\" disabled>删除</button>';",
    '        document.body.appendChild(bar);'
])
rep(pD, replD, 'showBar')

# E. hideBar 同步清掉顶条
pE = re.compile(
    r'    function hideBar\(\) \{\r?\n'
    r'        if \(bar && bar\.parentNode\) bar\.parentNode\.removeChild\(bar\);\r?\n'
    r'        bar = null;\r?\n'
    r'    \}'
)
replE = NL.join([
    '    function hideBar() {',
    '        if (bar && bar.parentNode) bar.parentNode.removeChild(bar);',
    '        bar = null;',
    '        if (topBar && topBar.parentNode) topBar.parentNode.removeChild(topBar);',
    '        topBar = null;',
    '    }'
])
rep(pE, replE, 'hideBar')

open(js151, 'wb').write(text.encode('utf-8'))
print('js written', len(text), 'crlf', crlf)
