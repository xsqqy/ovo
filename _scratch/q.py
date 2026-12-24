import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v162.js', 'rb').read().decode('utf-8')
print(t.count('__ovoAddMessage'))
for m in list(re.finditer('__ovoAddMessage', t)):
    i = m.start()
    print('---', i, t[max(0, i-160):i+120].replace('\n',' | '))
