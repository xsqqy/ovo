/* ============================================================
   chat-v2.js —— 聊天界面改版（v80）
   顶部自定义条 + 设置枢纽 Settings + 外观页列表化
   改法原则：尽量不动老结构，把老顶栏整条藏起来（id 全部还在，绑定不失效）
   ============================================================ */
(function () {
    'use strict';

    if (window.__c2Booted) return;
    window.__c2Booted = true;

    function $(sel, root) { return (root || document).querySelector(sel); }
    function mk(cls, html) {
        var d = document.createElement('div');
        d.className = cls;
        if (html) d.innerHTML = html;
        return d;
    }
    function safe(fn) { try { fn(); } catch (e) { } }

    /* ================= 1. 顶部栏 ================= */

    var AVA_FALLBACK = "data:image/svg+xml;utf8," +
        "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>" +
        "<rect width='64' height='64' fill='%23F1EFF4'/>" +
        "<circle cx='32' cy='25' r='11' fill='%23C7C1D2'/>" +
        "<path d='M12 58c3-12 14-17 20-17s17 5 20 17z' fill='%23C7C1D2'/></svg>";

    function imgSrcOf(holder) {
        if (!holder) return '';
        if (holder.tagName === 'IMG') return holder.currentSrc || holder.src || '';
        var im = holder.querySelector('img');
        if (im) {
            var s = im.currentSrc || im.src || '';
            if (s && s.indexOf('data:') !== 0) return s;
        }
        var bg = holder.style && holder.style.backgroundImage || '';
        var m = bg.match(/url\("?([^")]+)"?\)/);
        if (m) return m[1];
        var im2 = holder.querySelector('img');
        return im2 ? (im2.getAttribute('src') || '') : '';
    }

    function syncNames() {
        var pn = $('#partner-name');
        var mn = $('#my-name');
        var tgt = $('#c2-name');
        if (tgt) {
            var v = pn ? (pn.textContent || '').trim() : '';
            if (v && tgt.textContent !== v) tgt.textContent = v;
        }
        var hp = $('#c2-hub-peer-name');
        if (hp && pn) hp.textContent = (pn.textContent || '').trim() || '梦角';
        var hm = $('#c2-hub-me-name');
        if (hm && mn) hm.textContent = (mn.textContent || '').trim() || '我';
        var hp2 = $('#c2-hub-peer-val');
        if (hp2 && pn) hp2.textContent = (pn.textContent || '').trim() || '梦角';
        var hm2 = $('#c2-hub-me-val');
        if (hm2 && mn) hm2.textContent = (mn.textContent || '').trim() || '我';

        var pImg = $('.c2-ava-ring img#c2-ava-peer-img');
        var mImg = $('.c2-ava-ring img#c2-ava-me-img');
        var ps = imgSrcOf($('#partner-avatar') || $('#partner-avatar-container'));
        var ms = imgSrcOf($('#my-avatar') || $('#my-avatar-container'));
        if (pImg) {
            var pv = ps || AVA_FALLBACK;
            if (pImg.getAttribute('src') !== pv) pImg.src = pv;
        }
        if (mImg) {
            var mv = ms || AVA_FALLBACK;
            if (mImg.getAttribute('src') !== mv) mImg.src = mv;
        }
    }

    function buildTopBar() {
        var header = $('.header');
        if (!header || header.dataset.c2 === '1') return;
        header.dataset.c2 = '1';
        header.classList.add('c2-on');

        var inner = header.querySelector('.header-inner');
        var legacy = mk('c2-legacy');
        if (inner) legacy.appendChild(inner);
        header.appendChild(legacy);

        var bar = mk('c2-top',
            '<button type="button" class="c2-btn c2-back" id="c2-back" aria-label="回桌面">' +
            '<svg width="11" height="18" viewBox="0 0 11 18" fill="none"><path d="M9.6 1.6 2.4 9l7.2 7.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
            '<div class="c2-name" id="c2-name">梦角</div>' +
            '<button type="button" class="c2-btn c2-more" id="c2-more" aria-label="设置">' +
            '<svg width="20" height="6" viewBox="0 0 20 6" fill="none"><circle cx="2.6" cy="3" r="2" fill="currentColor"/><circle cx="10" cy="3" r="2" fill="currentColor"/><circle cx="17.4" cy="3" r="2" fill="currentColor"/></svg>' +
            '</button>');
        header.appendChild(bar);

        var back = bar.querySelector('#c2-back');
        if (back) back.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            if (typeof window.showHomePage === 'function') window.showHomePage();
            else if (typeof window.closeHomePage === 'function') window.closeHomePage();
        });

        var name = bar.querySelector('#c2-name');
        if (name) name.addEventListener('click', function () {
            /* 头像藏起来时，点昵称看今日状态 */
            if (typeof window.reopenDailyGreeting === 'function') window.reopenDailyGreeting();
        });

        var more = bar.querySelector('#c2-more');
        if (more) more.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            var m = document.getElementById('settings-modal');
            if (m && typeof window.showModal === 'function') window.showModal(m);
            else if (m) m.style.display = 'flex';
        });

        syncNames();
        var pn = $('#partner-name');
        if (pn && window.MutationObserver) {
            new MutationObserver(syncNames).observe(pn, { childList: true, characterData: true, subtree: true });
        }
        var mn = $('#my-name');
        if (mn && window.MutationObserver) {
            new MutationObserver(syncNames).observe(mn, { childList: true, characterData: true, subtree: true });
        }
        setInterval(syncNames, 800);
    }

    /* ================= 2. Settings 枢纽 ================= */

    function buildHub() {
        var modal = document.getElementById('settings-modal');
        if (!modal) return;
        var content = modal.querySelector('.modal-content');
        if (!content || content.dataset.c2 === '1') return;
        content.dataset.c2 = '1';
        content.classList.add('c2-hub');

        var titleWrap = modal.querySelector('.modal-title');
        var titleSpan = modal.querySelector('.modal-title span');
        if (titleSpan) titleSpan.textContent = 'Settings';
        if (titleWrap) titleWrap.style.display = 'none'; /* 交给统一顶栏显示英文大标题 */

        var grid = content.querySelector('.settings-grid');

        /* --- 头像并排 --- */
        var people = mk('c2-card c2-people',
            '<button type="button" class="c2-ava" id="c2-ava-peer">' +
            '<span class="c2-ava-ring"><img id="c2-ava-peer-img" alt=""></span>' +
            '<span class="c2-ava-label" id="c2-hub-peer-name">梦角</span>' +
            '<span class="c2-ava-hint">点一下换头像</span>' +
            '</button>' +
            '<button type="button" class="c2-ava" id="c2-ava-me">' +
            '<span class="c2-ava-ring"><img id="c2-ava-me-img" alt=""></span>' +
            '<span class="c2-ava-label" id="c2-hub-me-name">我</span>' +
            '<span class="c2-ava-hint">点一下换头像</span>' +
            '</button>');

        /* --- 昵称 --- */
        var nick = mk('c2-card',
            '<button type="button" class="c2-row" id="c2-nick-peer">' +
            '<span>对方昵称</span><span class="c2-row-val" id="c2-hub-peer-val">梦角</span>' +
            '<svg class="c2-chev" viewBox="0 0 7 12" fill="none"><path d="M1 1 6 6 1 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
            '</button>' +
            '<button type="button" class="c2-row" id="c2-nick-me">' +
            '<span>我的昵称</span><span class="c2-row-val" id="c2-hub-me-val">我</span>' +
            '<svg class="c2-chev" viewBox="0 0 7 12" fill="none"><path d="M1 1 6 6 1 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
            '</button>');

        /* --- 日夜 & 质感（从外观页搬过来） --- */
        var segs = mk('c2-card c2-segs');
        ['appearance-mode-seg', 'appearance-surface-seg'].forEach(function (id) {
            var seg = document.getElementById(id);
            var block = seg && seg.closest ? seg.closest('.ios-switch-block') : null;
            if (block) segs.appendChild(block);
        });

        /* --- 聊天日夜（只影响聊天界面） --- */
        var night = mk('c2-card c2-night',
            '<div class="c2-night-row"><span>聊天日夜</span>' +
            '<div class="c2-seg" id="c2-night-seg">' +
            '<button type="button" data-n="0" class="active">日间</button>' +
            '<button type="button" data-n="1">夜间</button>' +
            '</div></div>');

        var anchor = grid || content.querySelector('.modal-buttons');
        content.insertBefore(people, anchor || null);
        content.insertBefore(nick, anchor || null);
        content.insertBefore(segs, anchor || null);

        if (grid) {
            if (grid.parentNode) grid.parentNode.insertBefore(night, grid.nextSibling);
        } else {
            content.insertBefore(night, anchor || null);
        }

        /* 事件 */
        var peerAva = people.querySelector('#c2-ava-peer');
        if (peerAva) peerAva.addEventListener('click', function () {
            var t = document.getElementById('partner-avatar');
            if (t) t.click();
        });
        var meAva = people.querySelector('#c2-ava-me');
        if (meAva) meAva.addEventListener('click', function () {
            var t = document.getElementById('my-avatar');
            if (t) t.click();
        });
        var nickPeer = nick.querySelector('#c2-nick-peer');
        if (nickPeer) nickPeer.addEventListener('click', function () {
            var t = document.getElementById('partner-name');
            if (t) t.click();
        });
        var nickMe = nick.querySelector('#c2-nick-me');
        if (nickMe) nickMe.addEventListener('click', function () {
            var t = document.getElementById('my-name');
            if (t) t.click();
        });

        night.addEventListener('click', function (e) {
            var b = e.target.closest ? e.target.closest('button[data-n]') : null;
            if (!b) return;
            Array.prototype.forEach.call(night.querySelectorAll('button'), function (x) { x.classList.remove('active'); });
            b.classList.add('active');
            if (b.dataset.n === '1') document.documentElement.setAttribute('data-chat-night', '1');
            else document.documentElement.removeAttribute('data-chat-night');
            try { localStorage.setItem('c2_chat_night', b.dataset.n); } catch (err) { }
        });
        try {
            if (localStorage.getItem('c2_chat_night') === '1') {
                document.documentElement.setAttribute('data-chat-night', '1');
                var nb = night.querySelector('button[data-n="1"]');
                if (nb) {
                    Array.prototype.forEach.call(night.querySelectorAll('button'), function (x) { x.classList.remove('active'); });
                    nb.classList.add('active');
                }
            }
        } catch (err) { }

        syncNames();
    }

    /* ================= 3. 外观页：列表化 + 标题英文 ================= */

    function buildAppearance() {
        var modal = document.getElementById('appearance-modal');
        if (!modal) return;
        var span = modal.querySelector('.modal-title span');
        if (span) span.textContent = 'Appearance';
        var tw = modal.querySelector('.modal-title');
        if (tw) tw.style.display = 'none';

        var grid = modal.querySelector('#appearance-nav-grid');
        if (grid && grid.dataset.c2 !== '1') {
            grid.dataset.c2 = '1';
            var names = {
                theme: '主题配色',
                'font-bg': '背景和字体',
                'bubble-css': '气泡和 CSS',
                avatar: '聊天头像'
            };
            Array.prototype.forEach.call(grid.querySelectorAll('.settings-card'), function (card, i) {
                var oc = card.getAttribute('onclick') || '';
                var key = (oc.match(/'([^']+)'/) || [])[1];
                var label = card.querySelector('span');
                if (label && names[key]) label.textContent = names[key];
            });

            /* 头像框设置：独立一行，进到聊天头像面板的头像框区域 */
            var frame = document.createElement('div');
            frame.className = 'settings-card';
            frame.style.cursor = 'pointer';
            frame.innerHTML = '<i class="fas fa-id-badge"></i><span>头像框设置</span>';
            frame.addEventListener('click', function () {
                if (typeof window.showAppearancePanel === 'function') window.showAppearancePanel('avatar');
                setTimeout(function () {
                    var sec = document.querySelector('#appearance-panel-avatar .settings-section-title');
                    var all = document.querySelectorAll('#appearance-panel-avatar .settings-section-title');
                    for (var i = 0; i < all.length; i++) {
                        if ((all[i].textContent || '').indexOf('头像框') >= 0) { all[i].scrollIntoView({ block: 'start' }); break; }
                    }
                }, 200);
            });
            grid.appendChild(frame);
        }
    }

    /* ================= 4. 其它页面标题英文化 ================= */
    function englishTitles() {
        var map = {
            'chat-modal': 'Chat',
            'advanced-modal': 'Advanced',
            'data-modal': 'Data',
            'session-modal': 'Sessions',
            'theme-editor-modal': 'Theme'
        };
        Object.keys(map).forEach(function (id) {
            var m = document.getElementById(id);
            if (!m) return;
            var s = m.querySelector('.modal-title span');
            if (s) s.textContent = map[id];
            var tw = m.querySelector('.modal-title');
            if (tw) tw.style.display = 'none';
        });
    }

    function boot() {
        safe(buildTopBar);
        safe(buildHub);
        safe(buildAppearance);
        safe(englishTitles);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 500);
    setTimeout(boot, 1600);
    window.__c2Rebuild = boot;
})();
