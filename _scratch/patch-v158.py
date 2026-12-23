import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

js = read('js/bundle-v157.js')

def rep(old, new, tag):
    global js
    assert js.count(old) == 1, tag + ' count=' + str(js.count(old))
    js = js.replace(old, new)

# ---------- 1) 同名预设：询问是否覆盖 ----------
rep(
    "    /* ---------------- 气泡 CSS 预设 ---------------- */",
    """    /* v158：同名预设保存时给「覆盖 / 另存副本」的选择，不再默默堆重复项 */
    function saveOrOverwrite(list, name, css, onDone) {
        var same = list.filter(function (x) { return x && x.name === name && !x.builtin; })[0];
        if (same) {
            var ok = window.confirm('已存在同名预设「' + name + '」。\\n确定 = 覆盖它，取消 = 另存为副本。');
            if (ok) {
                same.css = css;
                same.time = stamp();
                onDone(name, true);
                return;
            }
            var copyName = name + ' 副本';
            var n = 2;
            while (list.filter(function (x) { return x && x.name === copyName; }).length) {
                copyName = name + ' 副本 ' + n;
                n++;
            }
            list.push({ id: uid(), name: copyName, time: stamp(), css: css });
            onDone(copyName, false);
            return;
        }
        list.push({ id: uid(), name: name, time: stamp(), css: css });
        onDone(name, false);
    }

    /* ---------------- 气泡 CSS 预设 ---------------- */""",
    'overwrite helper')

rep(
    """        bubbleItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        refreshBubble();
        var drawer = $('bubble-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存气泡预设「' + name + '」', 'success');""",
    """        saveOrOverwrite(bubbleItems(), name, css, function (finalName, replaced) {
            persist();
            if (nameEl) nameEl.value = '';
            refreshBubble();
            var drawer = $('bubble-preset-drawer');
            if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
            toast((replaced ? '已覆盖气泡预设「' : '已保存气泡预设「') + finalName + '」', 'success');
        });""",
    'bubble save')

rep(
    """        chatItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        var bar = $('chat-ui-name-bar');
        if (bar) bar.classList.remove('is-open');
        refreshChat();
        var drawer = $('chat-ui-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存聊天界面预设「' + name + '」', 'success');""",
    """        saveOrOverwrite(chatItems(), name, css, function (finalName, replaced) {
            persist();
            if (nameEl) nameEl.value = '';
            var bar = $('chat-ui-name-bar');
            if (bar) bar.classList.remove('is-open');
            refreshChat();
            var drawer = $('chat-ui-preset-drawer');
            if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
            toast((replaced ? '已覆盖聊天界面预设「' : '已保存聊天界面预设「') + finalName + '」', 'success');
        });""",
    'chat save')

rep(
    """        globalItems().push({ id: uid(), name: name, time: stamp(), css: css });
        persist();
        if (nameEl) nameEl.value = '';
        var bar = $('global-css-name-bar');
        if (bar) bar.classList.remove('is-open');
        refreshGlobal();
        var drawer = $('global-css-preset-drawer');
        if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
        toast('已保存全局预设「' + name + '」', 'success');""",
    """        saveOrOverwrite(globalItems(), name, css, function (finalName, replaced) {
            persist();
            if (nameEl) nameEl.value = '';
            var bar = $('global-css-name-bar');
            if (bar) bar.classList.remove('is-open');
            refreshGlobal();
            var drawer = $('global-css-preset-drawer');
            if (drawer && !drawer.classList.contains('is-open')) toggleDrawer(drawer);
            toast((replaced ? '已覆盖全局预设「' : '已保存全局预设「') + finalName + '」', 'success');
        });""",
    'global save')

# ---------- 2) 下架两个内置聊天界面预设 ----------
rep(
    """    var CHAT_BUILTIN_REV = 2;""",
    """    var CHAT_BUILTIN_REV = 3;""",
    'builtin rev')

rep(
    """    var CHAT_BUILTINS = [
        { id: 'pbuiltin-old-card', name: '经典字卡（旧版）', time: '内置 · 点「应用」启用', builtin: true, css: OLD_CARD_CSS },
        { id: 'pbuiltin-wechat', name: '仿微信', time: '内置 · 不默认生效，点「应用」后使用', builtin: true, css: WECHAT_CSS }
    ];""",
    """    /* v158：两个内置美化（经典字卡 / 仿微信）已下架，只清理列表，不动用户自己写的预设和已应用的 CSS */
    var CHAT_BUILTINS = [];
    var CHAT_BUILTIN_PURGE_IDS = ['pbuiltin-old-card', 'pbuiltin-wechat'];""",
    'builtins empty')

rep(
    """        var revStale = !s || s.__chatBuiltinRev !== CHAT_BUILTIN_REV;
        var changed = false;""",
    """        var revStale = !s || s.__chatBuiltinRev !== CHAT_BUILTIN_REV;
        var changed = false;
        /* v158：把库里遗留的内置预设整条清掉（含旧缓存里的 builtin 标记项） */
        for (var pi = list.length - 1; pi >= 0; pi--) {
            var px = list[pi];
            if (px && (px.builtin || CHAT_BUILTIN_PURGE_IDS.indexOf(px.id) >= 0)) {
                list.splice(pi, 1);
                changed = true;
            }
        }""",
    'builtin purge')

# ---------- 3) 主题编辑器返回键：顶栏左侧也算返回 ----------
rep(
    """        mask.querySelector('.vte-backbtn').addEventListener('click', close);""",
    """        mask.querySelector('.vte-backbtn').addEventListener('click', close);
        /* v158：返回键扩大命中后，顶栏左半区整块也算返回，避免边缘点不中 */
        mask.querySelector('.vte-topbar').addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('.vte-backbtn')) return;
            var back = mask.querySelector('.vte-backbtn');
            if (!back) return;
            var br = back.getBoundingClientRect();
            if (e.clientX <= br.right + 14) close();
        });""",
    'vte topbar back')

write('js/bundle-v158.js', js)
print('js v158 written', len(js.encode('utf-8')))
