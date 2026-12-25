/* ============================================================
   chat-v2.js —— 聊天界面改版（v80）
   顶部自定义条 + 设置枢纽 Settings + 外观页列表化
   改法原则：尽量不动老结构，把老顶栏整条藏起来（id 全部还在，绑定不失效）
   ============================================================ */
(function () {
    'use strict';

    if (window.__c2Booted) return;
    window.__c2Booted = true;

    var chatNightTimer = null;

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
        /* v138：回复期间顶栏昵称显示「对方正在输入中……」，不让昵称同步覆盖 */
        if (tgt && !window.__ovoPartnerTypingOn) {
            var v = pn ? (pn.textContent || '').trim() : '';
            if (v && tgt.textContent !== v) tgt.textContent = v;
        }
        var hp = $('#c2-hub-peer-name');
        if (hp && pn) { var hpv = (pn.textContent || '').trim() || '梦角'; if (hp.textContent !== hpv) hp.textContent = hpv; }
        var hm = $('#c2-hub-me-name');
        if (hm && mn) { var hmv = (mn.textContent || '').trim() || '我'; if (hm.textContent !== hmv) hm.textContent = hmv; }
        var hp2 = $('#c2-hub-peer-val');
        if (hp2 && pn) { var hp2v = (pn.textContent || '').trim() || '梦角'; if (hp2.textContent !== hp2v) hp2.textContent = hp2v; }
        var hm2 = $('#c2-hub-me-val');
        if (hm2 && mn) { var hm2v = (mn.textContent || '').trim() || '我'; if (hm2.textContent !== hm2v) hm2.textContent = hm2v; }

        var topAva = $('#c2-top-peer-ava');
        if (topAva) {
            var tps = imgSrcOf($('#partner-avatar') || $('#partner-avatar-container')) || AVA_FALLBACK;
            if (topAva.getAttribute('src') !== tps) topAva.src = tps;
        }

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
            '<div class="c2-left">' +
            '<button type="button" class="c2-btn c2-back" id="c2-back" aria-label="回消息列表">' +
            '<svg data-vte-ico="back" width="11" height="18" viewBox="0 0 11 18" fill="none"><path d="M9.6 1.6 2.4 9l7.2 7.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
            '<span class="c2-top-avatar"><img id="c2-top-peer-ava" alt=""></span>' +
            '<div class="c2-name" id="c2-name">梦角</div>' +
            '</div>' +
            '<button type="button" class="c2-btn c2-more" id="c2-more" aria-label="设置">' +
            '<svg data-vte-ico="menu" width="19" height="14" viewBox="0 0 19 14" fill="none"><path d="M1.2 2h16.6M1.2 7h16.6M1.2 12h16.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>' +
            '</button>');
        header.appendChild(bar);

        var back = bar.querySelector('#c2-back');
        if (back) back.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            /* 聊天页的上一级是消息列表；消息列表再退出才回桌面 */
            if (window.OVOMessageApp && typeof window.OVOMessageApp.closeToChat === 'function' &&
                typeof window.OVOMessageApp.open === 'function') {
                window.OVOMessageApp.closeToChat();
                window.OVOMessageApp.open();
                return;
            }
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
        /* v91：不再每 800ms 轮询，统一交给下面那个低频 tick（且只在页面可见时跑） */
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
            '<button type="button" data-n="0">日间</button>' +
            '<button type="button" data-n="1">夜间</button>' +
            '<button type="button" data-n="auto">自动</button>' +
            '</div></div>' +
            '<div class="c2-night-hint" id="c2-night-hint">自动：20:30–06:30 夜间，只影响聊天界面</div>');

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

        var CHAT_NIGHT_KEY = 'c2_chat_night_mode';

        function chatNightByTime() {
            var now = new Date();
            var t = now.getHours() * 60 + now.getMinutes();
            return t >= 1230 || t < 390; // 20:30 - 06:30
        }

        function paintChatNight(mode, persist) {
            var isNight = mode === '1' || (mode === 'auto' && chatNightByTime());
            if (isNight) document.documentElement.setAttribute('data-chat-night', '1');
            else document.documentElement.removeAttribute('data-chat-night');

            /* 夜间只用行内 !important 锁文字和图标色；背景不在这里写死。
               自定义的蓝色 / 图片由 v135 的暗色叠加层保留色相、只压暗，
               不再整块替换成固定黑色。 */
            var nightTargets = {
                '#chat-container': ['color:#EDEAF2'],
                '.main-chat-area': ['color:#EDEAF2'],
                '.header': ['color:#EDEAF2'],
                '.c2-top': ['color:#EDEAF2'],
                '#c2-name': ['color:#EDEAF2'],
                '#c2-back': ['color:#EDEAF2'],
                '#c2-more': ['color:#EDEAF2'],
                '.input-area-wrapper': ['color:#EDEAF2', 'border-top-color:rgba(255,255,255,.08)'],
                '.input-area': ['color:#EDEAF2', 'border-color:transparent'],
                '#message-input': ['background:transparent', 'color:#EDEAF2'],
                '#send-btn': ['color:#EDEAF2', 'border-radius:999px'],
                '#collapse-expand-btn': ['color:#CFC9D8', 'background:transparent'],
                '#attachment-btn': ['color:#CFC9D8', 'background:transparent']
            };
            delete nightTargets['#surprise'];
            var applyImportant = function (el, decls) {
                if (!el || !el.style) return;
                decls.forEach(function (decl) {
                    var i = decl.indexOf(':');
                    if (i < 0) return;
                    el.style.setProperty(decl.slice(0, i), decl.slice(i + 1), 'important');
                });
            };
            var undoImportant = function () {
                /* 同时清掉旧版 v134 曾写入的固定背景，避免升级后残留 */
                var map = {
                    '#chat-container': ['background-color', 'background-image', 'color'],
                    '.main-chat-area': ['background-color', 'background-image', 'color'],
                    '.header': ['background', 'background-image', 'border-bottom', 'box-shadow', 'color'],
                    '.c2-top': ['background', 'background-image', 'color'],
                    '#c2-name': ['color'],
                    '#c2-back': ['color'],
                    '#c2-more': ['color'],
                    '.input-area-wrapper': ['background', 'background-image', 'border-top-color', 'color'],
                    '.input-area': ['background', 'border-color', 'color'],
                    '#message-input': ['background', 'color'],
                    '#send-btn': ['background', 'color', 'border-radius'],
                    '#collapse-expand-btn': ['background', 'color'],
                    '#attachment-btn': ['background', 'color']
                };
                Object.keys(map).forEach(function (sel) {
                    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
                        map[sel].forEach(function (prop) { el.style.removeProperty(prop); });
                    });
                });
            };

            if (isNight) {
                Object.keys(nightTargets).forEach(function (sel) {
                    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
                        applyImportant(el, nightTargets[sel]);
                    });
                });
                Array.prototype.forEach.call(document.querySelectorAll('#send-btn svg, #c2-back svg, #c2-more svg, #collapse-expand-btn svg, #attachment-btn svg'), function (svg) {
                    svg.style.setProperty('stroke', 'currentColor', 'important');
                    svg.style.removeProperty('color');
                });
                Array.prototype.forEach.call(document.querySelectorAll('.message-sent, .message-received'), function (b) {
                    b.style.setProperty('color', '#E8E3EF', 'important');
                });
            } else {
                undoImportant();
                Array.prototype.forEach.call(document.querySelectorAll('#send-btn svg, #c2-back svg, #c2-more svg, #collapse-expand-btn svg, #attachment-btn svg'), function (svg) {
                    svg.style.removeProperty('stroke');
                    svg.style.removeProperty('color');
                });
                Array.prototype.forEach.call(document.querySelectorAll('.message-sent, .message-received'), function (b) {
                    ['color'].forEach(function (prop) { b.style.removeProperty(prop); });
                });
            }

            Array.prototype.forEach.call(night.querySelectorAll('button'), function (x) {
                x.classList.toggle('active', x.getAttribute('data-n') === mode);
            });

            var hint = document.getElementById('c2-night-hint');
            if (hint) {
                hint.textContent = mode === 'auto'
                    ? ('自动 · 当前' + (isNight ? '夜间' : '日间') + '（20:30–06:30 夜间）')
                    : '只影响聊天界面，不影响桌面';
            }

            if (persist) {
                try { localStorage.setItem(CHAT_NIGHT_KEY, mode); } catch (err) { }
            }
        }

        night.addEventListener('click', function (e) {
            var b = e.target.closest ? e.target.closest('button[data-n]') : null;
            if (!b) return;
            paintChatNight(b.getAttribute('data-n'), true);
        });

        var savedNightMode = '';
        try { savedNightMode = localStorage.getItem(CHAT_NIGHT_KEY) || ''; } catch (err) { }
        if (!savedNightMode) {
            try {
                savedNightMode = localStorage.getItem('c2_chat_night') === '1' ? '1' : '0';
            } catch (err) { savedNightMode = '0'; }
        }
        if (['0', '1', 'auto'].indexOf(savedNightMode) < 0) savedNightMode = '0';
        paintChatNight(savedNightMode, false);

        if (chatNightTimer) clearInterval(chatNightTimer);
        chatNightTimer = setInterval(function () {
            var m = '';
            try { m = localStorage.getItem(CHAT_NIGHT_KEY) || ''; } catch (err) { }
            if (m === 'auto') paintChatNight(m, false);
        }, 30000);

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

            /* 头像框入口已并入「气泡和 CSS → 聊天头像」收纳，不再单列 */
        }
    }

    /* ================= 4. 页面标题英文化 + 标题即返回 ================= */
    var TITLES = {
        'settings-modal': 'Settings',
        'appearance-modal': 'Appearance',
        'chat-modal': 'Chat',
        'advanced-modal': 'Advanced',
        'data-modal': 'Data',
        'stats-modal': 'Stats',
        'session-modal': 'Sessions',
        'custom-replies-modal': 'Replies',
        'theme-editor-modal': 'Appearance',
        'diary-modal': 'Diary',
        'mood-modal': 'Mood',
        'accounting-modal': 'Ledger',
        'moyu-modal': 'Moyu',
        'call-records-modal': 'Calls',
        'group-chat-modal': 'Group',
        'group-member-edit-modal': 'Member',
        'envelope-modal': 'Letters',
        'fortune-lenormand-modal': 'Fortune'
    };
    /* 让页面装饰（page-mode）建顶栏时就能拿到同一个词，避免先中文再变英文 */
    window.OVO_PAGE_TITLES = TITLES;

    var PANEL_TITLES = {
        '主题配色': 'Theme',
        '背景和字体': 'Fonts',
        '气泡和 CSS': 'Bubbles',
        '聊天头像': 'Avatars',
        '头像框': 'Frames',
        '背景 & 字体': 'Fonts',
        '气泡 & CSS': 'Bubbles'
    };

    function pageInk() {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        return dark ? '#0E0E11' : '#FFFFFF';
    }

    /* v94：必须幂等！以前每次都重写 modal.style（background + background-color），
       WebKit 里同值重写也会再派发一次 style 属性变更 → watchAppearance 的 MutationObserver
       又排一个 setTimeout(tidyAppearance) → tidyAppearance 末尾又调 titled→paintPage……
       iOS 上变成每秒上千次的死循环，整站被拖到卡死/被系统回收。现在同一种墨色只画一次。 */
    function paintPage(modal) {
        if (!modal) return;
        var bg = pageInk();
        /* 同一种墨色 + 上一次确实写进了行内样式 → 直接跳过，不碰 style 属性 */
        if (modal.dataset.ovoInk === bg &&
            modal.style.getPropertyPriority('background-color') === 'important' &&
            modal.style.getPropertyValue('background-color')) return;
        modal.dataset.ovoInk = bg;
        modal.style.setProperty('background', bg, 'important');
        modal.style.setProperty('background-color', bg, 'important');
        var content = modal.querySelector(':scope > .modal-content');
        if (content) {
            content.style.setProperty('background', bg, 'important');
            content.style.setProperty('background-color', bg, 'important');
        }
        var bar = modal.querySelector(':scope > .ovo-topbar');
        if (bar) bar.style.setProperty('background', bg, 'important');
    }

    function titled(modal) {
        paintPage(modal);
        var bar = modal.querySelector(':scope > .ovo-topbar');
        if (!bar) return;
        /* 顶栏只有大标题是返回键（箭头按设计隐藏）：整页只绑一次 */
        var t = bar.querySelector('.ovo-title');
        if (t && t.dataset.c2bind !== '1') {
            t.dataset.c2bind = '1';
            t.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                var b = bar.querySelector('.ovo-back');
                if (b) b.click();
            });
        }
    }

    function englishTitles() {
        Object.keys(TITLES).forEach(function (id) {
            var m = document.getElementById(id);
            if (!m) return;
            /* 同一大类只用同一个词：外观下的所有子页都叫 Appearance */
            var pageName = TITLES[id];
            var s = m.querySelector('.modal-title span');
            if (s && s.textContent !== pageName) s.textContent = pageName;
            var tw = m.querySelector('.modal-title');
            if (tw && tw.style.display !== 'none') tw.style.display = 'none';
            if (!m.querySelector(':scope > .ovo-topbar') && window.OVOPageMode && window.OVOPageMode.decorate) {
                try { window.OVOPageMode.decorate(m); } catch (e) {}
            }
            var ot = m.querySelector(':scope > .ovo-topbar .ovo-title');
            if (ot && ot.textContent !== pageName) ot.textContent = pageName;

            /* 内容里自带的标题也一起英文化 */
            var csTitle = m.querySelector('.cs-header-title');
            if (csTitle && id === 'chat-modal') {
                var icon = csTitle.querySelector('.cs-header-icon');
                if (icon) icon.style.display = 'none';
                var walker = csTitle.childNodes;
                for (var i = 0; i < walker.length; i++) {
                    if (walker[i].nodeType === 3 && walker[i].nodeValue.trim()) walker[i].nodeValue = '';
                }
                if (!csTitle.querySelector('.c2-en-title')) {
                    var en = document.createElement('span');
                    en.className = 'c2-en-title';
                    en.textContent = 'Chat';
                    csTitle.appendChild(en);
                }
            }
            var dmTitle = m.querySelector('.dm-topbar-title');
            if (dmTitle && id === 'data-modal' && dmTitle.textContent !== 'Data') dmTitle.textContent = 'Data';
            titled(m);
        });
    }

    /* 子页面：进来先把外观首页那排导航与画廊条收掉，标题换英文，预览挪位 */
    function tidyAppearance() {
        var modal = document.getElementById('appearance-modal');
        if (!modal) return;

        var box = document.getElementById('appearance-panel-container');
        var subOpen = !!(box && getComputedStyle(box).display !== 'none');
        var nav = document.getElementById('appearance-nav-grid');
        var gal = document.getElementById('gallery-banner-entry');
        if (nav) nav.style.display = subOpen ? 'none' : '';
        if (gal) gal.style.display = subOpen ? 'none' : 'flex';

        /* 气泡 CSS 页：实时预览提到最上面 */
        if (subOpen) {
            var bubblePanel = document.getElementById('appearance-panel-bubble');
            var prev = document.getElementById('css-live-preview');
            if (bubblePanel && prev && prev.dataset.c2top !== '1') {
                prev.dataset.c2top = '1';
                var wrap = prev.parentElement;
                if (wrap && wrap.parentElement === bubblePanel) {
                    bubblePanel.insertBefore(wrap, bubblePanel.firstChild);
                }
            }
        }

        /* 标题固定叫 Appearance：外观下面所有子页共享同一个词 */
        var barTitle = modal.querySelector(':scope > .ovo-topbar .ovo-title');
        if (barTitle && barTitle.textContent !== 'Appearance') barTitle.textContent = 'Appearance';

        titled(modal);
    }

    function watchAppearance() {
        var modal = document.getElementById('appearance-modal');
        if (!modal || modal.dataset.c2watch === '1') return;
        modal.dataset.c2watch = '1';
        /* v94：防自触发。签名（class + style 原文）没变就不重复排队；
           哪怕某处又去写了一遍同样的 style（WebKit 会照样派发属性变更），也不会再绕圈 */
        var lastSig = (modal.getAttribute('class') || '') + '|' + (modal.getAttribute('style') || '');
        if (window.MutationObserver) {
            new MutationObserver(function () {
                var s = (modal.getAttribute('class') || '') + '|' + (modal.getAttribute('style') || '');
                if (s === lastSig) return;
                lastSig = s;
                setTimeout(tidyAppearance, 0);
            }).observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
        }
        setTimeout(tidyAppearance, 0);
    }

    function hookAppearance() {
        if (window.__c2AppHooked) return;
        window.__c2AppHooked = true;
        var origShow = window.showAppearancePanel;
        if (typeof origShow === 'function') {
            window.showAppearancePanel = function () {
                var r = origShow.apply(this, arguments);
                setTimeout(tidyAppearance, 0);
                return r;
            };
        }
        var origHide = window.hideAppearancePanel;
        if (typeof origHide === 'function') {
            window.hideAppearancePanel = function () {
                var r = origHide.apply(this, arguments);
                setTimeout(tidyAppearance, 0);
                return r;
            };
        }
        var box = document.getElementById('appearance-panel-container');
        if (box && window.MutationObserver) {
            new MutationObserver(function () { setTimeout(tidyAppearance, 0); })
                .observe(box, { attributes: true, attributeFilter: ['style'] });
        }
    }

    /* ================= 5. 今日状态：在线状态 + 火花天数 ================= */
    function buildDaily() {
        var mood = document.getElementById('dg-mood-panel');
        if (!mood) return;
        if (mood.dataset.c2 !== '1') {
            mood.dataset.c2 = '1';
            var online = mk('c2-dg-online',
                '<span class="c2-dot"></span>' +
                '<span class="c2-dg-online-label">在线状态</span>' +
                '<span class="c2-dg-online-val" id="c2-dg-online-val">在线</span>');
            mood.parentNode.insertBefore(online, mood.nextSibling);
        }
        var grid = document.querySelector('#daily-greeting-modal .dg-info-grid');
        if (grid && grid.dataset.c2 !== '1') {
            grid.dataset.c2 = '1';
            var cell = mk('dg-info-cell',
                '<div class="dg-info-cell-icon">' +
                '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-color)" stroke-width="1.5">' +
                '<path d="M12 22c4.2 0 7-2.6 7-6 0-2.4-1.2-4.2-2.6-6C14.6 7.6 13 6 13 3c-1 2-6 4-6 9 0 4 2 10 5 10z"/></svg></div>' +
                '<div class="dg-info-cell-label">火花天数</div>' +
                '<div class="dg-info-cell-val" id="c2-dg-spark">0 天</div>');
            grid.appendChild(cell);
        }
        syncDaily();
    }

    function sparkDays() {
        try {
            var raw = localStorage.getItem('chat_streak_data');
            if (raw) {
                var d = JSON.parse(raw);
                if (d && d.currentStreak !== undefined && d.currentStreak !== null) return String(d.currentStreak);
            }
        } catch (e) { }
        try {
            var b = document.getElementById('spark-badge');
            var t = b ? (b.textContent || '').trim() : '';
            if (t) return t;
            if (window.SparkApp) {
                if (typeof window.SparkApp.getDays === 'function') {
                    var v = window.SparkApp.getDays();
                    if (v !== undefined && v !== null && v !== '') return String(v);
                }
                if (window.SparkApp.state && window.SparkApp.state.days !== undefined) return String(window.SparkApp.state.days);
            }
            if (typeof window.getSparkDays === 'function') {
                var v2 = window.getSparkDays();
                if (v2 !== undefined && v2 !== null && v2 !== '') return String(v2);
            }
        } catch (e) { }
        return '';
    }

    function syncDaily() {
        var ps = document.getElementById('partner-status');
        var v = ps ? (ps.textContent || '').trim() : '';
        var t = document.getElementById('c2-dg-online-val');
        if (t) t.textContent = v || '在线';
        var s = document.getElementById('c2-dg-spark');
        if (s) {
            var d = sparkDays();
            s.textContent = (d && d !== '0' ? d : '0') + ' 天';
        }
    }

    /* ================= 6. 底部收纳区：会话管理挪到通话旁边 ================= */
    function buildExtras() {
        var grid = document.querySelector('.wx-extras-grid');
        if (!grid || document.getElementById('c2-session-extra')) return;
        var item = mk('wx-extra-item',
            '<div class="wx-extra-icon"><i class="fas fa-list-ul"></i></div>' +
            '<div class="wx-extra-label">会话</div>');
        item.id = 'c2-session-extra';
        item.addEventListener('click', function () {
            var panel = document.getElementById('collapsed-extras-panel');
            var btn = document.getElementById('collapse-expand-btn');
            if (panel) panel.style.display = 'none';
            if (btn) btn.classList.remove('open');
            var m = document.getElementById('session-modal');
            if (m && typeof window.showModal === 'function') window.showModal(m);
        });
        var exitItem = grid.querySelector('.wx-extra-item:last-child');
        var callBtn = grid.querySelector('#collapsed-call-btn');
        var ref = exitItem || null;
        if (callBtn && callBtn.nextSibling) ref = callBtn.nextSibling;
        grid.insertBefore(item, ref);
    }

    /* ================= 7. 聊天设置里的「昵称」页去掉（已搬到 Settings） ===== */
    function hideNickTab() {
        var tab = document.querySelector('.cs-tab[data-panel="cs-panel-names"]');
        if (tab) tab.style.display = 'none';
        var panel = document.getElementById('cs-panel-names');
        if (panel) panel.style.display = 'none';
    }

    function repaintAll() {
        Object.keys(TITLES).forEach(function (id) {
            var m = document.getElementById(id);
            if (m && m.classList.contains('ovo-page')) paintPage(m);
        });
    }

    function watchTheme() {
        if (window.MutationObserver) {
            new MutationObserver(repaintAll).observe(document.documentElement, {
                attributes: true, attributeFilter: ['data-theme', 'data-surface', 'class']
            });
        }
    }

    /* ---------- 输入区：图标与位置 ---------- */
    function inputIcons() {
        var wrap = document.querySelector('.input-area');
        if (!wrap) return;
        var collapseBtn = document.getElementById('collapse-expand-btn');
        var attach = document.getElementById('attachment-btn');
        var send = document.getElementById('send-btn');
        var buttons = wrap.querySelector('.input-buttons');

        /* 图片按钮挪到右侧、发送按钮前面 */
        if (attach && buttons && send && attach.parentNode !== buttons) {
            buttons.insertBefore(attach, send);
        }
        if (collapseBtn) {
            collapseBtn.style.setProperty('display', 'inline-flex', 'important');
        }

        var gray = 'currentColor';
        if (collapseBtn && collapseBtn.dataset.c2svg !== 'v134') {
            collapseBtn.dataset.c2svg = 'v134';
            collapseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="' + gray + '" stroke-width="2.3" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M6.1 17.9L17.9 6.1"/></svg>';
        }
        if (attach && attach.dataset.c2svg !== 'v134') {
            attach.dataset.c2svg = 'v134';
            attach.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="' + gray + '" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.4"/><circle cx="9.1" cy="9.6" r=".9" fill="' + gray + '" stroke="none"/><circle cx="14.9" cy="9.6" r=".9" fill="' + gray + '" stroke="none"/><path d="M8.5 13.4c.9 1.6 2 2.4 3.5 2.4s2.6-.8 3.5-2.4"/></svg>';
        }
        if (send && send.dataset.c2svg !== 'v134') {
            send.dataset.c2svg = 'v134';
            send.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="' + gray + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19.2V5.6"/><path d="M6.2 11.2L12 5.4l5.8 5.8"/></svg>';
        }

        /* 输入框提示语：韩语 */
        var inp = document.getElementById('message-input');
        if (inp) inp.setAttribute('placeholder', '메시지를 보내주세요');
    }

    /* ---------- 消息长按：气泡上方的浮动操作条（定位不裁切） ---------- */
    var floatBar = null;
    function closeFloat() {
        if (floatBar && floatBar.parentNode) floatBar.parentNode.removeChild(floatBar);
        floatBar = null;
    }
    function openFloat(wrapper) {
        if (document.body.classList.contains('batch-delete-mode')) return;
        var actions = wrapper.querySelector('.message-meta-actions');
        if (!actions) return;
        closeFloat();
        var bubble = wrapper.querySelector('.message-sent, .message-received') || wrapper;
        var rect = bubble.getBoundingClientRect();

        floatBar = document.createElement('div');
        floatBar.className = 'c2-actionfloat';
        Array.prototype.forEach.call(actions.children, function (btn) {
            var copy = btn.cloneNode(true);
            copy.addEventListener('click', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                btn.click();
                closeFloat();
            });
            floatBar.appendChild(copy);
        });
        /* v147：长按浮条末尾追加「多选」，进入批量删除 */
        var multi = document.createElement('button');
        multi.type = 'button';
        multi.className = 'c2-multi-select';
        multi.textContent = '多选';
        multi.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            if (window.OVOBatchDelete) window.OVOBatchDelete.enter(wrapper.dataset.id);
            closeFloat();
        });
        floatBar.appendChild(multi);
        document.body.appendChild(floatBar);

        var bw = floatBar.offsetWidth;
        var bh = floatBar.offsetHeight;
        var isSent = !!(wrapper.classList.contains('sent') || bubble.classList.contains('message-sent'));
        /* 左侧气泡：功能条从气泡左边往右排；右侧气泡：从气泡右边往左排 */
        var left = isSent ? (rect.right - bw) : rect.left;
        left = Math.max(8, Math.min(left, window.innerWidth - bw - 8));
        var top = rect.top - bh - 8;
        if (top < 64) top = Math.min(rect.bottom + 8, window.innerHeight - bh - 8);
        floatBar.style.left = left + 'px';
        floatBar.style.top = top + 'px';
    }
    function hookLongPress() {
        var container = document.getElementById('chat-container');
        if (!container || container.dataset.c2lp) return;
        container.dataset.c2lp = '1';
        var timer = null;
        var startX = 0, startY = 0;

        /* v95：长按气泡不要弹系统菜单（拷贝 / 查询 / 翻译 / 搜索网页…），只由我们自己的浮条接管 */
        container.addEventListener('contextmenu', function (e) {
            var w = e.target && e.target.closest ? e.target.closest('.message-wrapper') : null;
            if (w) { e.preventDefault(); }
        });
        container.addEventListener('selectstart', function (e) {
            var w = e.target && e.target.closest ? e.target.closest('.message-wrapper') : null;
            if (w) { e.preventDefault(); }
        });
        container.addEventListener('dragstart', function (e) {
            var w = e.target && e.target.closest ? e.target.closest('.message-wrapper') : null;
            if (w) { e.preventDefault(); }
        });

        container.addEventListener('touchstart', function (e) {
            var wrapper = e.target.closest ? e.target.closest('.message-wrapper') : null;
            if (!wrapper || e.target.closest('.message-meta-actions')) return;
            var t = e.touches[0];
            startX = t.clientX; startY = t.clientY;
            clearTimeout(timer);
            timer = setTimeout(function () { openFloat(wrapper); }, 420);
        }, { passive: true });

        container.addEventListener('touchmove', function (e) {
            var t = e.touches[0];
            if (Math.abs(t.clientX - startX) > 8 || Math.abs(t.clientY - startY) > 8) clearTimeout(timer);
        }, { passive: true });
        container.addEventListener('touchend', function () { clearTimeout(timer); }, { passive: true });
        container.addEventListener('touchcancel', function () { clearTimeout(timer); }, { passive: true });

        document.addEventListener('touchstart', function (e) {
            if (floatBar && !floatBar.contains(e.target)) closeFloat();
        }, { passive: true });
        container.addEventListener('scroll', closeFloat, { passive: true });
    }

    /* v95：把引用预览条从输入框「上方」搬进输入框内部（成为输入框第一行） */
    function hookReplyInside() {
        var rp = document.getElementById('reply-preview-container');
        var area = document.querySelector('.main-chat-area .input-area') || document.querySelector('.input-area');
        if (!rp || !area) return;
        if (rp.parentElement !== area) {
            area.insertBefore(rp, area.firstChild);
        }
        if (!area.dataset.rpHooked) {
            area.dataset.rpHooked = '1';
            area.classList.toggle('reply-on', rp.childElementCount > 0 && getComputedStyle(rp).display !== 'none');
        }
    }

    /* 键盘弹起后：壳子缩短，把最新消息顶到输入框上方 */
    function hookKeyboard() {
        if (window.__c2KbHooked) return;
        window.__c2KbHooked = true;
        if (!window.visualViewport) return;
        var t = null;
        window.visualViewport.addEventListener('resize', function () {
            clearTimeout(t);
            t = setTimeout(function () {
                if (document.documentElement.getAttribute('data-kb') !== 'open') return;
                try { window.scrollTo(0, 0); } catch (e) {}
                var c = document.getElementById('chat-container');
                if (c) c.scrollTop = c.scrollHeight;
            }, 140);
        });
    }

    function boot() {
        safe(hookKeyboard);
        safe(buildTopBar);        safe(buildHub);
        safe(buildAppearance);
        safe(englishTitles);
        safe(hookAppearance);
        safe(tidyAppearance);
        safe(watchAppearance);
        safe(watchTheme);
        safe(repaintAll);
        safe(buildDaily);
        safe(buildExtras);
        safe(hideNickTab);
        safe(syncDaily);
        safe(inputIcons);
        safe(hookLongPress);
        safe(hookReplyInside);
    }

    /* v92：没有页面打开时基本不干活（省掉每 2.4s 一次的全量标题/昵称扫描） */
    function anyPageOpen() {
        var ids = (window.OVOPageMode && window.OVOPageMode.ids) || [];
        for (var i = 0; i < ids.length; i++) {
            var m = document.getElementById(ids[i]);
            if (m && getComputedStyle(m).display !== 'none') return true;
        }
        return false;
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 500);
    setTimeout(boot, 1600);
    setInterval(function () {
        if (document.hidden) return;
        var open = anyPageOpen();
        safe(syncDaily);
        if (!open) return;
        safe(syncNames); safe(englishTitles);
    }, 6000);
    window.__c2Rebuild = boot;
})();
