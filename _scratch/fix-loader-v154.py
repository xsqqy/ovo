import io
p = r'D:\projects\ovo\index.html'
t = io.open(p, 'rb').read().decode('utf-8')
t = t.replace('var files = ["js/bundle-v153.js"];', 'var files = ["js/bundle-v154.js"];')
t = t.replace("el.src = f + '?v=20261223v153h';", "el.src = f + '?v=20261223v154a';")
t = t.replace("el.src = f + '?v=20261223v153g';", "el.src = f + '?v=20261223v154a';")
io.open(p, 'wb').write(t.encode('utf-8'))
print('loader switched', t.count('bundle-v154.js'), t.count('20261223v154a'))
