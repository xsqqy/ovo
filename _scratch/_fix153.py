import io
p = r'D:\projects\ovo\_scratch\build-v153.py'
t = io.open(p, 'rb').read().decode('utf-8')
t = t.replace("    js += MOD.replace('\\n', '\\r\\n')", "    js += MOD.lstrip('\\n')")
t = t.replace("write(JS_OUT, js)", "write(JS_OUT, js.replace('\\n', '\\r\\n'))")
t = t.replace("html = read(HTML)", "html = read(HTML).replace('\\r\\n', '\\n')")
t = t.replace("write(HTML, html)", "write(HTML, html.replace('\\n', '\\r\\n'))")
io.open(p, 'wb').write(t.encode('utf-8'))
print('script updated')
