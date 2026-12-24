import io, re
t = io.open(r'D:\projects\ovo\js\bundle-v165-src.js', 'rb').read().decode('utf-8')
# collect feature file headers
for m in re.finditer(r'/\* =+ js/features/([a-z0-9\-]+)\.js', t):
    print(m.group(1), m.start())
