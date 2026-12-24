import io, re, os
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8').replace('\r\n', '\n')
print('v160 refs:', t.count('bundle-v160'), 'v161 refs:', t.count('bundle-v161'))
print('drawer 字卡:', t.count('>字卡<'), '占卜:', t.count('>占卜<'), '退出:', t.count('>退出<'))
for f in ['js/bundle-v161.js', 'css/bundle-v161.css']:
    p = os.path.join(r'D:\projects\ovo', f)
    print(f, os.path.getsize(p))
