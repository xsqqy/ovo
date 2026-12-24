import io
p = r'D:\projects\ovo\js\bundle-v166-src.js'
t = io.open(p, 'rb').read().decode('utf-8')

anchor = """        +     '<div class="dm-row-item" id="open-credits-row" style="cursor:pointer">'"""
assert t.count(anchor) == 1, t.count(anchor)

new = """        +     '<div class="dm-row-item" id="open-manual-row" style="cursor:pointer" onclick="window.open(&quot;guide.html&quot;,&quot;_blank&quot;)">'
        +       '<div class="dm-row-icon blue"><i class="fas fa-book"></i></div>'
        +       '<div class="dm-row-info"><div class="dm-row-title">使用手册</div><div class="dm-row-desc">主屏幕添加、每个 App 用法、Cloudflare 配置</div></div>'
        +       '<button class="dm-nav-btn"><i class="fas fa-chevron-right"></i></button>'
        +     '</div>'
""" + anchor

t = t.replace(anchor, new)
io.open(p, 'wb').write(t.encode('utf-8'))
print('patched', len(t))
