/* ============================================================
   avatar-note.js —— 头像更换 / 备注更换（v106）
   - 聊天设置入口 → 两个独立整屏页（英文 Back）
   - 双方头像库 / 备注库（批量上传、分页、删除态、搜索、编辑）
   - 更换轨迹（头像小图 + 连接线 + 打分）
   - 概率引擎：自主更换 / 代为更换 / 打分 / 随机裁剪
   - 聊天内「头像更换」申请卡（ins 风，对方按概率同意/拒绝）
   - 到期判定 & 关闭网站后补算（记录 nextDue 时间戳）
   ============================================================ */
(function () {
    'use strict';
    if (window.__anBooted) return;
    window.__anBooted = true;

    var K = {
        peer: 'ovo_av_lib_peer',
        me: 'ovo_av_lib_me',
        cfg: 'ovo_av_cfg',
        log: 'ovo_av_log',
        notes: 'ovo_note_lib',
        ncfg: 'ovo_note_cfg',
        nlog: 'ovo_note_log',
        curNote: 'ovo_note_current',
        due: 'ovo_an_next_due'
    };

    var DEF_AV = { time: 0 };
    var DEF_CFG = {
        peerSelf: false, peerForMe: false, peerRate: false, peerCrop: false,
        pSelf: 20, pForMe: 20, pRate: 20, pCrop: 20
    };
    var DEF_NCFG = { self: false, rate: false, pSelf: 20, pRate: 20 };
    var RATES = ['踩', '差', '不喜欢', '一般', '喜欢', '超级喜欢'];
    var PAGE_SIZE = 20;

    function read(key, def) {
        try {
            var raw = AppStore.getItem(key);
            if (!raw) return def;
            var v = JSON.parse(raw);
            return v == null ? def : v;
        } catch (e) { return def; }
    }
    function write(key, val) {
        try { AppStore.setItem(key, JSON.stringify(val)); } catch (e) { }
    }
    function cfg() {
        var c = read(K.cfg, null) || {};
        return Object.assign({}, DEF_CFG, c);
    }
    function ncfg() {
        var c = read(K.ncfg, null) || {};
        return Object.assign({}, DEF_NCFG, c);
    }
    function saveCfg(c) { write(K.cfg, c); }
    function saveNCfg(c) { write(K.ncfg, c); }
    function lib(whose) { return read(whose === 'peer' ? K.peer : K.me, []) || []; }
    function setLib(whose, list) { write(whose === 'peer' ? K.peer : K.me, list); }
    function notes() { return read(K.notes, []) || []; }
    function setNotes(list) { write(K.notes, list); }
    function alog() { return read(K.log, []) || []; }
    function nlog() { return read(K.nlog, []) || []; }
    function pushLog(arr, entry) {
        arr.unshift(entry);
        if (arr.length > 300) arr.length = 300;
        return arr;
    }
    function partnerName() {
        try { return (window.settings && window.settings.partnerName) || '梦角'; } catch (e) { return '梦角'; }
    }
    function myName() {
        try { return (window.settings && window.settings.myName) || '我'; } catch (e) { return '我'; }
    }
    function peerAvatar() {
        try {
            var el = document.getElementById('avatar-partner');
            if (el && el.src) return el.src;
        } catch (e) { }
        return 'assets/avatar-partner.jpg';
    }
    function meAvatar() {
        try {
            var el = document.getElementById('avatar-me');
            if (el && el.src) return el.src;
        } catch (e) { }
        return 'assets/avatar-me.jpg';
    }
    function hhmm(ts) {
        var d = new Date(ts || Date.now());
        var h = d.getHours(), m = d.getMinutes();
        var period = h < 6 ? '凌晨' : (h < 12 ? '上午' : (h < 18 ? '下午' : '晚上'));
        var hh = h;
        if (period === '下午') hh = h - 12;
        if (period === '晚上') hh = h - 12;
        if (hh === 0) hh = 12;
        return period + hh + ':' + (m < 10 ? '0' + m : m);
    }
    function toast(msg, type) {
        try {
            if (typeof showNotification === 'function') showNotification(msg, type || 'success', 1800);
        } catch (e) { }
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    function nextNo(list) {
        var max = 0;
        list.forEach(function (x) { if (x && x.no > max) max = x.no; });
        return max + 1;
    }
    function compress(file, side) {
        side = side || 160;
        return new Promise(function (resolve) {
            var fr = new FileReader();
            fr.onload = function (ev) {
                var img = new Image();
                img.onload = function () {
                    var w = img.width, h = img.height;
                    if (Math.max(w, h) > side) {
                        var k = side / Math.max(w, h);
                        w = Math.round(w * k); h = Math.round(h * k);
                    }
                    try {
                        var cv = document.createElement('canvas');
                        cv.width = w; cv.height = h;
                        var ctx = cv.getContext('2d');
                        var s = Math.min(img.width, img.height);
                        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, w, h);
                        resolve(cv.toDataURL('image/jpeg', 0.82));
                    } catch (e) { resolve(ev.target.result); }
                };
                img.onerror = function () { resolve(ev.target.result); };
                img.src = ev.target.result;
            };
            fr.onerror = function () { resolve(''); };
            fr.readAsDataURL(file);
        });
    }

    /* ================= 页面骨架 ================= */
    var avPage = null, notePage = null;

    function buildPage(id, title, backFn) {
        var p = document.createElement('div');
        p.className = 'an-page';
        p.id = id;
        p.innerHTML =
            '<div class="an-top"><button type="button" class="an-back">Back</button>' +
            '<div class="an-title">' + title + '</div><span class="an-top-space"></span></div>' +
            '<div class="an-scroll"></div>';
        p.querySelector('.an-back').addEventListener('click', backFn);
        document.body.appendChild(p);
        return p;
    }

    function rowHTML(ico, title, sub) {
        return '<span class="an-row-ico"><i class="' + ico + '"></i></span>' +
            '<span class="an-row-main"><b>' + title + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</span>' +
            '<i class="fas fa-chevron-right an-row-arrow"></i>';
    }

    function buildToggleRow(label, desc, on, onChange) {
        var row = document.createElement('div');
        row.className = 'an-toggle';
        row.innerHTML = '<span class="an-toggle-info"><b>' + label + '</b><em>' + desc + '</em></span>' +
            '<span class="an-sw' + (on ? ' on' : '') + '"><i></i></span>';
        row.addEventListener('click', function () {
            var next = !row.querySelector('.an-sw').classList.contains('on');
            row.querySelector('.an-sw').classList.toggle('on', next);
            onChange(next);
        });
        return row;
    }
    function buildRangeRow(label, val, onChange) {
        var row = document.createElement('div');
        row.className = 'an-range';
        row.innerHTML = '<div class="an-range-head"><span>' + label + '</span><b class="an-range-val">' + val + '%</b></div>' +
            '<input type="range" min="0" max="100" step="1" value="' + val + '">';
        var input = row.querySelector('input');
        input.addEventListener('input', function () {
            row.querySelector('.an-range-val').textContent = input.value + '%';
            onChange(Number(input.value));
        });
        return row;
    }

    /* ================= 头像页 ================= */
    function openAvatar() {
        var c = cfg();
        if (!avPage) {
            avPage = buildPage('an-av-page', 'Avatar', closeAvatar);
            var scroll = avPage.querySelector('.an-scroll');
            var sec1 = document.createElement('section');
            sec1.className = 'an-sec';
            sec1.innerHTML = '<div class="an-sec-title">对方权限</div>';
            var defs = [
                ['peerSelf', '允许对方自主更换头像', '对方会自己挑一张换上', c.peerSelf],
                ['peerForMe', '允许对方为你更换头像', '对方直接改你的头像', c.peerForMe],
                ['peerRate', '允许对方给双方头像打分', '踩 / 差 / 不喜欢 / 一般 / 喜欢 / 超级喜欢', c.peerRate],
                ['peerCrop', '允许对方裁剪你的头像', '换完后随机裁一块再用', c.peerCrop]
            ];
            defs.forEach(function (d) {
                sec1.appendChild(buildToggleRow(d[1], d[2], d[3], function (v) {
                    var cc = cfg(); cc[d[0]] = v; saveCfg(cc);
                }));
            });
            scroll.appendChild(sec1);

            var sec2 = document.createElement('section');
            sec2.className = 'an-sec';
            sec2.innerHTML = '<div class="an-sec-title">更换概率</div>';
            sec2.appendChild(buildRangeRow('对方自主更换头像的概率', c.pSelf, function (v) { var cc = cfg(); cc.pSelf = v; saveCfg(cc); }));
            sec2.appendChild(buildRangeRow('对方为你更换头像的概率', c.pForMe, function (v) { var cc = cfg(); cc.pForMe = v; saveCfg(cc); }));
            sec2.appendChild(buildRangeRow('对方给双方头像打分的概率', c.pRate, function (v) { var cc = cfg(); cc.pRate = v; saveCfg(cc); }));
            sec2.appendChild(buildRangeRow('对方裁剪你的头像的概率', c.pCrop, function (v) { var cc = cfg(); cc.pCrop = v; saveCfg(cc); }));
            scroll.appendChild(sec2);

            var sec3 = document.createElement('section');
            sec3.className = 'an-sec';
            sec3.innerHTML = '<div class="an-sec-title">头像区域</div>';
            [['peer', '对方头像库'], ['me', '我方头像库'], ['log', '头像更换轨迹']].forEach(function (it) {
                var row = document.createElement('div');
                row.className = 'an-line';
                row.innerHTML = rowHTML(it[0] === 'log' ? 'fas fa-clock-rotate-left' : 'fas fa-images', it[1], '');
                row.addEventListener('click', function () {
                    if (it[0] === 'log') openAvatarLog();
                    else openAvLibrary(it[0]);
                });
                sec3.appendChild(row);
            });
            scroll.appendChild(sec3);
        }
        avPage.classList.add('show');
        refreshAvatarPage();
    }
    function closeAvatar() { if (avPage) avPage.classList.remove('show'); }
    function refreshAvatarPage() {
        if (!avPage) return;
        var c = cfg();
        var toggles = avPage.querySelectorAll('.an-toggle');
        var order = ['peerSelf', 'peerForMe', 'peerRate', 'peerCrop'];
        toggles.forEach(function (row, i) {
            row.querySelector('.an-sw').classList.toggle('on', !!c[order[i]]);
        });
        var ranges = avPage.querySelectorAll('.an-range input');
        var keys = ['pSelf', 'pForMe', 'pRate', 'pCrop'];
        ranges.forEach(function (inp, i) { inp.value = c[keys[i]]; inp.parentNode.querySelector('.an-range-val').textContent = c[keys[i]] + '%'; });
    }

    /* ================= 备注页 ================= */
    function openNote() {
        var c = ncfg();
        if (!notePage) {
            notePage = buildPage('an-note-page', 'Remark', closeNote);
            var scroll = notePage.querySelector('.an-scroll');
            var sec1 = document.createElement('section');
            sec1.className = 'an-sec';
            sec1.innerHTML = '<div class="an-sec-title">对方权限</div>';
            [['self', '允许对方自主更换备注', '对方会随机换一条备注'], ['rate', '允许对方给备注打分', '0 - 100 分']].forEach(function (d) {
                sec1.appendChild(buildToggleRow(d[1], d[2], c[d[0]], function (v) { var cc = ncfg(); cc[d[0]] = v; saveNCfg(cc); }));
            });
            scroll.appendChild(sec1);

            var sec2 = document.createElement('section');
            sec2.className = 'an-sec';
            sec2.innerHTML = '<div class="an-sec-title">更换概率</div>';
            sec2.appendChild(buildRangeRow('对方自主更换备注的概率', c.pSelf, function (v) { var cc = ncfg(); cc.pSelf = v; saveNCfg(cc); }));
            sec2.appendChild(buildRangeRow('对方给备注打分的概率', c.pRate, function (v) { var cc = ncfg(); cc.pRate = v; saveNCfg(cc); }));
            scroll.appendChild(sec2);

            var sec3 = document.createElement('section');
            sec3.className = 'an-sec';
            sec3.innerHTML = '<div class="an-sec-title">备注区域</div>';
            var cur = document.createElement('div');
            cur.className = 'an-line';
            cur.id = 'an-note-current-line';
            sec3.appendChild(cur);
            var libRow = document.createElement('div');
            libRow.className = 'an-line';
            libRow.innerHTML = '<span class="an-row-ico"><i class="fas fa-book"></i></span><span class="an-row-main"><b>备注库</b><em>批量上传、去重、搜索与编辑</em></span><i class="fas fa-chevron-right an-row-arrow"></i>';
            libRow.addEventListener('click', openNoteLibrary);
            sec3.appendChild(libRow);
            var logRow = document.createElement('div');
            logRow.className = 'an-line';
            logRow.innerHTML = '<span class="an-row-ico"><i class="fas fa-clock-rotate-left"></i></span><span class="an-row-main"><b>备注更换轨迹</b><em>每次更换与打分都会留痕</em></span><i class="fas fa-chevron-right an-row-arrow"></i>';
            logRow.addEventListener('click', openNoteLog);
            sec3.appendChild(logRow);
            scroll.appendChild(sec3);
        }
        notePage.classList.add('show');
        refreshNotePage();
    }
    function closeNote() { if (notePage) notePage.classList.remove('show'); }
    function refreshNotePage() {
        if (!notePage) return;
        var c = ncfg();
        var toggles = notePage.querySelectorAll('.an-toggle');
        toggles.forEach(function (row, i) {
            row.querySelector('.an-sw').classList.toggle('on', !!(c[i === 0 ? 'self' : 'rate']));
        });
        var ranges = notePage.querySelectorAll('.an-range input');
        var keys = ['pSelf', 'pRate'];
        ranges.forEach(function (inp, i) { inp.value = c[keys[i]]; inp.parentNode.querySelector('.an-range-val').textContent = c[keys[i]] + '%'; });
        var cur = document.getElementById('an-note-current-line');
        if (cur) {
            var now = read(K.curNote, '') || '';
            cur.innerHTML = rowHTML('fas fa-tag', '当前备注', now || '未设置');
        }
    }

    /* ================= 通用弹窗 ================= */
    var sheet = null;
    function closeSheet() {
        if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
        sheet = null;
    }
    function openSheet(title, contentEl, footEl) {
        closeSheet();
        sheet = document.createElement('div');
        sheet.className = 'an-modal-mask';
        var card = document.createElement('div');
        card.className = 'an-modal';
        card.innerHTML = '<div class="an-modal-head"><span>' + title + '</span><button type="button" class="an-modal-close">Close</button></div>';
        var body = document.createElement('div');
        body.className = 'an-modal-body';
        body.appendChild(contentEl);
        card.appendChild(body);
        if (footEl) card.appendChild(footEl);
        sheet.appendChild(card);
        sheet.addEventListener('pointerdown', function (e) { if (e.target === sheet) closeSheet(); });
        card.querySelector('.an-modal-close').addEventListener('click', closeSheet);
        document.body.appendChild(sheet);
        return body;
    }

    /* ================= 头像库 ================= */
    var avState = { whose: 'peer', page: 0, delMode: false, selected: {} };

    function openAvLibrary(whose) {
        avState.whose = whose;
        avState.page = 0;
        avState.delMode = false;
        avState.selected = {};
        renderAvSheet();
    }

    function renderAvSheet() {
        var whose = avState.whose;
        var list = lib(whose);
        var pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
        if (avState.page >= pages) avState.page = pages - 1;

        var wrap = document.createElement('div');
        var title = whose === 'peer' ? '对方头像库' : '我方头像库';
        var actions = document.createElement('div');
        actions.className = 'an-modal-actions';
        actions.innerHTML =
            '<button type="button" class="an-btn" data-a="up">上传头像</button>' +
            '<button type="button" class="an-btn" data-a="del">' + (avState.delMode ? '删除选中 ' + Object.keys(avState.selected).length : '删除头像') + '</button>';
        wrap.appendChild(actions);

        var grid = document.createElement('div');
        grid.className = 'an-av-grid';
        var slice = list.slice(avState.page * PAGE_SIZE, avState.page * PAGE_SIZE + PAGE_SIZE);
        if (!slice.length) {
            grid.innerHTML = '<div class="an-empty">还没有头像，先上传吧</div>';
        }
        slice.forEach(function (av) {
            var cell = document.createElement('div');
            cell.className = 'an-av' + (avState.selected[av.id] ? ' sel' : '');
            cell.innerHTML = '<img src="' + av.src + '" alt="">';
            cell.addEventListener('click', function () {
                if (avState.delMode) {
                    if (avState.selected[av.id]) delete avState.selected[av.id];
                    else avState.selected[av.id] = 1;
                    renderAvSheet();
                }
            });
            grid.appendChild(cell);
        });
        wrap.appendChild(grid);

        var pager = document.createElement('div');
        pager.className = 'an-pager';
        pager.innerHTML = '<button type="button" class="an-page-btn" data-p="prev">↑</button>' +
            '<span class="an-page-info">' + (avState.page + 1) + ' / ' + pages + '</span>' +
            '<button type="button" class="an-page-btn" data-p="next">↓</button>';
        wrap.appendChild(pager);

        var body = openSheet(title, wrap);

        actions.querySelector('[data-a="up"]').addEventListener('click', function () { openAvUpload(whose); });
        actions.querySelector('[data-a="del"]').addEventListener('click', function () {
            if (!avState.delMode) {
                avState.delMode = true;
                avState.selected = {};
                renderAvSheet();
                return;
            }
            var ids = Object.keys(avState.selected);
            if (!ids.length) { toast('先点头像选中要删除的', 'info'); return; }
            var cur = lib(whose);
            var kept = cur.filter(function (x) { return !avState.selected[x.id]; });
            setLib(whose, kept);
            avState.delMode = false;
            avState.selected = {};
            renderAvSheet();
            toast('已删除 ' + ids.length + ' 张头像', 'success');
        });
        pager.querySelector('[data-p="prev"]').addEventListener('click', function () {
            if (avState.page > 0) { avState.page--; renderAvSheet(); }
        });
        pager.querySelector('[data-p="next"]').addEventListener('click', function () {
            if (avState.page < pages - 1) { avState.page++; renderAvSheet(); }
        });
        var _ = body;
    }

    function openAvUpload(whose) {
        var wrap = document.createElement('div');
        wrap.className = 'an-choose';
        wrap.innerHTML = '<button type="button" class="an-choose-btn" data-m="link"><b>链接上传</b><em>一次最多 50 条，一行一个链接</em></button>' +
            '<button type="button" class="an-choose-btn" data-m="file"><b>图片上传</b><em>一次最多 20 张，自动裁成圆形</em></button>';
        openSheet('上传头像', wrap);
        wrap.querySelector('[data-m="link"]').addEventListener('click', function () { openAvLink(whose); });
        wrap.querySelector('[data-m="file"]').addEventListener('click', function () { openAvFiles(whose); });
    }

    function openAvLink(whose) {
        var wrap = document.createElement('div');
        wrap.innerHTML = '<textarea class="an-ta" rows="8" placeholder="一行一个图片链接，最多 50 条"></textarea>' +
            '<div class="an-modal-foot"><button type="button" class="an-btn primary" data-go>导入</button></div>';
        openSheet('链接上传', wrap);
        wrap.querySelector('[data-go]').addEventListener('click', function () {
            var lines = String(wrap.querySelector('textarea').value || '').split('\n')
                .map(function (s) { return s.trim(); })
                .filter(function (s) { return /^(https?:|data:image)/.test(s); });
            if (!lines.length) { toast('没有检测到有效链接', 'warning'); return; }
            if (lines.length > 50) {
                lines = lines.slice(0, 50);
                toast('一次最多 50 条，只取前 50 条', 'info');
            }
            var list = lib(whose);
            lines.forEach(function (src) {
                list.push({ id: 'av_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), no: nextNo(list), src: src, ts: Date.now() });
            });
            setLib(whose, list);
            renderAvSheet();
            toast('已添加 ' + lines.length + ' 张头像', 'success');
        });
    }

    function openAvFiles(whose) {
        var wrap = document.createElement('div');
        wrap.innerHTML = '<div class="an-hint">最多选择 20 张图片，超出部分会忽略。</div>' +
            '<div class="an-modal-foot"><button type="button" class="an-btn primary" data-go>选择图片</button></div>';
        openSheet('图片上传', wrap);
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.multiple = true;
        inp.style.display = 'none';
        document.body.appendChild(inp);
        wrap.querySelector('[data-go]').addEventListener('click', function () { inp.click(); });
        inp.addEventListener('change', async function () {
            var files = Array.prototype.slice.call(inp.files || []).slice(0, 20);
            if (!files.length) return;
            var list = lib(whose);
            for (var i = 0; i < files.length; i++) {
                var url = await compress(files[i], 160);
                if (!url) continue;
                list.push({ id: 'av_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), no: nextNo(list), src: url, ts: Date.now() });
            }
            setLib(whose, list);
            try { inp.parentNode.removeChild(inp); } catch (e) { }
            renderAvSheet();
            toast('已添加 ' + files.length + ' 张头像', 'success');
        });
    }

    /* ================= 头像轨迹 ================= */
    function openAvatarLog() {
        var list = alog();
        var wrap = document.createElement('div');
        wrap.className = 'an-log-list';
        if (!list.length) wrap.innerHTML = '<div class="an-empty">还没有更换记录</div>';
        list.slice(0, 120).forEach(function (e) {
            var item = document.createElement('div');
            item.className = 'an-log-item';
            var imgs = '<div class="an-log-avs' + (e.target ? ' has-target' : '') + '"><img src="' + (e.av || peerAvatar()) + '" alt="">' +
                (e.target ? '<span class="an-log-vline"></span><img src="' + e.target + '" alt="">' : '') + '</div>';
            var scoreBadge = e.scoreLabel ? '<span class="an-score">' + esc(e.scoreLabel) + '</span>' : '';
            item.innerHTML = imgs + '<div class="an-log-body"><div class="an-log-text">' + esc(e.text) + '</div></div>' + scoreBadge;
            wrap.appendChild(item);
        });
        openSheet('头像更换轨迹', wrap);
    }

    /* ================= 备注库 ================= */
    var ntState = { page: 0, q: '', delMode: false, selected: {} };

    function openNoteLibrary() {
        ntState = { page: 0, q: '', delMode: false, selected: {} };
        renderNoteSheet();
    }

    function renderNoteSheet() {
        var all = notes();
        var q = ntState.q.trim();
        var filtered = q ? all.filter(function (n) { return String(n.text || '').indexOf(q) >= 0; }) : all;
        var pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (ntState.page >= pages) ntState.page = pages - 1;

        var wrap = document.createElement('div');
        var search = document.createElement('div');
        search.className = 'an-search';
        search.innerHTML = '<i class="fas fa-magnifying-glass"></i><input type="text" placeholder="搜索备注" value="' + esc(q) + '">';
        wrap.appendChild(search);

        var actions = document.createElement('div');
        actions.className = 'an-modal-actions';
        actions.innerHTML = '<button type="button" class="an-btn" data-a="up">上传备注</button>' +
            '<button type="button" class="an-btn" data-a="del">' + (ntState.delMode ? '删除选中 ' + Object.keys(ntState.selected).length : '删除备注') + '</button>';
        wrap.appendChild(actions);

        var listEl = document.createElement('div');
        listEl.className = 'an-note-list';
        var slice = filtered.slice(ntState.page * PAGE_SIZE, ntState.page * PAGE_SIZE + PAGE_SIZE);
        if (!slice.length) listEl.innerHTML = '<div class="an-empty">没有找到备注</div>';
        slice.forEach(function (n) {
            var row = document.createElement('div');
            row.className = 'an-note-row' + (ntState.selected[n.id] ? ' sel' : '');
            var score = (n.score != null && n.score !== '') ? '<span class="an-note-score">' + n.score + '</span>' : '';
            row.innerHTML = '<span class="an-note-text">' + esc(n.text) + '</span>' + score +
                '<button type="button" class="an-ico-btn" data-e><i class="fas fa-pen"></i></button>' +
                '<button type="button" class="an-ico-btn" data-d><i class="fas fa-trash"></i></button>';
            row.addEventListener('click', function (e) {
                if (!ntState.delMode) return;
                if (e.target.closest('button')) return;
                if (ntState.selected[n.id]) delete ntState.selected[n.id];
                else ntState.selected[n.id] = 1;
                renderNoteSheet();
            });
            row.querySelector('[data-e]').addEventListener('click', function (e) {
                e.stopPropagation();
                var v = window.prompt('修改备注', n.text);
                if (v == null) return;
                v = String(v).trim();
                if (!v) { toast('备注不能为空', 'warning'); return; }
                var cur = notes();
                var hit = cur.filter(function (x) { return x.id === n.id; })[0];
                if (hit) hit.text = v;
                setNotes(cur);
                renderNoteSheet();
                toast('已修改', 'success');
            });
            row.querySelector('[data-d]').addEventListener('click', function (e) {
                e.stopPropagation();
                var cur = notes().filter(function (x) { return x.id !== n.id; });
                setNotes(cur);
                renderNoteSheet();
                toast('已删除', 'success');
            });
            listEl.appendChild(row);
        });
        wrap.appendChild(listEl);

        var pager = document.createElement('div');
        pager.className = 'an-pager';
        pager.innerHTML = '<button type="button" class="an-page-btn" data-p="prev">↑</button>' +
            '<span class="an-page-info">' + (ntState.page + 1) + ' / ' + pages + '</span>' +
            '<button type="button" class="an-page-btn" data-p="next">↓</button>';
        wrap.appendChild(pager);

        openSheet('备注库', wrap);

        var inp = search.querySelector('input');
        inp.addEventListener('input', function () {
            ntState.q = inp.value;
            ntState.page = 0;
            renderNoteSheet();
            var again = document.querySelector('.an-search input');
            if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
        });
        actions.querySelector('[data-a="up"]').addEventListener('click', openNoteUpload);
        actions.querySelector('[data-a="del"]').addEventListener('click', function () {
            if (!ntState.delMode) { ntState.delMode = true; ntState.selected = {}; renderNoteSheet(); return; }
            var ids = Object.keys(ntState.selected);
            if (!ids.length) { toast('先点备注选中要删除的', 'info'); return; }
            setNotes(notes().filter(function (x) { return !ntState.selected[x.id]; }));
            ntState.delMode = false; ntState.selected = {};
            renderNoteSheet();
            toast('已删除 ' + ids.length + ' 条备注', 'success');
        });
        pager.querySelector('[data-p="prev"]').addEventListener('click', function () {
            if (ntState.page > 0) { ntState.page--; renderNoteSheet(); }
        });
        pager.querySelector('[data-p="next"]').addEventListener('click', function () {
            if (ntState.page < pages - 1) { ntState.page++; renderNoteSheet(); }
        });
    }

    function openNoteUpload() {
        var wrap = document.createElement('div');
        wrap.innerHTML = '<textarea class="an-ta" rows="9" placeholder="一行一条备注，重复的会自动去掉"></textarea>' +
            '<div class="an-modal-foot"><button type="button" class="an-btn primary" data-go>导入</button></div>';
        openSheet('上传备注', wrap);
        wrap.querySelector('[data-go]').addEventListener('click', function () {
            var lines = String(wrap.querySelector('textarea').value || '').split('\n')
                .map(function (s) { return s.trim(); })
                .filter(Boolean);
            if (!lines.length) { toast('内容为空', 'warning'); return; }
            var cur = notes();
            var seen = {};
            cur.forEach(function (n) { seen[n.text] = 1; });
            var added = 0, dup = 0;
            lines.forEach(function (t) {
                if (seen[t]) { dup++; return; }
                seen[t] = 1; added++;
                cur.push({ id: 'nt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), text: t, score: null, ts: Date.now() });
            });
            setNotes(cur);
            renderNoteSheet();
            toast('新增 ' + added + ' 条' + (dup ? '，去重 ' + dup + ' 条' : ''), 'success');
        });
    }

    /* ================= 备注轨迹 ================= */
    function openNoteLog() {
        var list = nlog();
        var wrap = document.createElement('div');
        wrap.className = 'an-log-list';
        if (!list.length) wrap.innerHTML = '<div class="an-empty">还没有更换记录</div>';
        list.slice(0, 120).forEach(function (e) {
            var item = document.createElement('div');
            item.className = 'an-log-item';
            item.innerHTML = '<div class="an-log-avs"><img src="' + (e.av || peerAvatar()) + '" alt=""></div>' +
                '<div class="an-log-body"><div class="an-log-text">' + esc(e.text) + '</div></div>' +
                (e.score != null ? '<span class="an-score">' + e.score + '</span>' : '');
            wrap.appendChild(item);
        });
        openSheet('备注更换轨迹', wrap);
    }

    /* ================= 应用头像 / 备注 ================= */
    function applyAvatar(who, url) {
        try {
            if (typeof window.updateHomeAvatar === 'function') window.updateHomeAvatar(who, url);
        } catch (e) { }
    }
    function applyNote(text, score) {
        write(K.curNote, text);
        try {
            if (window.settings) {
                window.settings.partnerName = text;
                if (typeof window.saveData === 'function') window.saveData();
                if (typeof window.updateUI === 'function') window.updateUI();
            }
        } catch (e) { }
        if (score != null) {
            var cur = notes();
            var hit = cur.filter(function (x) { return x.text === text; })[0];
            if (hit) { hit.score = score; setNotes(cur); }
        }
        refreshNotePage();
    }

    function cropAvatar(src, cb) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
            try {
                var s = Math.min(img.width, img.height);
                var cut = s * (0.52 + Math.random() * 0.36);
                var x = Math.random() * (img.width - cut);
                var y = Math.random() * (img.height - cut);
                var out = 160;
                var cv = document.createElement('canvas');
                cv.width = out; cv.height = out;
                cv.getContext('2d').drawImage(img, x, y, cut, cut, 0, 0, out, out);
                cb(cv.toDataURL('image/jpeg', 0.85));
            } catch (e) { cb(''); }
        };
        img.onerror = function () { cb(''); };
        img.src = src;
    }

    /* ================= 概率引擎 ================= */
    function rollAvatarOnce(force) {
        var c = cfg();
        var listPeer = lib('peer');
        var listMe = lib('me');
        var changed = false;
        function chance(p) { return Math.random() * 100 < p; }

        if (c.peerSelf && listPeer.length && (force || chance(c.pSelf))) {
            var pick = listPeer[Math.floor(Math.random() * listPeer.length)];
            applyAvatar('partner', pick.src);
            var log1 = alog();
            pushLog(log1, { ts: Date.now(), av: pick.src, text: partnerName() + ' 在 ' + hhmm() + ' 为自己更换了头像', no: pick.no });
            write(K.log, log1);
            changed = true;
        }
        if (c.peerForMe && listMe.length && (force || chance(c.pForMe))) {
            var pick2 = listMe[Math.floor(Math.random() * listMe.length)];
            applyAvatar('me', pick2.src);
            var log2 = alog();
            pushLog(log2, { ts: Date.now(), av: peerAvatar(), target: pick2.src, text: partnerName() + ' 在 ' + hhmm() + ' 为你更换了头像', no: pick2.no });
            write(K.log, log2);
            changed = true;
        }
        if (c.peerRate && lib('peer').length && (force || chance(c.pRate))) {
            var rp = lib('peer')[Math.floor(Math.random() * lib('peer').length)];
            var rm = lib('me').length ? lib('me')[Math.floor(Math.random() * lib('me').length)] : null;
            var lvl = RATES[Math.floor(Math.random() * RATES.length)];
            var log3 = alog();
            pushLog(log3, { ts: Date.now(), av: peerAvatar(), text: partnerName() + ' 给自己的头像编号' + rp.no + '点了一个' + lvl, scoreLabel: lvl });
            if (rm) pushLog(log3, { ts: Date.now(), av: peerAvatar(), target: rm.src, text: partnerName() + ' 给你的头像编号' + rm.no + '点了一个' + RATES[Math.floor(Math.random() * RATES.length)], scoreLabel: lvl });
            write(K.log, log3);
        }
        if (c.peerCrop && (force || chance(c.pCrop))) {
            var cur = meAvatar();
            cropAvatar(cur, function (url) {
                if (!url) return;
                applyAvatar('me', url);
                var log4 = alog();
                pushLog(log4, { ts: Date.now(), av: peerAvatar(), target: url, text: partnerName() + ' 在 ' + hhmm() + ' 裁剪了你的头像并换上' });
                write(K.log, log4);
            });
        }
        return changed;
    }

    function rollNoteOnce(force) {
        var c = ncfg();
        var list = notes();
        if (!list.length) return;
        function chance(p) { return Math.random() * 100 < p; }
        if (c.self && (force || chance(c.pSelf))) {
            var pick = list[Math.floor(Math.random() * list.length)];
            var prev = read(K.curNote, '') || '（空）';
            applyNote(pick.text);
            var log = nlog();
            pushLog(log, { ts: Date.now(), av: peerAvatar(), text: partnerName() + ' 在 ' + hhmm() + ' 将「' + prev + '」更换为「' + pick.text + '」' });
            write(K.nlog, log);
        }
        if (c.rate && (force || chance(c.pRate))) {
            var score = Math.floor(Math.random() * 101);
            var curText = read(K.curNote, '') || (list[0] && list[0].text) || '';
            if (curText) {
                applyNote(curText, score);
                var log2 = nlog();
                pushLog(log2, { ts: Date.now(), av: peerAvatar(), text: partnerName() + ' 给「' + curText + '」打了 ' + score + ' 分', score: score });
                write(K.nlog, log2);
            }
        }
    }

    function readDue() {
        var v = 0;
        try { if (window.__ovoRawLS) v = Number(window.__ovoRawLS.getItem('__' + K.due) || 0) || 0; } catch (e0) { v = 0; }
        if (!v) v = Number(read(K.due, 0) || 0) || 0;
        return v;
    }
    function writeDue(v) {
        var n = Number(v) || 0;
        write(K.due, n);
        try {
            if (window.__ovoRawLS) {
                if (n) window.__ovoRawLS.setItem('__' + K.due, String(n));
                else window.__ovoRawLS.removeItem('__' + K.due);
            }
        } catch (e) { }
    }
    function scheduleEngine() {
        var due = readDue();
        if (!due) {
            due = Date.now() + (18 + Math.random() * 42) * 60 * 1000;
            writeDue(due);
        }
        if (!window.__anTimer) {
            window.__anTimer = setInterval(engineTick, 15000);
        }
    }
    function engineTick() {
        var due = readDue();
        if (!due || Date.now() < due) return;
        /* 到点：关闭期间错过的也补算一次 */
        rollAvatarOnce(false);
        rollNoteOnce(false);
        writeDue(Date.now() + (18 + Math.random() * 42) * 60 * 1000);
    }

    /* ================= 头像申请卡（聊天内） ================= */
    function avatarSwapCardHTML(msg) {
        var a = msg.avatarRequest || {};
        var accepted = a.result === 'accept';
        var rejected = a.result === 'reject';
        var left = Math.max(0, Math.ceil(((a.deadline || 0) - Date.now()) / 1000));
        var status = accepted ? '已同意 · 双方头像已交换' : (rejected ? '对方拒绝了这次申请' : '等待对方回应 · ' + left + 's');
        return '<div class="avreq-card' + (accepted ? ' ok' : '') + (rejected ? ' no' : '') + '" data-mid="' + esc(msg.id) + '">' +
            '<div class="avreq-kicker">AVATAR REQUEST</div>' +
            '<div class="avreq-duo">' +
            '<div class="avreq-face"><img src="' + a.peerAvatar + '" alt=""><span>TA</span></div>' +
            '<div class="avreq-swap">⇄</div>' +
            '<div class="avreq-face"><img src="' + a.meAvatar + '" alt=""><span>ME</span></div>' +
            '</div>' +
            '<div class="avreq-time">' + (a.seconds || 0) + 's · 交换双方头像</div>' +
            '<div class="avreq-status">' + status + '</div>' +
            '</div>';
    }

    function resolveAvatarRequests() {
        var list = [];
        try {
            if (typeof messages !== 'undefined' && Array.isArray(messages)) list = messages;
            else if (Array.isArray(window.messages)) list = window.messages;
        } catch (e) { list = Array.isArray(window.messages) ? window.messages : []; }
        var now = Date.now(), changed = false;
        list.forEach(function (m) {
            if (!m || m.type !== 'avatar-request' || !m.avatarRequest) return;
            if (m.avatarRequest.result) return;
            if ((m.avatarRequest.deadline || 0) > now) return;
            var accept = Math.random() < 0.5;
            m.avatarRequest.result = accept ? 'accept' : 'reject';
            m.avatarRequest.resolvedAt = now;
            if (accept) {
                applyAvatar('partner', m.avatarRequest.peerAvatar);
                applyAvatar('me', m.avatarRequest.meAvatar);
                var log = alog();
                pushLog(log, { ts: now, av: m.avatarRequest.peerAvatar, target: m.avatarRequest.meAvatar, text: partnerName() + ' 在 ' + hhmm(now) + ' 同意了双方头像交换' });
                write(K.log, log);
            } else {
                var log2 = alog();
                pushLog(log2, { ts: now, av: peerAvatar(), text: partnerName() + ' 在 ' + hhmm(now) + ' 拒绝了头像交换申请' });
                write(K.log, log2);
            }
            changed = true;
        });
        if (changed) {
            try { if (typeof window.__ovoRender === 'function') window.__ovoRender(true); } catch (e) { }
            try { if (typeof window.__ovoSave === 'function') window.__ovoSave(); } catch (e) { }
        }
    }

    function tickAvatarRequests() {
        resolveAvatarRequests();
        var nodes = document.querySelectorAll('.avreq-card[data-mid]');
        for (var i = 0; i < nodes.length; i++) {
            var card = nodes[i];
            var mid = card.getAttribute('data-mid');
            var list = [];
            try { list = (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : (window.messages || []); } catch (e) { list = window.messages || []; }
            var msg = null;
            for (var j = 0; j < list.length; j++) { if (String(list[j].id) === String(mid)) { msg = list[j]; break; } }
            var st = card.querySelector('.avreq-status');
            if (!msg || !msg.avatarRequest || !st) continue;
            var a = msg.avatarRequest;
            if (a.result === 'accept') { st.textContent = '已同意 · 双方头像已交换'; card.classList.add('ok'); }
            else if (a.result === 'reject') { st.textContent = '对方拒绝了这次申请'; card.classList.add('no'); }
            else {
                var left = Math.max(0, Math.ceil(((a.deadline || 0) - Date.now()) / 1000));
                st.textContent = '等待对方回应 · ' + left + 's';
            }
        }
    }

    /* ================= 头像更换申请：入口 + 编辑面板 ================= */
    function injectSwapEntry() {
        var grid = document.querySelector('.wx-extras-grid');
        if (!grid || grid.querySelector('#avatar-swap-extra-item')) return;
        var ref = document.getElementById('survey-extra-item') || document.getElementById('red-packet-btn-extra');
        var item = document.createElement('div');
        item.className = 'wx-extra-item';
        item.id = 'avatar-swap-extra-item';
        item.innerHTML = '<div class="wx-extra-icon"><i class="fas fa-arrows-rotate"></i></div><div class="wx-extra-label">头像更换</div>';
        item.onclick = function () {
            var panel = document.getElementById('collapsed-extras-panel');
            if (panel) panel.style.display = 'none';
            var exp = document.getElementById('collapse-expand-btn');
            if (exp) exp.classList.remove('open');
            openSwapComposer();
        };
        if (ref && ref.nextSibling) grid.insertBefore(item, ref.nextSibling);
        else grid.appendChild(item);
    }

    function openSwapComposer() {
        var state = { peer: peerAvatar(), me: meAvatar() };
        var wrap = document.createElement('div');
        wrap.innerHTML =
            '<div class="an-swap-pick">' +
            '<div class="an-swap-slot" data-slot="peer"><span class="an-swap-av"><img src="' + state.peer + '" alt=""></span><b>对方</b><em>点击更换</em></div>' +
            '<div class="an-swap-slot" data-slot="me"><span class="an-swap-av"><img src="' + state.me + '" alt=""></span><b>我的</b><em>点击更换</em></div>' +
            '</div>' +
            '<div class="an-swap-time"><span>回应时间</span><select class="an-select"><option>15</option><option>30</option><option>60</option><option>120</option></select><span>秒</span></div>' +
            '<div class="an-modal-foot"><button type="button" class="an-btn primary" data-send>发送申请</button></div>';
        openSheet('头像更换', wrap);

        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
        document.body.appendChild(inp);
        var slot = 'peer';
        wrap.querySelectorAll('.an-swap-slot').forEach(function (s) {
            s.addEventListener('click', function () { slot = s.getAttribute('data-slot'); inp.click(); });
        });
        inp.addEventListener('change', async function () {
            var f = inp.files && inp.files[0];
            if (!f) return;
            var url = await compress(f, 200);
            state[slot] = url;
            wrap.querySelector('.an-swap-slot[data-slot="' + slot + '"] img').src = url;
        });
        wrap.querySelector('[data-send]').addEventListener('click', function () {
            var secs = parseInt(wrap.querySelector('.an-select').value, 10) || 30;
            if (typeof window.__ovoAddMessage !== 'function') { toast('聊天还没准备好', 'warning'); return; }
            var now = Date.now();
            window.__ovoAddMessage({
                id: now + Math.random(),
                sender: 'user',
                text: '[头像更换] 申请交换双方头像',
                timestamp: new Date(),
                status: 'sent',
                type: 'avatar-request',
                avatarRequest: {
                    peerAvatar: state.peer,
                    meAvatar: state.me,
                    seconds: secs,
                    deadline: now + secs * 1000,
                    result: null,
                    resolvedAt: 0
                },
                favorited: false,
                note: null
            });
            closeSheet();
            try { if (typeof window.__ovoSave === 'function') window.__ovoSave(); } catch (e) { }
            setTimeout(tickAvatarRequests, 500);
            toast('申请已发送', 'success');
        });
    }

    /* ================= boot ================= */
    var engineLaunched = false;
    function launchEngine() {
        if (engineLaunched) return;
        engineLaunched = true;
        scheduleEngine();
        setTimeout(engineTick, 1200);
        setInterval(scheduleEngine, 20000);
    }
    function boot() {
        try { injectSwapEntry(); } catch (e) { }
        /* 等 IndexedDB 完成回填再读 due，否则会把上次的时间戳误判成 0 并重排 */
        if (window.DoubaoStore && window.DoubaoStore.ready) {
            window.DoubaoStore.ready.then(launchEngine).catch(launchEngine);
            if (window.DoubaoStore.isHydrated && window.DoubaoStore.isHydrated()) launchEngine();
        } else {
            launchEngine();
        }
        if (!window.__anEntryTimer) {
            window.__anEntryTimer = setInterval(function () {
                injectSwapEntry();
                tickAvatarRequests();
            }, 1500);
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 900);
    setTimeout(boot, 2200);

    window.AnSys = {
        openAvatar: openAvatar,
        closeAvatar: closeAvatar,
        openNote: openNote,
        closeNote: closeNote,
        openSwapComposer: openSwapComposer,
        cfg: cfg,
        ncfg: ncfg,
        lib: lib,
        notes: notes,
        _tick: engineTick
    };
    window.avatarSwapCardHTML = avatarSwapCardHTML;
})();






