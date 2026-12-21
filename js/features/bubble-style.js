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
        padY: 6,
        fontSize: 17,
        radiusRecv: 9,
        radiusSent: 9,
        weight: 400
    };

    var AVATAR_DEFAULT = {
        partner: { pos: 'center', mode: 'first' },
        me: { pos: 'center', mode: 'first' }
    };

    function S() {
        if (!window.settings) window.settings = {};
        return window.settings;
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
        return o;
    }

    function rules() {
        var s = S();
        if (!s.avatarRules || typeof s.avatarRules !== 'object') s.avatarRules = {};
        /* 老设置里只有全局头像位置：第一次迁移时继承过来，避免升级后位置被重置成居中 */
        var legacyPos = s.inChatAvatarPosition || AVATAR_DEFAULT.partner.pos;
        ['partner', 'me'].forEach(function (side) {
            if (!s.avatarRules[side] || typeof s.avatarRules[side] !== 'object') {
                s.avatarRules[side] = { pos: legacyPos, mode: AVATAR_DEFAULT[side].mode };
            }
            if (!s.avatarRules[side].pos) s.avatarRules[side].pos = legacyPos;
            if (!s.avatarRules[side].mode) s.avatarRules[side].mode = AVATAR_DEFAULT[side].mode;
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
        r.style.setProperty('--bz-pad-y', o.padY + 'px');
        r.style.setProperty('--bz-size', o.fontSize + 'px');
        r.style.setProperty('--bz-weight', String(o.weight));
        r.style.setProperty('--bz-r-sent', o.radiusSent + 'px');
        r.style.setProperty('--bz-r-recv', o.radiusRecv + 'px');
        if (o.touched) r.setAttribute('data-bz', '1');
    }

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

    /* 旧的「每条消息都显示头像」会压过首/末条规则：动新开关时就把它关掉 */
    function relaxLegacyEach() {
        var s = S();
        if (!s.alwaysShowAvatar) return;
        s.alwaysShowAvatar = false;
        document.body.classList.remove('always-show-avatar');
        var pill = document.getElementById('always-avatar-pill');
        var knob = document.getElementById('always-avatar-knob');
        var status = document.getElementById('always-avatar-status');
        if (pill) pill.style.background = 'var(--border-color)';
        if (knob) knob.style.right = '23px';
        if (status) status.textContent = '已关闭 — 仅首条消息显示';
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
        root.setAttribute('data-avatar-mode-partner', r.partner.mode || 'first');
        root.setAttribute('data-avatar-mode-me', r.me.mode || 'first');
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
                row.classList.toggle('on', row.dataset.mode === r[side].mode);
                row.dataset.state = row.dataset.mode === r[side].mode ? 'on' : 'off';
            });
        });
    }

    function syncAll() {
        Object.keys(DEFAULTS).forEach(function (k) {
            if (/^(recv|sent)(Bg|Border)$/.test(k)) paintKey(k);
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
                r2[side2].mode = (r2[side2].mode === mode) ? 'each' : mode;
                relaxLegacyEach();
                applyAvatars();
                paintAvatarUI();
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

    window.OvoBubbleStyle = { apply: applyAll, state: state, rules: rules, sync: syncAll };
})();
