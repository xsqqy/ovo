import io, re
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8')
ids = re.findall(r'<div[^>]+id="([a-z0-9\-]+-(?:app|container|page))"', t)
print(sorted(set(ids)))
