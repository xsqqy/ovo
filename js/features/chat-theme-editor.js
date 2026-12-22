/* ============================================================
   v104 · 聊天主题编辑器（Theme Editor）
   - 独立整屏页，顶部英文 Back 返回
   - 下方完整聊天界面预览（顶栏 / 气泡 / 底部输入栏）
   - 约 40 项可视化调节：顶部栏、底部栏、输入框、图标位置与尺寸
   - 图标库：5 个底栏图标 + 收纳内图标，支持批量上传、逐个替换、恢复默认
   数据：OVO_CHAT_THEME_V1 / OVO_CHAT_ICONS_V1（AppStore）
   ============================================================ */
(function () {
    'use strict';

    var THEME_KEY = 'OVO_CHAT_THEME_V1';
    var ICON_KEY = 'OVO_CHAT_ICONS_V1';

    var DEFAULTS = {
        topOpacity: 0.94, topColor: '#FFFFFF', topBC: '#E7E2EE', topBW: 0, topRT: 0, topRB: 0,
        topPadY: 10, topPadX: 14,
        backSize: 18, backColor: '#1C1C1E', menuSize: 18, menuColor: '#1C1C1E',
        nameSize: 16, nameColor: '#1C1C1E',
        botOpacity: 0.96, botColor: '#FFFFFF', botBC: '#EFEDF2', botBW: 0, botRT: 24, botRB: 24, botPadY: 8,
        botPadX: 10, botGap: 6,
        inputBg: '#F2F0F5', inputBC: '#EFEDF2', inputBW: 1, inputText: '#1C1C1E',
        inputPh: '메시지를 보내주세요', inputR: 22,
        drawerX: 0, imgX: 0, sendX: 0,
        drawerSize: 18, drawerColor: '#1C1C1E', imgSize: 18, imgColor: '#1C1C1E',
        sendBg: 32, sendBgColor: '#ECE8F2', sendIco: 15, sendIcoColor: '#1C1C1E'
    };

    var GROUPS = [
        { title: '顶部背景', items: [
            { k: 'topOpacity', label: '背景透明度', type: 'range', min: 0, max: 1, step: 0.01 },
            { k: 'topColor', label: '背景颜色', type: 'color' },
            { k: 'topBC', label: '边框颜色', type: 'color' },
            { k: 'topBW', label: '边框粗细', type: 'range', min: 0, max: 6, step: 1, unit: 'px' },
            { k: 'topRT', label: '上方圆角', type: 'range', min: 0, max: 40, step: 1, unit: 'px' },
            { k: 'topRB', label: '下方圆角', type: 'range', min: 0, max: 40, step: 1, unit: 'px' },
            { k: 'topPadY', label: '上下内边距', type: 'range', min: 2, max: 26, step: 1, unit: 'px' },
            { k: 'topPadX', label: '左右内边距', type: 'range', min: 6, max: 28, step: 1, unit: 'px' }
        ] },
        { title: '顶部图标与昵称', items: [
            { k: 'backSize', label: '返回键大小', type: 'range', min: 10, max: 34, step: 1, unit: 'px' },
            { k: 'backColor', label: '返回键颜色', type: 'color' },
            { k: 'menuSize', label: '菜单键大小', type: 'range', min: 10, max: 34, step: 1, unit: 'px' },
            { k: 'menuColor', label: '菜单键颜色', type: 'color' },
            { k: 'nameSize', label: '昵称大小', type: 'range', min: 10, max: 30, step: 1, unit: 'px' },
            { k: 'nameColor', label: '昵称颜色', type: 'color' }
        ] },
        { title: '底部背景', items: [
            { k: 'botOpacity', label: '背景透明度', type: 'range', min: 0, max: 1, step: 0.01 },
            { k: 'botColor', label: '背景颜色', type: 'color' },
            { k: 'botBC', label: '边框颜色', type: 'color' },
            { k: 'botBW', label: '边框粗细', type: 'range', min: 0, max: 6, step: 1, unit: 'px' },
            { k: 'botRT', label: '上方圆角', type: 'range', min: 0, max: 44, step: 1, unit: 'px' },
            { k: 'botRB', label: '下方圆角', type: 'range', min: 0, max: 44, step: 1, unit: 'px' },
            { k: 'botPadY', label: '上下内边距', type: 'range', min: 0, max: 28, step: 1, unit: 'px' },
            { k: 'botPadX', label: '左右内边距', type: 'range', min: 4, max: 24, step: 1, unit: 'px' },
            { k: 'botGap', label: '图标间距', type: 'range', min: 0, max: 16, step: 1, unit: 'px' }
        ] },
        { title: '输入框', items: [
            { k: 'inputBg', label: '背景颜色', type: 'color' },
            { k: 'inputBC', label: '边框颜色', type: 'color' },
            { k: 'inputBW', label: '边框粗细', type: 'range', min: 0, max: 6, step: 1, unit: 'px' },
            { k: 'inputR', label: '圆角程度', type: 'range', min: 0, max: 32, step: 1, unit: 'px' },
            { k: 'inputText', label: '文字颜色', type: 'color' },
            { k: 'inputPh', label: '输入框文字', type: 'text' }
        ] },
        { title: '图标位置', items: [
            { k: 'drawerX', label: '收纳键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' },
            { k: 'imgX', label: '图片键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' },
            { k: 'sendX', label: '发送键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' }
        ] },
        { title: '图标尺寸与颜色', items: [
            { k: 'drawerSize', label: '收纳键大小', type: 'range', min: 10, max: 30, step: 1, unit: 'px' },
            { k: 'drawerColor', label: '收纳键颜色', type: 'color' },
            { k: 'imgSize', label: '图片键大小', type: 'range', min: 10, max: 30, step: 1, unit: 'px' },
            { k: 'imgColor', label: '图片键颜色', type: 'color' },
            { k: 'sendBg', label: '发送键背景大小', type: 'range', min: 22, max: 52, step: 1, unit: 'px' },
            { k: 'sendBgColor', label: '发送键背景颜色', type: 'color' },
            { k: 'sendIco', label: '发送键图标大小', type: 'range', min: 8, max: 28, step: 1, unit: 'px' },
            { k: 'sendIcoColor', label: '发送键图标颜色', type: 'color' }
        ] }
    ];

    /* 图标槽位：底栏 5 个 + 收纳内 4 个 */
    var ICON_SLOTS = [
        { id: 'back', name: '返回键', sel: '#home-btn', psel: '[data-vte-ico="back"]' },
        { id: 'menu', name: '菜单键', sel: '#settings-btn', psel: '[data-vte-ico="menu"]' },
        { id: 'drawer', name: '收纳键', sel: '#collapse-expand-btn', psel: '[data-vte-ico="drawer"]' },
        { id: 'image', name: '图片键', sel: '#attachment-btn', psel: '[data-vte-ico="image"]' },
        { id: 'send', name: '发送键', sel: '#send-btn', psel: '[data-vte-ico="send"]' },
        { id: 'combo', name: '表情', sel: '#combo-btn', psel: null },
        { id: 'packet', name: '红包', sel: '#red-packet-btn', psel: null },
        { id: 'continue', name: '继续说', sel: '#continue-btn', psel: null },
        { id: 'batch', name: '批量发送', sel: '#batch-btn', psel: null }
    ];

    function hexToRgb(hex) {
        var h = String(hex || '').replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        var n = parseInt(h, 16);
        if (isNaN(n)) return { r: 255, g: 255, b: 255 };
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }
    function rgba(hex, a) {
        var c = hexToRgb(hex);
        return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
    }

    var theme = Object.assign({}, DEFAULTS);
    var icons = {};
    var originalIconHTML = {};
    var saveTimer = null;
    var pageBuilt = false;
    var modalBuilt = false;
    var palette = [];
    var selectedPalette = -1;

    function readStore(key) {
        try { var raw = AppStore.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }
    function writeStore(key, obj) {
        try { AppStore.setItem(key, JSON.stringify(obj)); } catch (e) { }
    }

    function load() {
        var saved = readStore(THEME_KEY);
        if (saved && typeof saved === 'object') theme = Object.assign({}, DEFAULTS, saved);
        var savedIcons = readStore(ICON_KEY);
        if (savedIcons && typeof savedIcons === 'object') icons = savedIcons;
    }

    function persist() {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
            saveTimer = null;
            writeStore(THEME_KEY, theme);
            writeStore(ICON_KEY, icons);
        }, 180);
    }

    /* ---------- 应用到真实聊天 ---------- */
    function apply() {
        var root = document.documentElement;
        var s = root.style;
        s.setProperty('--vx-top-bg', rgba(theme.topColor, theme.topOpacity));
        s.setProperty('--vx-top-bc', theme.topBC);
        s.setProperty('--vx-top-bw', theme.topBW + 'px');
        s.setProperty('--vx-top-rt', theme.topRT + 'px');
        s.setProperty('--vx-top-rb', theme.topRB + 'px');
        s.setProperty('--vx-tpad-y', theme.topPadY + 'px');
        s.setProperty('--vx-tpad-x', theme.topPadX + 'px');
        s.setProperty('--vx-back-size', theme.backSize + 'px');
        s.setProperty('--vx-back-color', theme.backColor);
        s.setProperty('--vx-menu-size', theme.menuSize + 'px');
        s.setProperty('--vx-menu-color', theme.menuColor);
        s.setProperty('--vx-name-size', theme.nameSize + 'px');
        s.setProperty('--vx-name-color', theme.nameColor);

        s.setProperty('--vx-bot-bg', rgba(theme.botColor, theme.botOpacity));
        s.setProperty('--vx-bot-bc', theme.botBC);
        s.setProperty('--vx-bot-bw', theme.botBW + 'px');
        s.setProperty('--vx-bot-rt', theme.botRT + 'px');
        s.setProperty('--vx-bot-rb', theme.botRB + 'px');
        s.setProperty('--vx-bot-pady', theme.botPadY + 'px');
        s.setProperty('--vx-bpad-x', theme.botPadX + 'px');
        s.setProperty('--vx-bot-gap', theme.botGap + 'px');

        s.setProperty('--vx-input-bg', theme.inputBg);
        s.setProperty('--vx-input-bc', theme.inputBC);
        s.setProperty('--vx-input-bw', theme.inputBW + 'px');
        s.setProperty('--vx-input-r', theme.inputR + 'px');
        s.setProperty('--vx-input-text', theme.inputText);

        s.setProperty('--vx-drawer-x', theme.drawerX + 'px');
        s.setProperty('--vx-img-x', theme.imgX + 'px');
        s.setProperty('--vx-send-x', theme.sendX + 'px');
        s.setProperty('--vx-drawer-size', theme.drawerSize + 'px');
        s.setProperty('--vx-drawer-color', theme.drawerColor);
        s.setProperty('--vx-img-size', theme.imgSize + 'px');
        s.setProperty('--vx-img-color', theme.imgColor);
        s.setProperty('--vx-send-bg', theme.sendBg + 'px');
        s.setProperty('--vx-send-bgc', theme.sendBgColor);
        s.setProperty('--vx-send-ico', theme.sendIco + 'px');
        s.setProperty('--vx-send-icoc', theme.sendIcoColor);

        var input = document.getElementById('message-input');
        if (input && theme.inputPh) input.setAttribute('placeholder', theme.inputPh);
        var ph = document.querySelector('[data-vte-ico-ph]');
        if (ph) ph.textContent = theme.inputPh;

        root.setAttribute('data-vx-theme', '1');
    }

    /* ---------- 图标替换 ---------- */
    function iconTarget(slot) {
        return document.querySelector(slot.sel);
    }

    function applyIcons() {
        ICON_SLOTS.forEach(function (slot) {
            var el = iconTarget(slot);
            if (!el) return;
            if (!originalIconHTML[slot.id]) originalIconHTML[slot.id] = el.innerHTML;
            var data = icons[slot.id];
            if (data) {
                el.innerHTML = '<img class="vx-icon-img" alt="" src="' + data + '">';
                el.classList.add('vx-icon-custom');
            } else {
                el.innerHTML = originalIconHTML[slot.id];
                el.classList.remove('vx-icon-custom');
            }
            var pel = slot.psel ? document.querySelector(slot.psel) : null;
            if (pel) {
                if (data) {
                    pel.innerHTML = '<img class="vx-icon-img" alt="" src="' + data + '">';
                } else if (pel.dataset.vteDefault) {
                    pel.innerHTML = pel.dataset.vteDefault;
                }
            }
        });
    }

    function setIcon(slotId, dataUrl) {
        if (dataUrl) icons[slotId] = dataUrl; else delete icons[slotId];
        applyIcons();
        persist();
        renderIconGrid();
    }

    /* ---------- 工具：压缩上传图片，避免把几十 MB 塞进 IndexedDB ---------- */
    function shrinkImage(file) {
        return new Promise(function (resolve) {
            var reader = new FileReader();
            reader.onload = function () {
                var img = new Image();
                img.onload = function () {
                    var max = 128;
                    var w = img.width, h = img.height;
                    var scale = Math.min(1, max / Math.max(w, h));
                    var cw = Math.max(1, Math.round(w * scale));
                    var chh = Math.max(1, Math.round(h * scale));
                    var cv = document.createElement('canvas');
                    cv.width = cw; cv.height = chh;
                    var ctx = cv.getContext('2d');
                    ctx.drawImage(img, 0, 0, cw, chh);
                    try { resolve(cv.toDataURL('image/png')); } catch (e) { resolve(img.src); }
                };
                img.onerror = function () { resolve(reader.result); };
                img.src = reader.result;
            };
            reader.onerror = function () { resolve(null); };
            reader.readAsDataURL(file);
        });
    }

    /* ---------- 预览 ---------- */
    var PREVIEW_SVG = {
        back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 5L7 12l7 7"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
        drawer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M7 17L17 7"/></svg>',
        image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M6 16l4-4.2 3.2 3.2 2.4-2.4 3 3.4"/></svg>',
        send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V6"/><path d="M6.5 11.5L12 6l5.5 5.5"/></svg>',
        combo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M8.6 13.4c.9 1.6 2 2.4 3.4 2.4s2.5-.8 3.4-2.4"/><circle cx="9.2" cy="9.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="9.6" r="1" fill="currentColor" stroke="none"/></svg>',
        packet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M4 10h16"/><circle cx="12" cy="15" r="2.2"/></svg>',
        continue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5 3.5-5 3.5z" fill="currentColor" stroke="none"/></svg>',
        batch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="7" width="13" height="13" rx="3"/><path d="M8 7V5.5A1.5 1.5 0 019.5 4H19a1.5 1.5 0 011.5 1.5V15"/></svg>'
    };

    function previewHTML() {
        return '' +
            '<div class="vte-frame">' +
            '<div class="vte-top">' +
            '<button class="vte-top-btn vte-back" data-vte-ico="back"></button>' +
            '<div class="vte-name">梦角</div>' +
            '<button class="vte-top-btn vte-menu" data-vte-ico="menu"></button>' +
            '</div>' +
            '<div class="vte-chat">' +
            '<div class="vte-date">12/22</div>' +
            '<div class="vte-line left"><div class="vte-bubble in">今天也想你了</div></div>' +
            '<div class="vte-line right"><div class="vte-bubble out">我也想你</div></div>' +
            '<div class="vte-line left"><div class="vte-bubble in">那明天见</div></div>' +
            '</div>' +
            '<div class="vte-bot">' +
            '<span class="vte-bot-ico vte-drawer" data-vte-ico="drawer"></span>' +
            '<span class="vte-bot-ico vte-img" data-vte-ico="image"></span>' +
            '<div class="vte-input"><span data-vte-ico-ph></span></div>' +
            '<span class="vte-send" data-vte-ico="send"></span>' +
            '</div>' +
            '</div>';
    }

    function fillPreviewIcons() {
        Object.keys(PREVIEW_SVG).forEach(function (k) {
            var el = document.querySelector('[data-vte-ico="' + k + '"]');
            if (el && !el.dataset.vteDefault) {
                el.dataset.vteDefault = PREVIEW_SVG[k];
                el.innerHTML = PREVIEW_SVG[k];
            }
        });
    }

    function syncPreview() {
        var ph = document.querySelector('[data-vte-ico-ph]');
        if (ph) ph.textContent = theme.inputPh || '';
        fillPreviewIcons();
        applyIcons();
    }

    /* ---------- 页面 ---------- */
    function buildPage() {
        if (pageBuilt) return;
        pageBuilt = true;
        var mask = document.createElement('div');
        mask.className = 'vte-page-mask';
        mask.id = 'vte-page';
        mask.innerHTML =
            '<div class="vte-page">' +
            '<div class="vte-topbar">' +
            '<button type="button" class="vte-backbtn">Back</button>' +
            '<div class="vte-title">Theme Editor</div>' +
            '<button type="button" class="vte-resetbtn">Reset</button>' +
            '</div>' +
            '<div class="vte-scroll">' +
            '<div class="vte-preview-wrap"><div class="vte-preview-label">Live Preview</div>' +
            '<div class="vte-preview" id="vte-preview">' + previewHTML() + '</div></div>' +
            '<div class="vte-groups" id="vte-groups"></div>' +
            '<div class="vte-icons-entry"><button type="button" class="vte-open-icons">图标与图片</button></div>' +
            '</div>' +
            '</div>';
        document.body.appendChild(mask);

        mask.querySelector('.vte-backbtn').addEventListener('click', close);
        mask.querySelector('.vte-open-icons').addEventListener('click', openIconModal);
        mask.querySelector('.vte-resetbtn').addEventListener('click', function () {
            if (!confirm('恢复主题默认样式？图标会一起恢复。')) return;
            theme = Object.assign({}, DEFAULTS);
            icons = {};
            apply();
            applyIcons();
            persist();
            renderControls();
            syncPreview();
        });

        renderControls();
        fillPreviewIcons();
        syncPreview();
    }

    function renderControls() {
        var host = document.getElementById('vte-groups');
        if (!host) return;
        host.innerHTML = '';
        GROUPS.forEach(function (g) {
            var sec = document.createElement('section');
            sec.className = 'vte-sec';
            var head = document.createElement('div');
            head.className = 'vte-sec-head';
            head.innerHTML = '<span>' + g.title + '</span><i class="vte-sec-arrow"></i>';
            head.addEventListener('click', function () { sec.classList.toggle('collapsed'); });
            sec.appendChild(head);
            var body = document.createElement('div');
            body.className = 'vte-sec-body';
            g.items.forEach(function (it) { body.appendChild(buildRow(it)); });
            sec.appendChild(body);
            host.appendChild(sec);
        });
    }

    function buildRow(it) {
        var row = document.createElement('label');
        row.className = 'vte-row';
        var val = theme[it.k];
        if (it.type === 'color') {
            row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
                '<span class="vte-row-right"><span class="vte-row-val">' + String(val).toUpperCase() + '</span><input type="color" class="vte-color" value="' + val + '"></span>';
            var input = row.querySelector('.vte-color');
            input.addEventListener('input', function () {
                theme[it.k] = input.value;
                row.querySelector('.vte-row-val').textContent = input.value.toUpperCase();
                apply();
                persist();
            });
            return row;
        }
        if (it.type === 'text') {
            row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
                '<input type="text" class="vte-text" maxlength="40" value="' + String(val).replace(/"/g, '&quot;') + '">';
            var ti = row.querySelector('.vte-text');
            ti.addEventListener('input', function () {
                theme[it.k] = ti.value;
                apply();
                syncPreview();
                persist();
            });
            return row;
        }
        var outVal = it.step < 1 ? Math.round(val * 100) + '%' : val + (it.unit || '');
        row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
            '<span class="vte-row-right"><span class="vte-row-val">' + outVal + '</span>' +
            '<input type="range" class="vte-range" min="' + it.min + '" max="' + it.max + '" step="' + it.step + '" value="' + val + '"></span>';
        var ri = row.querySelector('.vte-range');
        ri.addEventListener('input', function () {
            theme[it.k] = Number(ri.value);
            var nv = it.step < 1 ? Math.round(Number(ri.value) * 100) + '%' : ri.value + (it.unit || '');
            row.querySelector('.vte-row-val').textContent = nv;
            apply();
            if (it.k === 'inputPh') syncPreview();
            persist();
        });
        return row;
    }

    function fitPreview() {
        var wrap = document.querySelector('.vte-preview');
        var frame = document.querySelector('.vte-frame');
        if (!wrap || !frame) return;
        var avail = wrap.clientWidth - 20;
        var scale = Math.min(1, avail / 344);
        frame.style.transform = 'scale(' + scale + ')';
        wrap.style.height = (300 * scale + 20) + 'px';
    }

    var opened = false;
    function open() {
        buildPage();
        var mask = document.getElementById('vte-page');
        if (!mask) return;
        mask.style.display = 'block';
        requestAnimationFrame(function () { mask.classList.add('show'); fitPreview(); });
        opened = true;
        syncPreview();
        var scroller = mask.querySelector('.vte-scroll');
        if (scroller) scroller.scrollTop = 0;
    }

    function close() {
        var mask = document.getElementById('vte-page');
        if (!mask) return;
        mask.classList.remove('show');
        setTimeout(function () { mask.style.display = 'none'; }, 220);
        opened = false;
    }

    /* ---------- 图标库模态 ---------- */
    function buildIconModal() {
        if (modalBuilt) return;
        modalBuilt = true;
        var mask = document.createElement('div');
        mask.className = 'vte-icon-mask';
        mask.id = 'vte-icon-mask';
        mask.innerHTML =
            '<div class="vte-icon-sheet">' +
            '<div class="vte-icon-head"><span>图标与图片</span><button type="button" class="vte-icon-close">完成</button></div>' +
            '<div class="vte-icon-hint">先批量上传图片，选中一张，再点下面任意图标替换；每个图标可单独恢复默认。</div>' +
            '<div class="vte-icon-palette" id="vte-icon-palette"></div>' +
            '<div class="vte-icon-upload-row"><label class="vte-icon-upload">批量上传<input type="file" accept="image/*" multiple id="vte-icon-file"></label>' +
            '<span class="vte-icon-palette-tip" id="vte-icon-tip">未选择图片</span></div>' +
            '<div class="vte-icon-subtitle">底栏图标</div><div class="vte-icon-grid" id="vte-icon-grid-dock"></div>' +
            '<div class="vte-icon-subtitle">收纳内图标</div><div class="vte-icon-grid" id="vte-icon-grid-drawer"></div>' +
            '</div>';
        document.body.appendChild(mask);
        mask.addEventListener('click', function (e) { if (e.target === mask) closeIconModal(); });
        mask.querySelector('.vte-icon-close').addEventListener('click', closeIconModal);
        mask.querySelector('#vte-icon-file').addEventListener('change', onBatchUpload);
        renderPalette();
        renderIconGrid();
    }

    function onBatchUpload(e) {
        var files = Array.prototype.slice.call(e.target.files || []);
        if (!files.length) return;
        Promise.all(files.map(shrinkImage)).then(function (list) {
            list.forEach(function (d) { if (d) palette.push(d); });
            selectedPalette = palette.length ? 0 : -1;
            renderPalette();
            e.target.value = '';
        });
    }

    function renderPalette() {
        var host = document.getElementById('vte-icon-palette');
        if (!host) return;
        host.innerHTML = '';
        palette.forEach(function (src, i) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'vte-pal-item' + (i === selectedPalette ? ' on' : '');
            b.innerHTML = '<img alt="" src="' + src + '">';
            b.addEventListener('click', function () {
                selectedPalette = i;
                renderPalette();
            });
            host.appendChild(b);
        });
        var tip = document.getElementById('vte-icon-tip');
        if (tip) tip.textContent = selectedPalette >= 0 ? ('已选择第 ' + (selectedPalette + 1) + ' 张，点击图标替换') : '未选择图片';
    }

    function renderIconGrid() {
        var dock = document.getElementById('vte-icon-grid-dock');
        var drawer = document.getElementById('vte-icon-grid-drawer');
        if (!dock || !drawer) return;
        dock.innerHTML = '';
        drawer.innerHTML = '';
        ICON_SLOTS.forEach(function (slot, idx) {
            var cell = document.createElement('div');
            cell.className = 'vte-icon-cell' + (icons[slot.id] ? ' has' : '');
            var thumb = icons[slot.id]
                ? '<img alt="" src="' + icons[slot.id] + '">'
                : '<span class="vte-icon-ph">' + (PREVIEW_SVG[slot.id] || '') + '</span>';
            cell.innerHTML = '<button type="button" class="vte-icon-slot">' + thumb + '</button>' +
                '<div class="vte-icon-name">' + slot.name + '</div>' +
                '<button type="button" class="vte-icon-restore">恢复默认</button>';
            cell.querySelector('.vte-icon-slot').addEventListener('click', function () {
                if (selectedPalette < 0) {
                    alert('先上传并选中一张图片');
                    return;
                }
                setIcon(slot.id, palette[selectedPalette]);
            });
            cell.querySelector('.vte-icon-restore').addEventListener('click', function () {
                setIcon(slot.id, null);
            });
            (idx < 5 ? dock : drawer).appendChild(cell);
        });
    }

    function openIconModal() {
        buildIconModal();
        var mask = document.getElementById('vte-icon-mask');
        if (!mask) return;
        mask.style.display = 'flex';
        requestAnimationFrame(function () { mask.classList.add('show'); });
        renderPalette();
        renderIconGrid();
    }

    function closeIconModal() {
        var mask = document.getElementById('vte-icon-mask');
        if (!mask) return;
        mask.classList.remove('show');
        setTimeout(function () { mask.style.display = 'none'; }, 200);
    }

    function init() {
        load();
        apply();
        applyIcons();
        /* 底栏图标在首屏可能还没渲染完，延后补一次 */
        setTimeout(function () { applyIcons(); }, 1200);
        setTimeout(function () { applyIcons(); }, 3500);
    }

    window.addEventListener('resize', function () {
        if (opened) fitPreview();
    });

    window.VteTheme = {
        open: open, close: close, apply: apply, init: init,
        getTheme: function () { return Object.assign({}, theme); },
        setTheme: function (patch) { Object.assign(theme, patch); apply(); persist(); }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
