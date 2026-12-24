import io, re
t = io.open(r'D:\projects\ovo\index.html', 'rb').read().decode('utf-8')

def seg(id_):
    i = t.find('id="%s"' % id_)
    if i < 0: return ''
    # cut at next major container start roughly 4000 chars
    return t[i:i+5000]

def text(s):
    s = re.sub(r'<(script|style)[\s\S]*?</\1>', ' ', s)
    s = re.sub(r'<[^>]+>', '|', s)
    s = re.sub(r'\|+', '|', s)
    return s

for id_ in ['shop-container', 'pet-container', 'moments-container', 'ta-phone-container', 'timeline-container']:
    print('#####', id_)
    print(text(seg(id_))[:1500])
    print()
