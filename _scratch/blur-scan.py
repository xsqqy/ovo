import io, re
c = io.open(r'D:\projects\ovo\css\bundle-v164-src.css', 'rb').read().decode('utf-8')
# find selector blocks containing backdrop-filter
blocks = re.findall(r'([^{}]{1,180})\{([^{}]*backdrop-filter[^{}]*)\}', c)
print(len(blocks))
seen = []
for sel, body in blocks:
    s = sel.strip().replace('\n', ' ')
    if len(s) > 120: s = s[:120]
    seen.append(s)
for s in seen[:60]:
    print('SEL', s)
