/* ============================================================
   v112 · 聊天主题编辑器（Theme Editor）
   - 独立整屏页：英文 Back 返回 / Done 完成
   - 所有改动静默实时生效；保存预设只是把「当前整套设置」存下来，
     下次点预设可一键恢复，不再需要额外 Apply
   - 首次进入绝不擅自替换默认美化（没有 applied 记录就保持原样）
   - 连点聊天界面 5 下 = 恢复默认美化
   数据：DRAFT / APPLIED / PRESETS（AppStore）
   ============================================================ */
(function () {
    'use strict';

    var DRAFT_KEY = 'OVO_CHAT_THEME_DRAFT_V1';
    var APPLIED_KEY = 'OVO_CHAT_THEME_APPLIED_V1';
    var PRESET_KEY = 'OVO_CHAT_THEME_PRESETS_V1';
    var ACTIVE_PRESET_KEY = 'OVO_CHAT_THEME_ACTIVE_PRESET_V1';

    var DEFAULTS = {
        chatBg: '#F7F4FB',
        topOpacity: 0.94, topColor: '#FFFFFF', topBC: '#E7E2EE', topBW: 0, topRT: 0, topRB: 0,
        topPadY: 10, topPadX: 14,
        topImage: '',
        backSize: 18, backColor: '#1C1C1E', menuSize: 18, menuColor: '#1C1C1E',
        nameSize: 16, nameColor: '#1C1C1E',
        botOpacity: 0.96, botColor: '#FFFFFF', botBC: '#EFEDF2', botBW: 0, botRT: 24, botRB: 24, botPadY: 8,
        botPadX: 10, botGap: 6,
        botImage: '',
        inputBg: '#F2F0F5', inputBC: '#EFEDF2', inputBW: 1, inputText: '#1C1C1E',
        inputPh: '메시지를 보내주세요', inputR: 22, inputPadY: 6,
        inputY: 0, inputX: 0, inputMarginX: 6,
        drawerX: 0, imgX: 0, sendX: 0,
        drawerSize: 18, drawerColor: '#1C1C1E', imgSize: 18, imgColor: '#1C1C1E',
        sendBg: 32, sendBgColor: '#ECE8F2', sendIco: 15, sendIcoColor: '#1C1C1E'
    };

    var GROUPS = [
        { title: '聊天背景', items: [
            { k: 'chatBg', label: '背景颜色', type: 'color' }
        ] },
        { title: '顶部背景', items: [
            { k: 'topOpacity', label: '背景透明度', type: 'range', min: 0, max: 1, step: 0.01 },
            { k: 'topColor', label: '背景颜色', type: 'color' },
            { k: 'topImage', label: '背景图片', type: 'image' },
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
            { k: 'botImage', label: '背景图片', type: 'image' },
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
            { k: 'inputPadY', label: '内部上下边距', type: 'range', min: 0, max: 18, step: 1, unit: 'px' },
            { k: 'inputText', label: '文字颜色', type: 'color' },
            { k: 'inputPh', label: '输入框文字', type: 'text' },
            { k: 'inputY', label: '整体上下位置', type: 'range', min: -30, max: 30, step: 1, unit: 'px' },
            { k: 'inputX', label: '整体左右位置', type: 'range', min: -30, max: 30, step: 1, unit: 'px' },
            { k: 'inputMarginX', label: '输入框左右边距', type: 'range', min: 0, max: 24, step: 1, unit: 'px' }
        ] },
        { title: '图标位置', items: [
            { k: 'drawerX', label: '收纳键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' },
            { k: 'imgX', label: '表情键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' },
            { k: 'sendX', label: '发送键左右位置', type: 'range', min: -50, max: 50, step: 1, unit: 'px' }
        ] },
        { title: '图标尺寸与颜色', items: [
            { k: 'drawerSize', label: '收纳键大小', type: 'range', min: 10, max: 30, step: 1, unit: 'px' },
            { k: 'drawerColor', label: '收纳键颜色', type: 'color' },
            { k: 'imgSize', label: '表情键大小', type: 'range', min: 10, max: 30, step: 1, unit: 'px' },
            { k: 'imgColor', label: '表情键颜色', type: 'color' },
            { k: 'sendBg', label: '发送键背景大小', type: 'range', min: 22, max: 52, step: 1, unit: 'px' },
            { k: 'sendBgColor', label: '发送键背景颜色', type: 'color' },
            { k: 'sendIco', label: '发送键图标大小', type: 'range', min: 8, max: 28, step: 1, unit: 'px' },
            { k: 'sendIcoColor', label: '发送键图标颜色', type: 'color' }
        ] }
    ];

    var ICON_SLOTS = [
        { id: 'back', name: '返回键', sel: '#c2-back', psel: '[data-vte-ico="back"]' },
        { id: 'menu', name: '菜单键', sel: '#c2-more', psel: '[data-vte-ico="menu"]' },
        { id: 'drawer', name: '收纳键', sel: '#collapse-expand-btn', psel: '[data-vte-ico="drawer"]' },
        { id: 'image', name: '表情键', sel: '#attachment-btn', psel: '[data-vte-ico="image"]' },
        { id: 'send', name: '发送键', sel: '#send-btn', psel: '[data-vte-ico="send"]' },
        { id: 'combo', name: '拍一拍', sel: '#combo-btn', psel: null },
        { id: 'packet', name: '红包', sel: '#red-packet-btn', psel: null },
        { id: 'continue', name: '继续说', sel: '#continue-btn', psel: null },
        { id: 'batch', name: '批量发送', sel: '#batch-btn', psel: null }
    ];

    var PREVIEW_SVG = {
        back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 5L7 12l7 7"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
        drawer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M7 17L17 7"/></svg>',
        image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M8.6 13.4c.9 1.6 2 2.4 3.4 2.4s2.5-.8 3.4-2.4"/><circle cx="9.2" cy="9.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="9.6" r="1" fill="currentColor" stroke="none"/></svg>',
        send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V6"/><path d="M6.5 11.5L12 6l5.5 5.5"/></svg>',
        combo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M8.6 13.4c.9 1.6 2 2.4 3.4 2.4s2.5-.8 3.4-2.4"/><circle cx="9.2" cy="9.6" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="9.6" r="1" fill="currentColor" stroke="none"/></svg>',
        packet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M4 10h16"/><circle cx="12" cy="15" r="2.2"/></svg>',
        continue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5 3.5-5 3.5z" fill="currentColor" stroke="none"/></svg>',
        batch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="7" width="13" height="13" rx="3"/><path d="M8 7V5.5A1.5 1.5 0 019.5 4H19a1.5 1.5 0 011.5 1.5V15"/></svg>'
    };

    var theme = Object.assign({}, DEFAULTS);
    var icons = {};
    var realIcons = {};
    var applied = null;
    var presets = [];
    var activePresetId = null;
    var originalIconHTML = {};
    var saveTimer = null;
    var liveTimer = null;
    var pageBuilt = false;
    var modalBuilt = false;
    var palette = [];
    var selectedPalette = -1;
    var opened = false;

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

    function readStore(key) {
        try { var raw = AppStore.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }
    function writeStore(key, obj) {
        try { AppStore.setItem(key, JSON.stringify(obj)); } catch (e) { }
    }

    function load() {
        var draft = readStore(DRAFT_KEY);
        if (draft && typeof draft === 'object') {
            theme = Object.assign({}, DEFAULTS, draft.theme || {});
            icons = draft.icons || {};
        } else {
            var appliedNow = readStore(APPLIED_KEY);
            if (appliedNow && appliedNow.theme) {
                theme = Object.assign({}, DEFAULTS, appliedNow.theme);
                icons = appliedNow.icons || {};
            }
        }
        applied = readStore(APPLIED_KEY);
        if (applied && applied.theme) applied.theme = Object.assign({}, DEFAULTS, applied.theme);
        loadPresetsOnly();
    }

    function loadPresetsOnly() {
        var list = readStore(PRESET_KEY);
        var incoming = Array.isArray(list) ? list : [];
        presets = [];
        incoming.forEach(function (p, i) {
            if (!p || typeof p !== 'object') return;
            if (!p.id) p.id = 'legacy-' + i;
            p.id = String(p.id);
            if (p.theme) p.theme = Object.assign({}, DEFAULTS, p.theme);
            presets.push(p);
        });
        var active = readStore(ACTIVE_PRESET_KEY);
        activePresetId = (typeof active === 'string' || typeof active === 'number') && active !== '' ? String(active) : null;
        if (activePresetId && !presets.some(function (p) { return p.id === activePresetId; })) {
            activePresetId = null;
        }
        /* 兼容旧版数字 id / active 键没写成功：已应用主题与某个预设完全一致时，也标成「正在使用」 */
        if (!activePresetId && applied && applied.theme) {
            var appliedSig = JSON.stringify({ theme: applied.theme, icons: applied.icons || {} });
            var matched = presets.find(function (p) {
                return JSON.stringify({ theme: Object.assign({}, DEFAULTS, p.theme || {}), icons: p.icons || {} }) === appliedSig;
            });
            if (matched) activePresetId = matched.id;
        }
    }

    function persistDraft() {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
            saveTimer = null;
            writeStore(DRAFT_KEY, { theme: theme, icons: icons });
        }, 200);
    }

    /* v112：静默生效。滑杆/色盘连续输入时合并到下一帧，避免整屏聊天反复重排 */
    function applyLive() {
        if (liveTimer) return;
        liveTimer = requestAnimationFrame(function () {
            liveTimer = null;
            applied = { theme: Object.assign({}, theme), icons: Object.assign({}, icons) };
            applyReal(applied.theme, applied.icons);
            writeStore(APPLIED_KEY, applied);
        });
        persistDraft();
    }

    function varMap(t) {
        return {
            '--vx-chat-bg': t.chatBg,
            '--vx-top-bg': rgba(t.topColor, t.topOpacity),
            '--vx-top-img': t.topImage ? 'url("' + t.topImage + '")' : 'none',
            '--vx-top-bc': t.topBC,
            '--vx-top-bw': t.topBW + 'px',
            '--vx-top-rt': t.topRT + 'px',
            '--vx-top-rb': t.topRB + 'px',
            '--vx-tpad-y': t.topPadY + 'px',
            '--vx-tpad-x': t.topPadX + 'px',
            '--vx-back-size': t.backSize + 'px',
            '--vx-back-color': t.backColor,
            '--vx-menu-size': t.menuSize + 'px',
            '--vx-menu-color': t.menuColor,
            '--vx-name-size': t.nameSize + 'px',
            '--vx-name-color': t.nameColor,
            '--vx-bot-bg': rgba(t.botColor, t.botOpacity),
            '--vx-bot-img': t.botImage ? 'url("' + t.botImage + '")' : 'none',
            '--vx-bot-bc': t.botBC,
            '--vx-bot-bw': t.botBW + 'px',
            '--vx-bot-rt': t.botRT + 'px',
            '--vx-bot-rb': t.botRB + 'px',
            '--vx-bot-pady': t.botPadY + 'px',
            '--vx-bpad-x': t.botPadX + 'px',
            '--vx-bot-gap': t.botGap + 'px',
            '--vx-input-bg': t.inputBg,
            '--vx-input-bc': t.inputBC,
            '--vx-input-bw': t.inputBW + 'px',
            '--vx-input-r': t.inputR + 'px',
            '--vx-input-pady': t.inputPadY + 'px',
            '--vx-input-text': t.inputText,
            '--vx-input-y': t.inputY + 'px',
            '--vx-input-x': t.inputX + 'px',
            '--vx-input-mx': t.inputMarginX + 'px',
            '--vx-drawer-x': t.drawerX + 'px',
            '--vx-img-x': t.imgX + 'px',
            '--vx-send-x': t.sendX + 'px',
            '--vx-drawer-size': t.drawerSize + 'px',
            '--vx-drawer-color': t.drawerColor,
            '--vx-img-size': t.imgSize + 'px',
            '--vx-img-color': t.imgColor,
            '--vx-send-bg': t.sendBg + 'px',
            '--vx-send-bgc': t.sendBgColor,
            '--vx-send-ico': t.sendIco + 'px',
            '--vx-send-icoc': t.sendIcoColor
        };
    }

    function applyVarsTo(el, t) {
        if (!el || !t) return;
        var map = varMap(t);
        Object.keys(map).forEach(function (k) { el.style.setProperty(k, map[k]); });
    }

    /* ---------- 真实聊天 ---------- */
    function realDefaultHTML(slot) {
        var el = document.querySelector(slot.sel);
        if (el && !originalIconHTML[slot.id] && !el.querySelector('.vx-icon-img')) {
            originalIconHTML[slot.id] = el.innerHTML;
        }
        return originalIconHTML[slot.id] || '';
    }

    function paintSlot(el, dataUrl, fallbackHTML) {
        if (!el) return;
        if (dataUrl) {
            el.innerHTML = '<img class="vx-icon-img" alt="" src="' + dataUrl + '">';
            el.classList.add('vx-icon-custom');
        } else {
            el.innerHTML = fallbackHTML || '';
            el.classList.remove('vx-icon-custom');
        }
    }

    function applyRealIcons() {
        ICON_SLOTS.forEach(function (slot) {
            var el = document.querySelector(slot.sel);
            if (!el) return;
            paintSlot(el, realIcons[slot.id], realDefaultHTML(slot));
        });
    }

    function applyReal(t, ic) {
        var root = document.documentElement;
        applyVarsTo(root, t);
        root.setAttribute('data-vx-theme', '1');
        root.setAttribute('data-vx-top-img', t && t.topImage ? '1' : '0');
        root.setAttribute('data-vx-bot-img', t && t.botImage ? '1' : '0');
        var input = document.getElementById('message-input');
        if (input && t && t.inputPh) input.setAttribute('placeholder', t.inputPh);
        realIcons = ic || {};
        /* 真实聊天节点可能晚于 head 脚本创建，稍后再补一次 */
        setTimeout(applyRealIcons, 0);
        setTimeout(applyRealIcons, 900);
    }

    function clearReal() {
        var root = document.documentElement;
        Object.keys(varMap(DEFAULTS)).forEach(function (k) { root.style.removeProperty(k); });
        root.removeAttribute('data-vx-theme');
        root.removeAttribute('data-vx-top-img');
        root.removeAttribute('data-vx-bot-img');
        realIcons = {};
        applyRealIcons();
        applied = null;
        try { AppStore.removeItem(APPLIED_KEY); } catch (e) { }
    }

    /* ---------- 预览 ---------- */
    function previewIconEl(slot) {
        var frame = document.querySelector('.vte-frame');
        return frame ? frame.querySelector(slot.psel) : null;
    }

    function applyPreviewIcons() {
        ICON_SLOTS.forEach(function (slot) {
            if (!slot.psel) return;
            var pel = previewIconEl(slot);
            if (!pel) return;
            if (!pel.dataset.vteDefault) pel.dataset.vteDefault = PREVIEW_SVG[slot.id] || '';
            paintSlot(pel, icons[slot.id], pel.dataset.vteDefault);
        });
    }

    function fillPreviewIcons() {
        ICON_SLOTS.forEach(function (slot) {
            if (!slot.psel) return;
            var el = previewIconEl(slot);
            if (!el) return;
            if (!el.dataset.vteDefault) {
                el.dataset.vteDefault = PREVIEW_SVG[slot.id] || '';
                if (!icons[slot.id]) el.innerHTML = el.dataset.vteDefault;
            }
        });
    }

    function syncPreview() {
        var frame = document.querySelector('.vte-frame');
        if (frame) {
            applyVarsTo(frame, theme);
            frame.setAttribute('data-vx-top-img', theme.topImage ? '1' : '0');
            frame.setAttribute('data-vx-bot-img', theme.botImage ? '1' : '0');
        }
        var wall = document.querySelector('.vte-wall');
        if (wall) wall.style.backgroundColor = theme.chatBg || DEFAULTS.chatBg;
        var ph = document.querySelector('[data-vte-ico-ph]');
        if (ph) ph.textContent = theme.inputPh || '';
        fillPreviewIcons();
        applyPreviewIcons();
    }

    function setIcon(slotId, dataUrl) {
        if (dataUrl) icons[slotId] = dataUrl; else delete icons[slotId];
        applyPreviewIcons();
        renderIconGrid();
        applyLive();
    }

    /* ---------- 上传压缩 ---------- */
    function shrinkBackground(file) {
        return new Promise(function (resolve) {
            if (!file) return resolve(null);
            if (file.size > 12 * 1024 * 1024) return resolve(null);
            var reader = new FileReader();
            reader.onload = function () {
                var img = new Image();
                img.onload = function () {
                    var max = 1280;
                    var w = img.width, h = img.height;
                    var scale = Math.min(1, max / Math.max(w, h));
                    var cw = Math.max(1, Math.round(w * scale));
                    var chh = Math.max(1, Math.round(h * scale));
                    var cv = document.createElement('canvas');
                    cv.width = cw; cv.height = chh;
                    cv.getContext('2d').drawImage(img, 0, 0, cw, chh);
                    try { resolve(cv.toDataURL('image/jpeg', 0.78)); } catch (e) { resolve(img.src); }
                };
                img.onerror = function () { resolve(reader.result); };
                img.src = reader.result;
            };
            reader.onerror = function () { resolve(null); };
            reader.readAsDataURL(file);
        });
    }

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
                    cv.getContext('2d').drawImage(img, 0, 0, cw, chh);
                    try { resolve(cv.toDataURL('image/png')); } catch (e) { resolve(img.src); }
                };
                img.onerror = function () { resolve(reader.result); };
                img.src = reader.result;
            };
            reader.onerror = function () { resolve(null); };
            reader.readAsDataURL(file);
        });
    }

    /* ---------- 预览 DOM（手机比例 · 头像/气泡/壁纸取当前真实状态） ---------- */
    function cssOf(el, prop, fb) {
        try {
            if (!el) return fb;
            var v = getComputedStyle(el)[prop];
            return v || fb;
        } catch (e) { return fb; }
    }
    function previewHTML() {
        var avMe = 'assets/avatar-me.jpg';
        var avPeer = 'assets/avatar-partner.jpg';
        try {
            var meEl = document.getElementById('avatar-me');
            var peerEl = document.getElementById('avatar-partner');
            if (meEl && meEl.src) avMe = meEl.src;
            if (peerEl && peerEl.src) avPeer = peerEl.src;
        } catch (e) { }
        var name = '梦角';
        try {
            name = (window.settings && window.settings.partnerName) || document.querySelector('#c2-name') && document.querySelector('#c2-name').textContent || '梦角';
            if (document.querySelector('#c2-name') && document.querySelector('#c2-name').textContent.trim()) {
                name = document.querySelector('#c2-name').textContent.trim();
            }
        } catch (e) { }
        var wall = '';
        try {
            var area = document.querySelector('.main-chat-area') || document.querySelector('#chat-container');
            wall = cssOf(area, 'backgroundImage', 'none');
            if (!wall || wall === 'none') {
                var bgLayer = document.getElementById('home-page-bg');
                wall = cssOf(bgLayer, 'backgroundImage', 'none');
            }
        } catch (e) { wall = 'none'; }
        var wallCss = (wall && wall !== 'none')
            ? ('background:' + wall + ' center/cover no-repeat;')
            : ('background:' + (theme.chatBg || DEFAULTS.chatBg) + ';');
        var realIn = document.querySelector('.main-chat-area .message-received, #chat-container .message-received');
        var realOut = document.querySelector('.main-chat-area .message-sent, #chat-container .message-sent');
        var inBg = cssOf(realIn, 'backgroundColor', '#E7DFF3');
        var outBg = cssOf(realOut, 'backgroundColor', '#D9CFE8');
        var radius = cssOf(realIn, 'borderRadius', '9px');
        var fontColor = cssOf(realIn, 'color', '#2A2438');
        var fontColorOut = cssOf(realOut, 'color', '#221C30');
        /* data-bz 开启时，真实气泡色来自 --bz-*；没有实体气泡可读时按这套变量兜底，避免预览/实际两套色 */
        if (document.documentElement.getAttribute('data-bz') === '1') {
            var rootStyle = getComputedStyle(document.documentElement);
            if (!realIn) fontColor = rootStyle.getPropertyValue('--bz-recv-text').trim() || fontColor;
            if (!realOut) fontColorOut = rootStyle.getPropertyValue('--bz-sent-text').trim() || fontColorOut;
        }
        var fontFam = cssOf(realIn, 'fontFamily', 'inherit');
        return '' +
            '<div class="vte-frame">' +
            '<div class="vte-wall" style="' + wallCss + '"></div>' +
            '<div class="vte-top">' +
            '<button class="vte-top-btn vte-back" data-vte-ico="back"></button>' +
            '<div class="vte-name">' + String(name).replace(/</g, '&lt;') + '</div>' +
            '<button class="vte-top-btn vte-menu" data-vte-ico="menu"></button>' +
            '</div>' +
            '<div class="vte-chat">' +
            '<div class="vte-date">12/22</div>' +
            '<div class="vte-line left"><img class="vte-av" src="' + avPeer + '" alt=""><div class="vte-bubble in" style="background:' + inBg + ';color:' + fontColor + ';border-radius:' + radius + ';font-family:' + fontFam + '">今天也想你了</div></div>' +
            '<div class="vte-line right"><div class="vte-bubble out" style="background:' + outBg + ';color:' + fontColorOut + ';border-radius:' + radius + ';font-family:' + fontFam + '">我也想你</div><img class="vte-av" src="' + avMe + '" alt=""></div>' +
            '<div class="vte-line left"><img class="vte-av" src="' + avPeer + '" alt=""><div class="vte-bubble in" style="background:' + inBg + ';color:' + fontColor + ';border-radius:' + radius + ';font-family:' + fontFam + '">那明天见</div></div>' +
            '</div>' +
            '<div class="vte-bot">' +
            '<span class="vte-bot-ico vte-drawer" data-vte-ico="drawer"></span>' +
            '<span class="vte-bot-ico vte-img" data-vte-ico="image"></span>' +
            '<div class="vte-input"><span data-vte-ico-ph></span></div>' +
            '<span class="vte-send" data-vte-ico="send"></span>' +
            '</div>' +
            '</div>';
    }

    function previewSwatch(t) {
        return 'linear-gradient(180deg,' + t.topColor + ' 0%,' + t.botColor + ' 100%)';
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
            '<div class="vte-topbar-actions"><button type="button" class="vte-applybtn">Done</button></div>' +
            '</div>' +
            '<div class="vte-scroll">' +
            '<div class="vte-preview-wrap"><div class="vte-preview-label">Live Preview</div>' +
            '<div class="vte-preview" id="vte-preview">' + previewHTML() + '</div></div>' +
            '<div class="vte-groups" id="vte-groups"></div>' +
            '<div class="vte-icons-entry"><button type="button" class="vte-open-icons">图标与图片</button></div>' +
            '<section class="vte-sec vte-preset-sec">' +
            '<div class="vte-sec-head"><span class="vte-preset-heading">我的预设<em class="vte-preset-count" id="vte-preset-count">0</em></span><i class="vte-sec-arrow"></i></div>' +
            '<div class="vte-sec-body"><div class="vte-preset-row" id="vte-preset-row"></div>' +
            '<div class="vte-preset-save">' +
            '<input type="text" class="vte-preset-name" id="vte-preset-name" maxlength="20" placeholder="给这套主题命名（可留空）" autocomplete="off">' +
            '<button type="button" class="vte-savepreset">保存当前为预设</button>' +
            '</div>' +
            '<div class="vte-preset-hint">保存的是当前整套设置，下次点预设即可直接恢复。</div>' +
            '<button type="button" class="vte-resettheme">恢复默认美化（清空已应用主题）</button>' +
            '</div></section>' +
            '</div>' +
            '</div>';
        document.body.appendChild(mask);

        mask.querySelector('.vte-backbtn').addEventListener('click', close);
        mask.querySelector('.vte-open-icons').addEventListener('click', openIconModal);
        mask.querySelector('.vte-applybtn').addEventListener('click', close);
        mask.querySelector('.vte-savepreset').addEventListener('click', savePreset);
        mask.querySelector('.vte-resettheme').addEventListener('click', resetAll);
        mask.querySelector('.vte-preset-sec .vte-sec-head').addEventListener('click', function () {
            mask.querySelector('.vte-preset-sec').classList.toggle('collapsed');
        });

        renderControls();
        syncPreview();
        renderPresets();
    }

    function resetAll() {
        clearReal();
        theme = Object.assign({}, DEFAULTS);
        icons = {};
        activePresetId = null;
        writeStore(ACTIVE_PRESET_KEY, activePresetId);
        persistDraft();
        renderControls();
        syncPreview();
        renderPresets();
        toast('已恢复默认美化');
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
        var row = document.createElement(it.type === 'image' ? 'div' : 'label');
        row.className = 'vte-row' + (it.type === 'image' ? ' vte-row-image' : '');
        var val = theme[it.k];
        if (it.type === 'image') {
            var hasImg = !!val;
            row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
                '<span class="vte-row-right">' +
                '<span class="vte-img-thumb"' + (hasImg ? ' style="background-image:url(' + val + ')"' : '') + '></span>' +
                '<span class="vte-img-state">' + (hasImg ? '已设置' : '未设置') + '</span>' +
                '<button type="button" class="vte-img-pick">' + (hasImg ? '更换' : '上传') + '</button>' +
                '<button type="button" class="vte-img-clear">恢复</button>' +
                '<input type="file" accept="image/*" hidden>' +
                '</span>';
            var fileInput = row.querySelector('input[type="file"]');
            var thumb = row.querySelector('.vte-img-thumb');
            var stateText = row.querySelector('.vte-img-state');
            var pickBtn = row.querySelector('.vte-img-pick');
            var clearBtn = row.querySelector('.vte-img-clear');
            pickBtn.addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
            clearBtn.addEventListener('click', function () {
                theme[it.k] = '';
                syncPreview();
                applyLive();
                renderControls();
                toast(it.label + '已恢复默认');
            });
            fileInput.addEventListener('change', async function () {
                var file = fileInput.files && fileInput.files[0];
                if (!file) return;
                pickBtn.textContent = '处理中';
                var data = await shrinkBackground(file);
                if (!data) {
                    pickBtn.textContent = hasImg ? '更换' : '上传';
                    toast('这张图片读取失败或超过 12MB', 'error');
                    return;
                }
                theme[it.k] = data;
                syncPreview();
                applyLive();
                renderControls();
                toast(it.label + '已更新');
            });
            return row;
        }
        if (it.type === 'color') {
            row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
                '<span class="vte-row-right"><span class="vte-row-val">' + String(val).toUpperCase() + '</span><input type="color" class="vte-color" value="' + val + '"></span>';
            var input = row.querySelector('.vte-color');
            input.addEventListener('input', function () {
                theme[it.k] = input.value;
                row.querySelector('.vte-row-val').textContent = input.value.toUpperCase();
                syncPreview();
                applyLive();
            });
            return row;
        }
        if (it.type === 'text') {
            row.innerHTML = '<span class="vte-row-label">' + it.label + '</span>' +
                '<input type="text" class="vte-text" maxlength="40" value="' + String(val).replace(/"/g, '&quot;') + '">';
            var ti = row.querySelector('.vte-text');
            ti.addEventListener('input', function () {
                theme[it.k] = ti.value;
                syncPreview();
                applyLive();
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
            syncPreview();
            applyLive();
        });
        return row;
    }

    function renderPresets() {
        var host = document.getElementById('vte-preset-row');
        if (!host) return;
        var countEl = document.getElementById('vte-preset-count');
        if (countEl) countEl.textContent = String(presets.length);
        host.innerHTML = '';
        if (!presets.length) {
            host.innerHTML = '<div class="vte-preset-empty"><b>还没有保存的预设</b><span>在上面输入名称，点「保存当前为预设」，之后点名称就能直接套用。</span></div>';
            return;
        }
        presets.forEach(function (p, i) {
            var chip = document.createElement('div');
            chip.className = 'vte-preset-chip' + (p.id === activePresetId ? ' active' : '');
            chip.dataset.presetId = p.id;

            var use = document.createElement('button');
            use.type = 'button';
            use.className = 'vte-preset-apply';
            use.setAttribute('aria-label', '应用预设 ' + (p.name || ('预设 ' + (i + 1))));
            var swatch = document.createElement('span');
            swatch.className = 'vte-preset-swatch';
            try { swatch.style.background = previewSwatch(p.theme || DEFAULTS); } catch (e) {}
            var title = document.createElement('span');
            title.className = 'vte-preset-title';
            title.textContent = p.name || ('预设 ' + (i + 1));
            var state = document.createElement('span');
            state.className = 'vte-preset-state';
            state.textContent = p.id === activePresetId ? '正在使用' : '点击应用';
            use.appendChild(swatch);
            use.appendChild(title);
            use.appendChild(state);

            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'vte-preset-del';
            del.setAttribute('aria-label', '删除预设 ' + (p.name || ('预设 ' + (i + 1))));
            del.textContent = '×';

            use.addEventListener('click', function () { applyPreset(p); });
            del.addEventListener('click', function (e) {
                e.stopPropagation();
                var wasActive = p.id === activePresetId;
                presets = presets.filter(function (x) { return x !== p; });
                if (wasActive) activePresetId = null;
                writeStore(PRESET_KEY, presets);
                writeStore(ACTIVE_PRESET_KEY, activePresetId);
                renderPresets();
                toast('已删除预设「' + (p.name || '预设') + '」');
            });
            chip.appendChild(use);
            chip.appendChild(del);
            host.appendChild(chip);
        });
    }

    function applyPreset(p) {
        if (!p) return;
        theme = Object.assign({}, DEFAULTS, p.theme || {});
        icons = Object.assign({}, p.icons || {});
        activePresetId = p.id;
        writeStore(ACTIVE_PRESET_KEY, activePresetId);
        persistDraft();
        renderControls();
        syncPreview();
        doApply(true);
        renderPresets();
        toast('已应用预设「' + (p.name || '预设') + '」');
    }

    function savePreset() {
        var input = document.getElementById('vte-preset-name');
        var name = input ? String(input.value || '').trim() : '';
        if (!name) name = '主题 ' + (presets.length + 1);
        name = uniquePresetName(name.slice(0, 20));
        var p = {
            id: 'p-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            name: name,
            theme: Object.assign({}, theme),
            icons: Object.assign({}, icons)
        };
        presets.unshift(p);
        while (presets.length > 12) presets.pop();
        activePresetId = p.id;
        writeStore(PRESET_KEY, presets);
        writeStore(ACTIVE_PRESET_KEY, activePresetId);
        if (input) input.value = '';
        doApply(true);
        renderPresets();
        var first = document.querySelector('#vte-preset-row .vte-preset-chip');
        if (first && first.scrollIntoView) {
            try { first.scrollIntoView({ block: 'nearest' }); } catch (e) {}
        }
        toast('已保存预设「' + name + '」，下次点名称即可应用');
    }

    function uniquePresetName(base) {
        var name = base;
        var n = 2;
        while (presets.some(function (p) { return p && p.name === name; })) {
            name = base + ' ' + n;
            n += 1;
        }
        return name;
    }

    function doApply(silent) {
        applied = { theme: Object.assign({}, theme), icons: Object.assign({}, icons) };
        applyReal(applied.theme, applied.icons);
        writeStore(APPLIED_KEY, applied);
        persistDraft();
        if (!silent) toast('已应用到聊天界面');
    }

    /* ---------- 打开 / 关闭 ---------- */
    function fitPreview() {
        var wrap = document.querySelector('.vte-preview');
        var frame = document.querySelector('.vte-frame');
        if (!wrap || !frame) return;
        var avail = wrap.clientWidth - 20;
        var scale = Math.min(0.70, avail / 360);
        frame.style.transform = 'scale(' + scale + ')';
        frame.style.marginLeft = (wrap.clientWidth - 20 - 360 * scale) / 2 + 'px';
        wrap.style.height = (780 * scale + 20) + 'px';
    }

    function open() {
        buildPage();
        var mask = document.getElementById('vte-page');
        if (!mask) return;
        mask.style.display = 'block';
        requestAnimationFrame(function () { mask.classList.add('show'); fitPreview(); });
        opened = true;
        loadPresetsOnly();
        renderControls();
        syncPreview();
        renderPresets();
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

    /* ---------- 图标库 ---------- */
    function buildIconModal() {
        if (modalBuilt) return;
        modalBuilt = true;
        var mask = document.createElement('div');
        mask.className = 'vte-icon-mask';
        mask.id = 'vte-icon-mask';
        mask.innerHTML =
            '<div class="vte-icon-sheet">' +
            '<div class="vte-icon-head"><span>图标与图片</span><button type="button" class="vte-icon-close">完成</button></div>' +
            '<div class="vte-icon-hint">先批量上传图片，选中一张，再点下面任意图标替换；每个图标可单独恢复默认。图标改动也会实时生效。</div>' +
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
            b.addEventListener('click', function () { selectedPalette = i; renderPalette(); });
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
                if (selectedPalette < 0) { toast('先上传并选中一张图片'); return; }
                setIcon(slot.id, palette[selectedPalette]);
            });
            cell.querySelector('.vte-icon-restore').addEventListener('click', function () { setIcon(slot.id, null); });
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

    function toast(msg) {
        try {
            if (typeof window.showNotification === 'function') { window.showNotification(msg, 'success', 1400); return; }
        } catch (e) { }
        var t = document.createElement('div');
        t.textContent = msg;
        t.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:9999999;background:rgba(18,18,20,.9);color:#fff;font-size:12.5px;padding:9px 16px;border-radius:12px;';
        document.body.appendChild(t);
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1600);
    }

    /* ---------- 连点 5 下恢复默认美化 ---------- */
    function bindFiveTap() {
        if (window.__vteFiveTapBound) return;
        window.__vteFiveTapBound = true;
        var taps = [];
        document.addEventListener('pointerdown', function (e) {
            var t = e.target;
            if (!t || !t.closest) return;
            if (!t.closest('#chat-container, .main-chat-area, .input-area-wrapper, .header')) return;
            if (t.closest('button, input, textarea, [contenteditable="true"]')) return;
            var now = Date.now();
            taps = taps.filter(function (ts) { return now - ts < 1500; });
            taps.push(now);
            window.__vteTapCount = (window.__vteTapCount || 0) + 1;
            if (taps.length >= 5) {
                taps = [];
                clearReal();
                theme = Object.assign({}, DEFAULTS);
                icons = {};
                activePresetId = null;
                writeStore(ACTIVE_PRESET_KEY, activePresetId);
                persistDraft();
                applyPreviewIcons();
                toast('已恢复默认美化');
            }
        }, true);
    }

    function init() {
        /* v108：历史版本可能把预览主题误 Apply 过。首次加载本版时清掉一次已应用主题，
           回到默认美化；用户之后手动 Apply 的主题仍会正常保存。 */
        try {
            if (!AppStore.getItem('OVO_V108_THEME_RESET')) {
                AppStore.removeItem(APPLIED_KEY);
                AppStore.setItem('OVO_V108_THEME_RESET', '1');
            }
        } catch (e) { }
        load();
        /* 只有用户点过 Apply 才生效；否则保持默认美化，绝不擅自替换 */
        if (applied && applied.theme) applyReal(applied.theme, applied.icons || {});
        bindFiveTap();
        /* AppStore 的 IndexedDB 水合是异步的：如果本脚本先跑完，预设/已应用主题会读到空。
           水合完成后再补读一次，避免首次打开或弱网时「保存过的预设不见了」。 */
        if (window.AppStore && AppStore.ready && typeof AppStore.ready.then === 'function') {
            AppStore.ready.then(function () {
                if (pageBuilt || opened) return;
                load();
                if (applied && applied.theme) applyReal(applied.theme, applied.icons || {});
            }).catch(function () {});
        }
    }

    window.VteTheme = {
        open: open, close: close, init: init,
        apply: function () { doApply(); },
        clear: function () { clearReal(); },
        resetAll: function () { resetAll(); },
        getTheme: function () { return Object.assign({}, theme); },
        getApplied: function () { return applied ? JSON.parse(JSON.stringify(applied)) : null; },
        setTheme: function (patch) { Object.assign(theme, patch); syncPreview(); applyLive(); },
        presets: function () { return presets.slice(); }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
