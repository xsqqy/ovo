/* ============================================================
   气泡 & CSS 面板：实时预览 + 颜色 / 尺寸 / 头像位置 + CSS 收纳
   所有可调项都写进 CSS 变量，属于「默认美化」的一部分，
   系统控件调节的就是这套默认值，用户 CSS 仍可再覆盖。
   ============================================================ */
(function () {
    'use strict';

    var DEFAULTS = {
        recvBg: '#D9CEE5',
        sentBg: '#D9CEE5',
        recvBorder: '#D9CEE5',
        sentBorder: '#D9CEE5',
        recvText: '',
        sentText: '',
        padY: 6,
        fontSize: 17,
        radiusRecv: 9,
        radiusSent: 9,
        weight: 400,
        /* v95：分侧气泡大小（百分比，100 = 默认；只缩放气泡本身的行高/内距/字号） */
        sizeRecv: 100,
        sizeSent: 100
    };

    /* v95：默认（不勾首/末条）= 所有消息都显示头像 */
    var AVATAR_DEFAULT = {
        partner: { pos: 'center', first: false, last: false },
        me: { pos: 'center', first: false, last: false }
    };

    function S() {
        if (!window.settings) window.settings = {};
        return window.settings;
    }

    /* v112：首次加入字体色时沿用已有消息气泡的真实颜色，避免升级瞬间换色 */
    function fallbackText(side) {
        var sent = side === 'sent';
        try {
            var root = getComputedStyle(document.documentElement);
            var varName = sent ? '--message-sent-text' : '--message-received-text';
            var fromVar = root.getPropertyValue(varName).trim();
            if (isHex(normHex(fromVar))) return normHex(fromVar).toLowerCase();
        } catch (e) { }
        return sent ? '#ffffff' : '#111111';
    }

    function save() {
        try {
            if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
            else if (typeof window.saveData === 'function') window.saveData();
        } catch (e) { }
    }

    function state() {
        var s = S();
        if (!s.ovoBubbleStyle || typeof s.ovoBubbleStyle !== 'object') s.ovoBubbleStyle = {};
        var o = s.ovoBubbleStyle;
        Object.keys(DEFAULTS).forEach(function (k) {
            if (o[k] === undefined || o[k] === null || o[k] === '') o[k] = DEFAULTS[k];
        });
        if (!o.recvText) o.recvText = fallbackText('recv');
        if (!o.sentText) o.sentText = fallbackText('sent');
        o.padY = Number(o.padY); o.fontSize = Number(o.fontSize);
        o.radiusRecv = Number(o.radiusRecv); o.radiusSent = Number(o.radiusSent);
        o.weight = Number(o.weight);
        o.sizeRecv = Number(o.sizeRecv) || 100;
        o.sizeSent = Number(o.sizeSent) || 100;
        return o;
    }

    function rules() {
        /* 统一走 core.js 的 ovoAvatarRules（first / last 布尔），旧 mode 自动迁移 */
        if (typeof window.ovoAvatarRules === 'function') {
            var r = window.ovoAvatarRules();
            ['partner', 'me'].forEach(function (side) {
                if (!r[side]) r[side] = { pos: 'center', first: false, last: false, mode: 'each' };
            });
            return r;
        }
        var s = S();
        if (!s.avatarRules || typeof s.avatarRules !== 'object') s.avatarRules = {};
        var legacyPos = s.inChatAvatarPosition || AVATAR_DEFAULT.partner.pos;
        ['partner', 'me'].forEach(function (side) {
            if (!s.avatarRules[side] || typeof s.avatarRules[side] !== 'object') {
                s.avatarRules[side] = { pos: legacyPos, first: false, last: false, mode: 'each' };
            }
            if (!s.avatarRules[side].pos) s.avatarRules[side].pos = legacyPos;
        });
        return s.avatarRules;
    }

    var ALIGN = { top: 'flex-start', center: 'center', bottom: 'flex-end' };

    function applyBubbles() {
        var o = state(), r = document.documentElement;
        r.style.setProperty('--bz-sent-bg', o.sentBg);
        r.style.setProperty('--bz-recv-bg', o.recvBg);
        r.style.setProperty('--bz-sent-border', o.sentBorder);
        r.style.setProperty('--bz-recv-border', o.recvBorder);
        r.style.setProperty('--bz-sent-text', o.sentText);
        r.style.setProperty('--bz-recv-text', o.recvText);
        r.style.setProperty('--bz-pad-y', o.padY + 'px');
        r.style.setProperty('--bz-size', o.fontSize + 'px');
        r.style.setProperty('--bz-weight', String(o.weight));
        r.style.setProperty('--bz-r-sent', o.radiusSent + 'px');
        r.style.setProperty('--bz-r-recv', o.radiusRecv + 'px');
        /* 分侧尺寸：字号 / 上下内距 / 左右内距一起等比缩放 */
        var sr = Math.max(60, Math.min(160, o.sizeRecv)) / 100;
        var ss = Math.max(60, Math.min(160, o.sizeSent)) / 100;
        r.style.setProperty('--bz-size-recv', (o.fontSize * sr).toFixed(2) + 'px');
        r.style.setProperty('--bz-size-sent', (o.fontSize * ss).toFixed(2) + 'px');
        r.style.setProperty('--bz-pad-recv', (o.padY * sr).toFixed(2) + 'px');
        r.style.setProperty('--bz-pad-sent', (o.padY * ss).toFixed(2) + 'px');
        r.style.setProperty('--bz-padx-recv', (11 * sr).toFixed(2) + 'px');
        r.style.setProperty('--bz-padx-sent', (11 * ss).toFixed(2) + 'px');
        if (o.touched) r.setAttribute('data-bz', '1');
    }

    function setSideSize(side, val) {
        var o = state();
        var n = Math.max(70, Math.min(140, parseInt(val, 10) || 100));
        if (side === 'sent' || side === 'me') o.sizeSent = n;
        else o.sizeRecv = n;
        o.touched = true;
        applyBubbles();
        paintSideSizeUI();
        save();
        return n;
    }
    window.ovoSetBubbleSideSize = setSideSize;

    function syncPreview() {
        var p = rules();
        var map = {
            partner: { row: 'bz-prev-recv-row', av: 'bz-prev-recv-avatar' },
            me: { row: 'bz-prev-sent-row', av: 'bz-prev-sent-avatar' }
        };
        Object.keys(map).forEach(function (side) {
            var row = document.getElementById(map[side].row);
            var av = document.getElementById(map[side].av);
            if (row) row.style.alignItems = ALIGN[p[side].pos] || 'center';
            if (av) av.style.display = '';
        });
    }

    /* 旧的「每条消息都显示头像」会压过首/末条规则：动新开关时就把它关掉，
       同时把两侧的 first/last 归零（= 全部显示） */
    function relaxLegacyEach(allEach) {
        var s = S();
        if (allEach) {
            var rr = rules();
            ['partner', 'me'].forEach(function (side) { rr[side].first = false; rr[side].last = false; });
            paintAvatarUI();
        }
        if (!s.alwaysShowAvatar) return;
        s.alwaysShowAvatar = false;
        document.body.classList.remove('always-show-avatar');
        var pill = document.getElementById('always-avatar-pill');
        var knob = document.getElementById('always-avatar-knob');
        var status = document.getElementById('always-avatar-status');
        if (pill) pill.style.background = 'var(--border-color)';
        if (knob) knob.style.right = '23px';
        if (status) status.textContent = '已关闭 — 按首/末条规则显示';
    }

    /* v91：不再重建整段聊天，只把头像显隐就地刷一遍（位置靠 CSS 变量） */
    function rerenderChat() {
        if (typeof window.syncMessageAvatars === 'function') {
            try { window.syncMessageAvatars(); } catch (e) { }
        } else if (typeof window.renderMessages === 'function') {
            try { window.renderMessages(true); } catch (e) { }
        }
    }

    function applyAvatars() {
        var r = rules();
        var root = document.documentElement;
        root.style.setProperty('--avatar-align-partner', ALIGN[r.partner.pos] || 'center');
        root.style.setProperty('--avatar-align-me', ALIGN[r.me.pos] || 'center');
        root.setAttribute('data-avatar-mode-partner', r.partner.first ? 'first' : (r.partner.last ? 'last' : 'each'));
        root.setAttribute('data-avatar-mode-me', r.me.first ? 'first' : (r.me.last ? 'last' : 'each'));
        root.setAttribute('data-avatar-first-partner', r.partner.first ? '1' : '0');
        root.setAttribute('data-avatar-last-partner', r.partner.last ? '1' : '0');
        root.setAttribute('data-avatar-first-me', r.me.first ? '1' : '0');
        root.setAttribute('data-avatar-last-me', r.me.last ? '1' : '0');
        syncPreview();
    }

    function applyAll() {
        applyBubbles();
        applyAvatars();
    }

    function isHex(v) {
        return /^#[0-9a-fA-F]{6}$/.test(v);
    }

    function normHex(v) {
        v = String(v || '').trim();
        if (v.charAt(0) !== '#') v = '#' + v;
        return v;
    }

    /* ---------- UI ---------- */

    var uiBound = false;

    function paintKey(key) {
        var o = state();
        var v = o[key];
        var dot = document.querySelector('.bz-pick-dot[data-dot="' + key + '"]');
        if (dot) dot.style.background = v;
        var native = document.querySelector('.bz-native[data-key="' + key + '"]');
        if (native && isHex(v) && native.value.toLowerCase() !== v.toLowerCase()) native.value = v;
        var hex = document.querySelector('.bz-hex[data-key="' + key + '"]');
        if (hex && document.activeElement !== hex) hex.value = v;
        document.querySelectorAll('.bz-dot[data-key="' + key + '"]').forEach(function (b) {
            b.classList.toggle('active', String(b.dataset.val).toLowerCase() === String(v).toLowerCase());
        });
        var row = document.querySelector('.bz-color[data-key="' + key + '"]');
        if (row) row.classList.toggle('empty', !v);
    }

    function setColor(key, val, persist) {
        val = normHex(val);
        if (!isHex(val)) return false;
        var o = state();
        o[key] = val.toLowerCase();
        o.touched = true;
        applyBubbles();
        paintKey(key);
        if (persist !== false) save();
        return true;
    }

    function paintSlider(id, val, suffix) {
        var el = document.getElementById('bz-' + id);
        if (el) el.value = val;
        var lab = document.getElementById('bz-' + id + '-value');
        if (lab) lab.textContent = val + (suffix || '');
    }

    function syncSliders() {
        var o = state();
        paintSlider('pad', o.padY, 'px');
        paintSlider('size', o.fontSize, 'px');
        paintSlider('radius-recv', o.radiusRecv, 'px');
        paintSlider('radius-sent', o.radiusSent, 'px');
        paintSlider('weight', o.weight, '');
        paintSideSizeUI();
    }

    /* 分侧气泡大小：外观「气泡尺寸」和聊天设置「显示」两处滑块同步显示 */
    function paintSideSizeUI() {
        var o = state();
        function setPair(sliderId, valueId, val) {
            var s = document.getElementById(sliderId);
            if (s) s.value = val;
            var v = document.getElementById(valueId);
            if (v) v.textContent = val + '%';
        }
        setPair('bz-size-recv', 'bz-size-recv-value', o.sizeRecv);
        setPair('bz-size-sent', 'bz-size-sent-value', o.sizeSent);
        setPair('bubble-size-recv-slider', 'bubble-size-recv-value', o.sizeRecv);
        setPair('bubble-size-sent-slider', 'bubble-size-sent-value', o.sizeSent);
    }

    function paintAvatarUI() {
        var r = rules();
        ['partner', 'me'].forEach(function (side) {
            var seg = document.querySelector('.bz-seg[data-side="' + side + '"]');
            if (seg) {
                seg.querySelectorAll('button').forEach(function (b) {
                    b.classList.toggle('active', b.dataset.pos === r[side].pos);
                });
            }
            document.querySelectorAll('.bz-toggle-row[data-side="' + side + '"]').forEach(function (row) {
                var on = row.dataset.mode === 'first' ? !!r[side].first : !!r[side].last;
                row.classList.toggle('on', on);
                row.dataset.state = on ? 'on' : 'off';
            });
        });
    }

    function syncAll() {
        Object.keys(DEFAULTS).forEach(function (k) {
            if (/^(recv|sent)(Bg|Border|Text)$/.test(k)) paintKey(k);
        });
        syncSliders();
        paintAvatarUI();
    }

    function bindUI() {
        if (uiBound) return;
        var panel = document.getElementById('appearance-panel-container');
        if (!panel) return;
        uiBound = true;

        panel.addEventListener('input', function (e) {
            var t = e.target;
            if (!t) return;
            if (t.classList.contains('bz-native')) {
                setColor(t.dataset.key, t.value, true);
            } else if (t.classList.contains('bz-hex')) {
                var v = normHex(t.value);
                if (isHex(v)) setColor(t.dataset.key, v, true);
            } else if (t.id === 'bz-pad' || t.id === 'bz-size' || t.id === 'bz-radius-recv' || t.id === 'bz-radius-sent' || t.id === 'bz-weight') {
                var o = state();
                var num = parseInt(t.value, 10) || 0;
                if (t.id === 'bz-pad') o.padY = num, paintSlider('pad', num, 'px');
                else if (t.id === 'bz-size') o.fontSize = num, paintSlider('size', num, 'px');
                else if (t.id === 'bz-radius-recv') o.radiusRecv = num, paintSlider('radius-recv', num, 'px');
                else if (t.id === 'bz-radius-sent') o.radiusSent = num, paintSlider('radius-sent', num, 'px');
                else if (t.id === 'bz-weight') o.weight = num, paintSlider('weight', num, '');
                o.touched = true;
                applyBubbles();
                save();
            } else if (t.id === 'bz-size-recv' || t.id === 'bz-size-sent') {
                setSideSize(t.id === 'bz-size-sent' ? 'sent' : 'recv', t.value);
            }
        });

        panel.addEventListener('change', function (e) {
            var t = e.target;
            if (t && t.classList.contains('bz-hex')) {
                if (!isHex(normHex(t.value))) {
                    t.value = state()[t.dataset.key];
                }
            }
        });

        panel.addEventListener('click', function (e) {
            var dot = e.target.closest ? e.target.closest('.bz-dot') : null;
            if (dot) {
                setColor(dot.dataset.key, dot.dataset.val, true);
                return;
            }
            var posBtn = e.target.closest ? e.target.closest('.bz-seg button') : null;
            if (posBtn) {
                var side = posBtn.parentElement.dataset.side;
                var r = rules();
                r[side].pos = posBtn.dataset.pos;
                applyAvatars();
                paintAvatarUI();
                rerenderChat();
                save();
                return;
            }
            var row = e.target.closest ? e.target.closest('.bz-toggle-row') : null;
            if (row) {
                var side2 = row.dataset.side;
                var r2 = rules();
                var mode = row.dataset.mode;
                /* v95：首/末条各自独立开关；都关 = 全部消息都显示头像 */
                if (mode === 'first') r2[side2].first = !r2[side2].first;
                else r2[side2].last = !r2[side2].last;
                relaxLegacyEach();
                applyAvatars();
                paintAvatarUI();
                /* 旧面板的「每条消息都显示头像」被联动关掉后，状态文案也刷一下 */
                try {
                    if (typeof window.__ovoSyncLegacyAvatarUI === 'function') window.__ovoSyncLegacyAvatarUI();
                } catch (err) { }
                rerenderChat();
                save();
                return;
            }
            var head = e.target.closest ? e.target.closest('.bz-fold-head') : null;
            if (head) {
                var fold = head.parentElement;
                if (fold) {
                    var open = fold.classList.toggle('open');
                    head.setAttribute('aria-expanded', open ? 'true' : 'false');
                }
            }
        });

        /* v95：聊天设置弹窗「显示」里的分侧气泡大小滑块（不在外观页容器内，单独挂 document） */
        if (!window.__ovoSideSizeBound) {
            window.__ovoSideSizeBound = true;
            document.addEventListener('input', function (e) {
                var t = e.target;
                if (!t || !t.id) return;
                if (t.id === 'bubble-size-recv-slider') setSideSize('recv', t.value);
                else if (t.id === 'bubble-size-sent-slider') setSideSize('sent', t.value);
            });
        }
    }

    /* ---------- 结构整理 ---------- */

    function movePreview() {
        var slot = document.getElementById('bz-preview-slot');
        var prev = document.getElementById('css-live-preview');
        if (!slot || !prev || slot.contains(prev)) return;
        var wrap = prev.parentElement;
        slot.appendChild(prev);
        prev.style.marginTop = '0';
        if (wrap && wrap.parentElement && !wrap.querySelector('#css-live-preview')) {
            var txt = (wrap.textContent || '').replace(prev.textContent || '', '').trim();
            if (!txt || txt.length <= 8) wrap.remove();
        }
    }

    function moveAvatarPanel() {
        var body = document.getElementById('bz-fold-avatar-body');
        var avatar = document.getElementById('appearance-panel-avatar');
        if (!body || !avatar) return;
        if (avatar.parentElement !== body) body.appendChild(avatar);
        avatar.classList.remove('appearance-sub-panel');
        avatar.style.display = 'block';
    }

    function buildCssFolds() {
        var panel = document.getElementById('appearance-panel-css');
        if (!panel || panel.dataset.bzFold === '1') return;
        panel.dataset.bzFold = '1';
        var sections = Array.prototype.slice.call(panel.querySelectorAll(':scope > .settings-section'));
        var lastBody = null;
        sections.forEach(function (sec) {
            var title = sec.querySelector(':scope > .settings-section-title');
            if (!title) return;
            var name = (title.textContent || '').trim();
            if (!name) return;
            /* 「气泡预设」不单列，直接并进「气泡 CSS」里 */
            var mergeIntoPrev = (name.indexOf('气泡预设') >= 0 && lastBody);
            var fold = document.createElement('div');
            fold.className = 'bz-fold';
            var head = document.createElement('button');
            head.type = 'button';
            head.className = 'bz-fold-head';
            head.setAttribute('aria-expanded', 'false');
            head.innerHTML = '<span class="bz-fold-title"></span><i class="bz-fold-chevron"></i>';
            head.querySelector('.bz-fold-title').textContent = name;
            var body = document.createElement('div');
            body.className = 'bz-fold-body';
            while (title.nextSibling) body.appendChild(title.nextSibling);
            sec.removeChild(title);
            if (mergeIntoPrev) {
                while (body.firstChild) lastBody.appendChild(body.firstChild);
                sec.remove();
                return;
            }
            fold.appendChild(head);
            fold.appendChild(body);
            sec.appendChild(fold);
            sec.classList.add('bz-css-section');
            lastBody = body;
        });
    }

    function boot() {
        applyAll();
        movePreview();
        moveAvatarPanel();
        buildCssFolds();
        bindUI();
        syncAll();
        var p = document.getElementById('appearance-panel-bubble');
        if (p) p.dataset.bzReady = '1';
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 800);
    setTimeout(boot, 2000);

    window.OvoBubbleStyle = { apply: applyAll, state: state, rules: rules, sync: syncAll, setSideSize: setSideSize, paintSideSize: paintSideSizeUI };
})();
