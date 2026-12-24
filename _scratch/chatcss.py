import io, re
c = io.open(r'D:\projects\ovo\css\bundle-v164-src.css', 'rb').read().decode('utf-8')
for sel in ['.message {', '.message-wrapper', '.messages', '#chat-container', '.home-nav-bar', '.header {']:
    i = c.find(sel)
    if i < 0:
        print('MISS', sel); continue
    print('===', sel, i)
    print(c[i:i+420])
