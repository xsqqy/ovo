import io, sys
p = r'D:\projects\ovo\js\bundle-v164-src.js'
t = io.open(p, 'rb').read().decode('utf-8')

def rep(old, new, n=1):
    global t
    c = t.count(old)
    assert c == n, (c, old[:60])
    t = t.replace(old, new)

# 1) 引用头像：降低轮询频率 + 后台跳过
rep("""    setInterval(function () {
        if (document.querySelector('.reply-indicator-avatar')) fixQuoteAvatars();
    }, 1500);""",
"""    setInterval(function () {
        if (document.hidden) return;
        if (document.querySelector('.reply-indicator-avatar:not(:has(img))')) fixQuoteAvatars();
    }, 4000);""")

# 2) 等我说完开关同步：2.5s -> 5s
rep("setInterval(sync, 2500);", "setInterval(sync, 5000);")

# 3) 暗黑强制层重绘：2.5s -> 8s 且后台跳过
rep("setInterval(function () { if (document.documentElement.getAttribute('data-theme') === 'dark') paint(); }, 2500);",
    "setInterval(function () { if (document.hidden) return; if (document.documentElement.getAttribute('data-theme') === 'dark') paint(); }, 8000);")

# 4) 头像库入口注入扫描：1.5s -> 4s 且后台跳过
rep("""            window.__anEntryTimer = setInterval(function () {
                injectSwapEntry();
                tickAvatarRequests();
            }, 1500);""",
"""            window.__anEntryTimer = setInterval(function () {
                if (document.hidden) return;
                injectSwapEntry();
                tickAvatarRequests();
            }, 4000);""")

# 5) MapApp 头像轮询：3s -> 9s
rep("""            _avatarCheckTimer = setInterval(function () {
                if (!isVisible) { clearInterval(_avatarCheckTimer); return; }
                loadAvatars();
            }, 3000);""",
"""            _avatarCheckTimer = setInterval(function () {
                if (!isVisible) { clearInterval(_avatarCheckTimer); return; }
                if (document.hidden) return;
                loadAvatars();
            }, 9000);""")

# 6) 撤回认领扫描：5s -> 10s
rep("setInterval(scan, 5000);", "setInterval(scan, 10000);")

io.open(p, 'wb').write(t.encode('utf-8'))
print('js patched', len(t))
