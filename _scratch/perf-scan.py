import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v163.js', 'rb').read().decode('utf-8')
print('size', len(t))
for k in ['setInterval', 'setTimeout', 'requestAnimationFrame', 'MutationObserver', 'innerHTML', 'localStorage', 'localforage.getItem']:
    print(k, len(re.findall(k, t)))
print('scroll', len(re.findall(r"addEventListener\(\s*'scroll'", t)))
print('resize', len(re.findall(r"addEventListener\(\s*'resize'", t)))
