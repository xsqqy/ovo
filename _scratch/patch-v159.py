import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, t):
    io.open(ROOT + '\\' + p, 'wb').write(t.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

js = read('js/bundle-v158.js')
assert js.count('function oqApplyWidgetStyle') == 1

OLD_STYLE = """    function oqApplyWidgetStyle(w, inner) {
        if (!w || !inner) return;
        const card = inner.querySelector('.home-widget-card') || inner.firstElementChild;
        if (!card) return;
        if (w.textColor) {
            card.style.setProperty('color', w.textColor, 'important');
            Array.prototype.slice.call(card.querySelectorAll('input, textarea')).forEach(function (el) {
                el.style.setProperty('color', w.textColor, 'important');
            });
        }
        if (w.bg) {
            card.style.setProperty('background', w.bg, 'important');
            if (w.bg === 'transparent') card.style.setProperty('box-shadow', 'none', 'important');
        }
    }
"""

NEW_STYLE = """    /* v159：只给「真的带文字」的节点上色，不碰照片与 SVG 线条 */
    function oqWidgetTextEls(card) {
        const out = [];
        Array.prototype.slice.call(card.querySelectorAll('*')).forEach(function (el) {
            if (el.closest('svg')) return;
            const kids = el.childNodes;
            for (let i = 0; i < kids.length; i++) {
                if (kids[i].nodeType === 3 && kids[i].textContent && kids[i].textContent.trim()) {
                    out.push(el);
                    return;
                }
            }
        });
        return out;
    }

    function oqNum01(v, dflt) {
        const n = parseFloat(v);
        return (isFinite(n) && n >= 0 && n <= 1) ? n : dflt;
    }

    function oqApplyWidgetStyle(w, inner) {
        if (!w || !inner) return;
        const card = inner.querySelector('.home-widget-card') || inner.firstElementChild;
        if (!card) return;

        const textEls = oqWidgetTextEls(card).concat(Array.prototype.slice.call(card.querySelectorAll('input, textarea')));
        if (w.textColor) {
            card.style.setProperty('color', w.textColor, 'important');
            textEls.forEach(function (el) { el.style.setProperty('color', w.textColor, 'important'); });
        } else {
            card.style.removeProperty('color');
            textEls.forEach(function (el) { el.style.removeProperty('color'); });
        }

        if (w.bg) {
            card.style.setProperty('background', w.bg, 'important');
            if (w.bg === 'transparent') card.style.setProperty('box-shadow', 'none', 'important');
        } else {
            card.style.removeProperty('background');
            card.style.removeProperty('box-shadow');
        }

        /* v159：自定义背景图放在独立层，文字永远盖在图上，透明度只作用于图 */
        if (w.bgImage) {
            card.classList.add('oq-w-bgimg');
            card.style.setProperty('--oq-w-bgimg', 'url("' + w.bgImage + '")');
            card.style.setProperty('--oq-w-bgimg-op', String(oqNum01(w.bgImageOpacity, 1)));
        } else {
            card.classList.remove('oq-w-bgimg');
            card.style.removeProperty('--oq-w-bgimg');
            card.style.removeProperty('--oq-w-bgimg-op');
        }

        /* 照片组件：透明度直接压在照片上 */
        if (w.type === 'photo' || w.type === 'photo2' || w.type === 'photo3') {
            const img = card.querySelector('img');
            if (img) img.style.opacity = String(oqNum01(w.photoOpacity, 1));
        }
    }
"""

assert js.count(OLD_STYLE) == 1
js = js.replace(OLD_STYLE, NEW_STYLE)

# 编辑角标：除资料卡外都开放
js = js.replace("""        if (w.type === 'note' || w.type === 'countdown') {
            const edit = document.createElement('button');""",
"""        /* v159：除资料卡外，所有组件都能改样式（文字颜色 / 背景图 / 透明度） */
        if (w.type !== 'hero') {
            const edit = document.createElement('button');""", 1)

start = js.find('    function oqOpenWidgetEditor(w) {')
end = js.find('    function oqCloseWidgetEditor() {')
assert start > 0 and end > start
NEW_EDITOR = """    /* v159：组件样式面板 —— 文字颜色 / 背景色 / 自定义背景图 / 透明度 */
    function oqReadWidgetBg(file, cb) {
        const reader = new FileReader();
        reader.onload = function (ev) {
            const dataUrl = String(ev.target.result || '');
            const img = new Image();
            img.onload = function () {
                try {
                    const max = 1000;
                    const w0 = img.naturalWidth || img.width;
                    const h0 = img.naturalHeight || img.height;
                    const scale = Math.min(1, max / Math.max(w0, h0));
                    const cw = Math.max(1, Math.round(w0 * scale));
                    const ch = Math.max(1, Math.round(h0 * scale));
                    const cv = document.createElement('canvas');
                    cv.width = cw;
                    cv.height = ch;
                    cv.getContext('2d').drawImage(img, 0, 0, cw, ch);
                    cb(cv.toDataURL('image/jpeg', 0.85));
                } catch (e) { cb(dataUrl); }
            };
            img.onerror = function () { cb(dataUrl); };
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    }

    function oqOpenWidgetEditor(w) {
        if (!w) return;
        const isPhoto = (w.type === 'photo' || w.type === 'photo2' || w.type === 'photo3');
        let mask = document.getElementById('oq-wedit-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'oq-wedit-mask';
            mask.className = 'oq-wedit-mask';
            mask.innerHTML =
                '<div class="oq-wedit-card">' +
                '<div class="oq-wedit-head"><span>组件样式</span><button type="button" class="oq-wedit-close">完成</button></div>' +
                '<div class="oq-wedit-label">文字颜色</div>' +
                '<div class="oq-wedit-row"><input type="color" class="oq-wedit-color"><span class="oq-wedit-colorval"></span><button type="button" class="oq-wedit-colorreset">默认</button></div>' +
                '<div class="oq-wedit-sec-bg">' +
                '<div class="oq-wedit-label">背景</div>' +
                '<div class="oq-wedit-bgs"></div>' +
                '</div>' +
                '<div class="oq-wedit-sec-img">' +
                '<div class="oq-wedit-label">背景图片</div>' +
                '<div class="oq-wedit-row"><button type="button" class="oq-wedit-imgbtn">上传图片</button><button type="button" class="oq-wedit-imgclear">移除</button></div>' +
                '</div>' +
                '<div class="oq-wedit-label oq-wedit-label-op">背景图透明度 <em class="oq-wedit-opval">100%</em></div>' +
                '<input type="range" class="oq-wedit-op" min="0" max="100" step="1" value="100">' +
                '<div class="oq-wedit-hint">图片铺满整个组件，文字与图标始终盖在图片上面；调的是图片本身的不透明度。</div>' +
                '<div class="oq-wedit-foot"><button type="button" class="oq-wedit-reset">恢复默认</button></div>' +
                '</div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) oqCloseWidgetEditor(); });
            mask.querySelector('.oq-wedit-close').addEventListener('click', oqCloseWidgetEditor);
        }
        mask.dataset.widget = w.id;

        function cur() {
            return deskWidgets.filter(function (x) { return x.id === mask.dataset.widget; })[0] || null;
        }

        /* 照片组件没有「背景图」这一层，标题换成照片透明度 */
        Array.prototype.slice.call(mask.querySelectorAll('.oq-wedit-sec-bg, .oq-wedit-sec-img')).forEach(function (el) {
            el.style.display = isPhoto ? 'none' : '';
        });
        const opLabel = mask.querySelector('.oq-wedit-label-op');
        if (opLabel && opLabel.firstChild) opLabel.firstChild.textContent = isPhoto ? '照片透明度 ' : '背景图透明度 ';

        const color = mask.querySelector('.oq-wedit-color');
        const colorVal = mask.querySelector('.oq-wedit-colorval');
        color.value = w.textColor || '#333333';
        colorVal.textContent = w.textColor || '默认';
        color.oninput = function () {
            const c = cur();
            if (!c) return;
            c.textColor = color.value;
            colorVal.textContent = color.value;
            oqRefreshWidget(c);
        };
        mask.querySelector('.oq-wedit-colorreset').onclick = function () {
            const c = cur();
            if (!c) return;
            delete c.textColor;
            colorVal.textContent = '默认';
            oqRefreshWidget(c);
        };

        const bgs = mask.querySelector('.oq-wedit-bgs');
        bgs.innerHTML = '';
        OQ_W_BGS.forEach(function (b) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'oq-wedit-bg' + ((w.bg || '') === b.id ? ' is-on' : '');
            btn.textContent = b.name;
            if (b.css) btn.style.background = b.css;
            btn.addEventListener('click', function () {
                const c = cur();
                if (!c) return;
                if (b.id) c.bg = b.css; else delete c.bg;
                Array.prototype.slice.call(bgs.querySelectorAll('.oq-wedit-bg')).forEach(function (n) { n.classList.remove('is-on'); });
                btn.classList.add('is-on');
                oqRefreshWidget(c);
            });
            bgs.appendChild(btn);
        });

        const op = mask.querySelector('.oq-wedit-op');
        const opVal = mask.querySelector('.oq-wedit-opval');
        const startOp = isPhoto ? oqNum01(w.photoOpacity, 1) : oqNum01(w.bgImageOpacity, 1);
        op.value = String(Math.round(startOp * 100));
        opVal.textContent = Math.round(startOp * 100) + '%';
        op.oninput = function () {
            const c = cur();
            if (!c) return;
            const v = parseFloat(op.value) / 100;
            if (isPhoto) c.photoOpacity = v; else c.bgImageOpacity = v;
            opVal.textContent = op.value + '%';
            oqRefreshWidget(c);
        };

        const imgBtn = mask.querySelector('.oq-wedit-imgbtn');
        const imgClear = mask.querySelector('.oq-wedit-imgclear');
        if (imgClear) imgClear.disabled = !w.bgImage;
        if (imgBtn) imgBtn.onclick = function () {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = 'image/*';
            inp.style.display = 'none';
            inp.onchange = function () {
                const f = inp.files && inp.files[0];
                if (!f) return;
                oqReadWidgetBg(f, function (dataUrl) {
                    const c = cur();
                    if (!c) return;
                    c.bgImage = dataUrl;
                    if (typeof c.bgImageOpacity !== 'number') c.bgImageOpacity = 1;
                    oqRefreshWidget(c);
                    if (imgClear) imgClear.disabled = false;
                });
            };
            document.body.appendChild(inp);
            inp.click();
            setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 5000);
        };
        if (imgClear) imgClear.onclick = function () {
            const c = cur();
            if (!c) return;
            delete c.bgImage;
            oqRefreshWidget(c);
            imgClear.disabled = true;
        };

        mask.querySelector('.oq-wedit-reset').onclick = function () {
            const c = cur();
            if (!c) return;
            delete c.textColor;
            delete c.bg;
            delete c.bgImage;
            delete c.photoOpacity;
            saveDeskState();
            renderDesk();
            oqOpenWidgetEditor(c);
        };
        mask.style.display = 'flex';
        requestAnimationFrame(function () { mask.classList.add('show'); });
    }

"""
js = js[:start] + NEW_EDITOR + js[end:]

write('js/bundle-v159.js', js)
print('js v159 written', len(js.encode('utf-8')))
