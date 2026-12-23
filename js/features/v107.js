/* v107：红包主题 + 聊天时间戳位置/字体 */
(function () {
    'use strict';

    var RP_KEY = 'red_packet_theme';
    var rpDefaults = {
        top: '#c4453c', bottom: '#ffffff',
        openedTop: '#e0d8d8', openedBottom: '#ffffff',
        icon: '#ffffff', text: '#ffffff', image: '',
        size: 208, radius: 12
    };
    var tsHint = {
        center: '相邻消息间隔 5 分钟以上时，在聊天界面中间显示时间。',
        bubbleBelow: '左侧消息时间贴气泡下方右侧，右侧消息时间贴气泡下方左侧。',
        bubbleAbove: '左侧消息时间贴气泡上方右侧，右侧消息时间贴气泡上方左侧。',
        avatarBelow: '时间显示在双方头像下方，跟随头像左右对齐。',
        avatarAbove: '时间显示在双方头像上方，跟随头像左右对齐。',
        bubbleInside: '左侧消息时间在气泡内部右侧，右侧消息时间在气泡内部左侧。',
        bubbleSide: '左侧消息时间在气泡外部的右侧，右侧消息时间在气泡外部的左侧。'
    };

    function $(id) { return document.getElementById(id); }
    function safeSave() {
        try { if (typeof throttledSaveData === 'function') throttledSaveData(); } catch (e) {}
    }
    function readRP() {
        var o = {};
        try {
            var raw = (typeof AppStore !== 'undefined' && AppStore.getItem) ? AppStore.getItem(RP_KEY) : '';
            if (raw) o = typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (e) { o = {}; }
        var out = {};
        Object.keys(rpDefaults).forEach(function (k) { out[k] = (o && o[k] !== undefined && o[k] !== null) ? o[k] : rpDefaults[k]; });
        return out;
    }
    function writeRP(o) {
        try { if (typeof AppStore !== 'undefined' && AppStore.setItem) AppStore.setItem(RP_KEY, JSON.stringify(o)); } catch (e) {}
        safeSave();
        renderRPPreview(o);
    }
    function renderRPPreview(o) {
        var box = $('rp-theme-preview');
        if (!box) return;
        var top = o.top || rpDefaults.top;
        var bottom = o.bottom || rpDefaults.bottom;
        var img = o.image ? "background-image:url('" + o.image + "');background-size:cover;background-position:center;" : '';
        var size = Math.max(120, Math.min(300, Number(o.size) || rpDefaults.size));
        var radius = Math.max(0, Math.min(28, Number(o.radius) === 0 ? 0 : (Number(o.radius) || rpDefaults.radius)));
        box.innerHTML = '<div class="v107-rp-card" style="' + img + 'width:' + size + 'px;max-width:100%;border-radius:' + radius + 'px;">' +
            '<div class="v107-rp-top" style="' + (o.image ? 'background:transparent;' : 'background:' + top + ';') + 'color:' + (o.text || '#fff') + ';">' +
            '<span class="v107-rp-ico" style="color:' + (o.icon || '#fff') + ';">¥</span><b>红包</b><em>8.88</em>' +
            '</div>' +
            '<div class="v107-rp-bottom" style="' + (o.image ? 'background:transparent;' : 'background:' + bottom + ';') + 'color:' + (o.text || '#fff') + ';">恭喜发财</div>' +
            '</div>';
    }
    function syncRPInputs(o) {
        var pairs = [
            ['rp-top', 'rp-top-hex', 'top'],
            ['rp-bottom', 'rp-bottom-hex', 'bottom'],
            ['rp-opened-top', 'rp-opened-top-hex', 'openedTop'],
            ['rp-opened-bottom', 'rp-opened-bottom-hex', 'openedBottom'],
            ['rp-icon', 'rp-icon-hex', 'icon'],
            ['rp-text', 'rp-text-hex', 'text']
        ];
        pairs.forEach(function (p) {
            var c = $(p[0]), h = $(p[1]);
            if (c) c.value = o[p[2]] || rpDefaults[p[2]];
            if (h) h.value = o[p[2]] || rpDefaults[p[2]];
        });
        var size = $('rp-size'), sizeVal = $('rp-size-val');
        var rad = $('rp-radius'), radVal = $('rp-radius-val');
        if (size) size.value = Number(o.size) || rpDefaults.size;
        if (sizeVal) sizeVal.textContent = (Number(o.size) || rpDefaults.size) + 'px';
        if (rad) rad.value = Number(o.radius) === 0 ? 0 : (Number(o.radius) || rpDefaults.radius);
        if (radVal) radVal.textContent = (Number(o.radius) === 0 ? 0 : (Number(o.radius) || rpDefaults.radius)) + 'px';
    }
    function bindRP() {
        var o = readRP();
        syncRPInputs(o);
        renderRPPreview(o);

        var pairs = [
            ['rp-top', 'rp-top-hex', 'top'],
            ['rp-bottom', 'rp-bottom-hex', 'bottom'],
            ['rp-opened-top', 'rp-opened-top-hex', 'openedTop'],
            ['rp-opened-bottom', 'rp-opened-bottom-hex', 'openedBottom'],
            ['rp-icon', 'rp-icon-hex', 'icon'],
            ['rp-text', 'rp-text-hex', 'text']
        ];
        pairs.forEach(function (p) {
            var c = $(p[0]), h = $(p[1]);
            if (!c || !h) return;
            var apply = function (val) {
                if (!/^#[0-9a-fA-F]{6}$/.test(val || '')) return;
                o = readRP(); o[p[2]] = val; writeRP(o);
                c.value = val; h.value = val;
            };
            c.addEventListener('input', function () { apply(c.value); });
            h.addEventListener('change', function () {
                var v = h.value.trim();
                if (!v.startsWith('#')) v = '#' + v;
                apply(v);
            });
        });

        var file = $('rp-theme-image-input');
        var size = $('rp-size'), sizeVal = $('rp-size-val');
        var rad = $('rp-radius'), radVal = $('rp-radius-val');
        if (size) size.addEventListener('input', function () {
            o = readRP(); o.size = Number(size.value) || rpDefaults.size; writeRP(o);
            if (sizeVal) sizeVal.textContent = o.size + 'px';
        });
        if (rad) rad.addEventListener('input', function () {
            o = readRP(); o.radius = Number(rad.value) || 0; writeRP(o);
            if (radVal) radVal.textContent = o.radius + 'px';
        });
        var btn = $('rp-theme-image-btn');
        if (btn && file) btn.addEventListener('click', function () { file.value = ''; file.click(); });
        if (file) file.addEventListener('change', function () {
            var f = file.files && file.files[0];
            if (!f) return;
            var r = new FileReader();
            r.onload = function (ev) {
                o = readRP(); o.image = String(ev.target.result || ''); writeRP(o);
                if (typeof showNotification === 'function') showNotification('红包背景已更新', 'success');
            };
            r.readAsDataURL(f);
        });
        var clear = $('rp-theme-image-clear');
        if (clear) clear.addEventListener('click', function () {
            o = readRP(); o.image = ''; writeRP(o);
        });
    }

    function tsApply(patch) {
        if (typeof settings === 'undefined' || !settings) return;
        Object.keys(patch).forEach(function (k) { settings[k] = patch[k]; });
        safeSave();
        try { if (typeof renderMessages === 'function') renderMessages(true); } catch (e) {}
    }
    function syncTS() {
        if (typeof settings === 'undefined' || !settings) return;
        var pos = settings.timestampPosition || 'bubbleBelow';
        var scope = settings.timestampFilter || 'all';
        /* 旧数据兼容：first/last 曾作为独立位置保存 */
        if (pos === 'first' || pos === 'last') {
            scope = pos;
            pos = 'bubbleBelow';
        }
        if (['all', 'first', 'last'].indexOf(scope) < 0) scope = 'all';
        document.querySelectorAll('#ts-position-options .v107-ts-opt').forEach(function (b) {
            b.classList.toggle('active', b.dataset.pos === pos);
        });
        document.querySelectorAll('#ts-scope-options .v107-ts-scope').forEach(function (b) {
            b.classList.toggle('active', b.dataset.scope === scope);
        });
        var hint = $('ts-position-hint');
        if (hint) hint.textContent = tsHint[pos] || tsHint.bubbleBelow;
        var c = $('ts-color'), h = $('ts-color-hex');
        if (c) c.value = settings.timestampColor || '#9F98AA';
        if (h) h.value = settings.timestampColor || '#9F98AA';
        var sz = $('ts-size'), szv = $('ts-size-value');
        if (sz) sz.value = Number(settings.timestampSize) || 11.5;
        if (szv) szv.textContent = (Number(settings.timestampSize) || 11.5) + 'px';
        var wt = $('ts-weight'), wtv = $('ts-weight-value');
        if (wt) wt.value = Number(settings.timestampWeight) || 400;
        if (wtv) wtv.textContent = String(Number(settings.timestampWeight) || 400);
        var bg = $('ts-bg'), bgh = $('ts-bg-hex');
        if (bg) bg.value = settings.timestampBgColor || '#FFFFFF';
        if (bgh) bgh.value = settings.timestampBgColor || '#FFFFFF';
        var op = $('ts-bg-opacity'), opv = $('ts-bg-opacity-value');
        var opacity = Number(settings.timestampBgOpacity);
        if (!isFinite(opacity)) opacity = 50;
        if (op) op.value = opacity;
        if (opv) opv.textContent = opacity + '%';
    }
    function bindTS() {
        syncTS();
        document.querySelectorAll('#ts-position-options .v107-ts-opt').forEach(function (b) {
            b.addEventListener('click', function () {
                var pos = b.dataset.pos || 'bubbleBelow';
                tsApply({ timestampPosition: pos });
                syncTS();
            });
        });
        document.querySelectorAll('#ts-scope-options .v107-ts-scope').forEach(function (b) {
            b.addEventListener('click', function () {
                var scope = b.dataset.scope || 'all';
                tsApply({ timestampFilter: scope });
                syncTS();
            });
        });
        var c = $('ts-color'), h = $('ts-color-hex');
        if (c) c.addEventListener('input', function () { tsApply({ timestampColor: c.value }); syncTS(); });
        if (h) h.addEventListener('change', function () {
            var v = h.value.trim(); if (!v.startsWith('#')) v = '#' + v;
            if (/^#[0-9a-fA-F]{6}$/.test(v)) tsApply({ timestampColor: v }); syncTS();
        });
        var bg = $('ts-bg'), bgh = $('ts-bg-hex');
        if (bg) bg.addEventListener('input', function () { tsApply({ timestampBgColor: bg.value }); syncTS(); });
        if (bgh) bgh.addEventListener('change', function () {
            var v = bgh.value.trim(); if (!v.startsWith('#')) v = '#' + v;
            if (/^#[0-9a-fA-F]{6}$/.test(v)) tsApply({ timestampBgColor: v }); syncTS();
        });
        var sz = $('ts-size');
        if (sz) sz.addEventListener('input', function () { tsApply({ timestampSize: Number(sz.value) }); syncTS(); });
        var wt = $('ts-weight');
        if (wt) wt.addEventListener('input', function () { tsApply({ timestampWeight: Number(wt.value) }); syncTS(); });
        var op = $('ts-bg-opacity');
        if (op) op.addEventListener('input', function () { tsApply({ timestampBgOpacity: Number(op.value) }); syncTS(); });
    }

    function init() {
        bindRP();
        bindTS();
        window.V107 = { readRP: readRP, writeRP: writeRP, syncTS: syncTS };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
