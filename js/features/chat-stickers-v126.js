/* ============================================================
   chat-stickers-v126.js
   1) 输入框右侧「表情包」悬浮面板：分类 / 链接上传 / 关键词
   2) 关键词命中后，输入框上方弹出可直接发送的表情
   3) Chat 设置：允许对方发送表情包、可用分类、发送概率
   4) 不改造原有拍一拍与回复库，只接入它们的数据
   ============================================================ */
(function () {
    'use strict';

    var GROUPS_KEY = 'myStickerGroups';
    var KEYWORDS_KEY = 'myStickerKeywords';
    var currentCat = 'all';
    var groups = [];
    var keywords = {};
    var ready = false;
    var initTries = 0;

    function $(id) { return document.getElementById(id); }
    function key(name) {
        try {
            if (typeof window.getStorageKey === 'function') return window.getStorageKey(name);
        } catch (e) {}
        var pref = window.APP_PREFIX || 'CHAT_APP_V3_';
        try {
            if (typeof SESSION_ID !== 'undefined' && SESSION_ID) return pref + SESSION_ID + '_' + name;
        } catch (e2) {}
        return pref + name;
    }
    function esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function settingsRef() {
        try { return settings; } catch (e) { return null; }
    }
    function notify(text, type) {
        if (typeof showNotification === 'function') showNotification(text, type || 'success', 1600);
    }
    function saveLocal(name, value) {
        try {
            if (typeof localforage !== 'undefined') return localforage.setItem(key(name), value);
        } catch (e) {}
        return Promise.resolve();
    }
    function touchSave() {
        try { if (typeof throttledSaveData === 'function') throttledSaveData(); } catch (e) {}
    }
    function lib() {
        try { return Array.isArray(myStickerLibrary) ? myStickerLibrary : []; } catch (e) { return []; }
    }

    function ensureSettings() {
        var s = settingsRef();
        if (!s) return;
        if (s.partnerStickerEnabled === undefined) s.partnerStickerEnabled = true;
        if (!Array.isArray(s.partnerStickerGroupIds)) s.partnerStickerGroupIds = [];
        if (typeof s.partnerStickerChance !== 'number') s.partnerStickerChance = 20;
    }

    function loadData(cb) {
        var jobs = [];
        try {
            jobs.push(localforage.getItem(key('myStickerLibrary')));
            jobs.push(localforage.getItem(key(GROUPS_KEY)));
            jobs.push(localforage.getItem(key(KEYWORDS_KEY)));
        } catch (e) {}
        Promise.all(jobs).then(function (res) {
            var storedLib = res[0], storedGroups = res[1], storedKeywords = res[2];
            if (!lib().length && Array.isArray(storedLib)) {
                try { myStickerLibrary = storedLib.filter(Boolean); } catch (e) {}
            }
            groups = Array.isArray(storedGroups) ? normalizeGroups(storedGroups) : [];
            keywords = (storedKeywords && typeof storedKeywords === 'object' && !Array.isArray(storedKeywords))
                ? storedKeywords : {};
            syncPartnerData();
            cb && cb();
        }).catch(function () { cb && cb(); });
    }

    function normalizeGroups(list) {
        return (list || []).map(function (g, i) {
            return {
                id: String(g.id == null ? ('g' + i) : g.id),
                name: String(g.name || '未命名分类').slice(0, 20),
                items: Array.isArray(g.items) ? g.items.filter(Boolean) : []
            };
        });
    }

    /* 新面板同时作为「我能用 / 对方能用」的唯一入口：
       分类与表情镜像到旧表情库，保证设置里的分类和 TA 的表情池完全一致 */
    function rawPartnerGroups() {
        if (!Array.isArray(window.customStickerGroups)) window.customStickerGroups = [];
        return window.customStickerGroups;
    }
    function syncPartnerData() {
        var pg = rawPartnerGroups();
        var changed = false;
        groups.forEach(function (g) {
            var found = pg.filter(function (x) { return String(x.id) === String(g.id); })[0] ||
                pg.filter(function (x) { return x.name === g.name; })[0];
            if (!found) {
                found = { id: g.id, name: g.name, items: [] };
                pg.push(found);
                changed = true;
            }
            found.name = g.name;
            found.items = Array.isArray(found.items) ? found.items : [];
            (g.items || []).forEach(function (u) {
                if (u && found.items.indexOf(u) < 0) { found.items.push(u); changed = true; }
            });
        });
        try {
            if (Array.isArray(stickerLibrary)) {
                lib().forEach(function (u) {
                    if (u && stickerLibrary.indexOf(u) < 0) { stickerLibrary.push(u); changed = true; }
                });
            }
        } catch (e) {}
        try { window.__ovoPartnerStickerGroups = normalizeGroups(window.customStickerGroups || []); } catch (e2) {}
        if (changed) touchSave();
    }

    function persistAll() {
        try { window.__ovoMyStickerGroups = groups; } catch (e) {}
        saveLocal('myStickerLibrary', lib().slice());
        saveLocal(GROUPS_KEY, groups);
        saveLocal(KEYWORDS_KEY, keywords);
        touchSave();
    }

    function allGrouped() {
        var set = {};
        groups.forEach(function (g) { (g.items || []).forEach(function (u) { set[u] = 1; }); });
        return set;
    }

    function isUngrouped(src, grouped) {
        return !(grouped || allGrouped())[src];
    }

    function groupOf(src) {
        for (var i = 0; i < groups.length; i++) {
            if ((groups[i].items || []).indexOf(src) >= 0) return groups[i];
        }
        return null;
    }

    function targetGroup() {
        if (currentCat === 'ungrouped' || currentCat === 'all') return null;
        return groups.filter(function (g) { return g.id === currentCat; })[0] || null;
    }

    function targetLabel() {
        var g = targetGroup();
        return g ? g.name : '未分类';
    }

    /* ================= 1. 表情包悬浮面板 ================= */
    function buildModal() {
        if ($('chat-sticker-modal')) return;
        var el = document.createElement('div');
        el.className = 'csm-overlay';
        el.id = 'chat-sticker-modal';
        el.innerHTML =
            '<div class="csm-card" role="dialog" aria-modal="true" aria-label="表情包">' +
                '<div class="csm-head">' +
                    '<span class="csm-title">表情包</span>' +
                    '<div class="csm-head-actions">' +
                        '<button class="csm-icon-btn" id="csm-add-cat" title="新建分类"><i class="fas fa-folder-plus"></i></button>' +
                        '<button class="csm-icon-btn primary" id="csm-plus" title="链接上传"><i class="fas fa-plus"></i></button>' +
                        '<button class="csm-icon-btn" id="csm-close" title="关闭"><i class="fas fa-times"></i></button>' +
                    '</div>' +
                '</div>' +
                '<div class="csm-cats" id="csm-cats"></div>' +
                '<div class="csm-body" id="csm-body"></div>' +
                '<div class="csm-upload" id="csm-upload">' +
                    '<textarea id="csm-lines" placeholder="小狗 https://example.com/dog.gif&#10;一行一个，支持 GIF 动图"></textarea>' +
                    '<div class="csm-upload-tip">支持 JPG / PNG / WEBP / GIF（GIF 保留动图，单张 ≤5MB）。链接前写关键词，上传后打字命中关键词就会弹出。<span>当前分类：<b id="csm-target">未分类</b></span></div>' +
                    '<button class="csm-upload-btn" id="csm-submit">添加到表情包</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(el);

        el.addEventListener('click', function (e) {
            if (e.target === el) closeModal();
        });
        $('csm-close').addEventListener('click', closeModal);
        $('csm-add-cat').addEventListener('click', addCategory);
        $('csm-plus').addEventListener('click', function () {
            var up = $('csm-upload');
            var show = !up.classList.contains('show');
            up.classList.toggle('show', show);
            if (show) setTimeout(function () { $('csm-lines').focus(); }, 60);
        });
        $('csm-submit').addEventListener('click', submitLinks);
    }

    function openModal() {
        buildModal();
        var el = $('chat-sticker-modal');
        if (!el) return;
        ensureSettings();
        renderCats();
        renderGrid();
        el.classList.add('show');
    }
    function closeModal() {
        var el = $('chat-sticker-modal');
        if (el) el.classList.remove('show');
        var up = $('csm-upload');
        if (up) up.classList.remove('show');
        var lines = $('csm-lines');
        if (lines) lines.value = '';
    }

    function renderCats() {
        var wrap = $('csm-cats');
        if (!wrap) return;
        if (!groups.length) {
            if (currentCat !== 'all' && currentCat !== 'ungrouped') currentCat = 'all';
        } else {
            var exists = groups.some(function (g) { return g.id === currentCat; });
            if (!exists && currentCat !== 'all' && currentCat !== 'ungrouped') currentCat = 'all';
        }
        var grouped = allGrouped();
        var ungroupedCount = lib().filter(function (s) { return isUngrouped(s, grouped); }).length;
        var html = '<button class="csm-cat ' + (currentCat === 'all' ? 'active' : '') + '" data-cat="all">全部</button>' +
            '<button class="csm-cat ' + (currentCat === 'ungrouped' ? 'active' : '') + '" data-cat="ungrouped">未分类' + (ungroupedCount ? ' ' + ungroupedCount : '') + '</button>';
        groups.forEach(function (g) {
            var cnt = (g.items || []).filter(function (s) { return lib().indexOf(s) >= 0; }).length;
            html += '<button class="csm-cat ' + (currentCat === g.id ? 'active' : '') + '" data-cat="' + esc(g.id) + '">' + esc(g.name) + (cnt ? ' ' + cnt : '') + '</button>';
        });
        wrap.innerHTML = html;
        wrap.querySelectorAll('.csm-cat').forEach(function (b) {
            b.addEventListener('click', function () {
                currentCat = b.getAttribute('data-cat');
                renderCats();
                renderGrid();
                var t = $('csm-target');
                if (t) t.textContent = targetLabel();
            });
        });
        var t = $('csm-target');
        if (t) t.textContent = targetLabel();
    }

    function renderGrid() {
        var body = $('csm-body');
        if (!body) return;
        var all = lib().slice();
        var grouped = allGrouped();
        var items;
        if (currentCat === 'ungrouped') {
            items = all.filter(function (s) { return isUngrouped(s, grouped); });
        } else if (currentCat === 'all') {
            items = all;
        } else {
            var g = groups.filter(function (x) { return x.id === currentCat; })[0];
            items = g ? (g.items || []).filter(function (s) { return all.indexOf(s) >= 0; }) : [];
        }
        items = items.filter(function (s, i) { return items.indexOf(s) === i; });
        if (!items.length) {
            body.innerHTML = '<div class="csm-empty"><i class="fas fa-face-smile"></i>这个分类还没有表情<br>点右上角 + 粘贴链接添加</div>';
            return;
        }
        var html = '<div class="csm-grid">';
        items.forEach(function (src) {
            var kw = keywords[src] || '';
            html += '<div class="csm-item" data-src="' + esc(src) + '" title="' + esc(kw || '表情包') + '">' +
                '<img src="' + esc(src) + '" loading="lazy" alt="表情包">' +
                (kw ? '<span class="csm-kw">' + esc(kw) + '</span>' : '') +
                '</div>';
        });
        html += '</div>';
        body.innerHTML = html;
        body.querySelectorAll('.csm-item').forEach(function (item) {
            item.addEventListener('click', function () {
                sendSticker(item.getAttribute('data-src'));
            });
        });
    }

    function addCategory() {
        var s = settingsRef();
        var name = window.prompt('分类名称（最多 12 个字）');
        if (name == null) return;
        name = String(name).trim().slice(0, 12);
        if (!name) return;
        if (groups.some(function (g) { return g.name === name; })) {
            notify('已经有这个分类了', 'info');
            return;
        }
        var existing = rawPartnerGroups().filter(function (g) { return g.name === name; })[0];
        var id = existing ? String(existing.id) : ('g' + Date.now().toString(36) + Math.floor(Math.random() * 99));
        groups.push({ id: id, name: name, items: [] });
        currentCat = id;
        persistAll();
        syncPartnerData();
        if (typeof renderPartnerChips === 'function') renderPartnerChips();
        renderCats();
        renderGrid();
        notify('已新建分类「' + name + '」', 'success');
    }

    function submitLinks() {
        var linesEl = $('csm-lines');
        if (!linesEl) return;
        var raw = String(linesEl.value || '').trim();
        if (!raw) { notify('先粘贴表情链接', 'info'); return; }
        var all = lib();
        var g = targetGroup();
        var added = 0, updated = 0;
        raw.split(/\r?\n/).forEach(function (line) {
            line = line.trim();
            if (!line) return;
            var m = line.match(/^(.*?)\s*(https?:\/\/\S+|data:image\/[^\s]+)$/i);
            if (!m) return;
            var kw = String(m[1] || '').trim().slice(0, 20);
            var url = m[2].trim();
            if (!/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) return;
            var idx = all.indexOf(url);
            if (idx < 0) {
                all.push(url);
                added++;
            } else {
                updated++;
            }
            // 一个表情只保留一个分类：移动到当前分类
            groups.forEach(function (x) {
                x.items = (x.items || []).filter(function (s) { return s !== url; });
            });
            if (g) {
                g.items = g.items || [];
                if (g.items.indexOf(url) < 0) g.items.push(url);
            }
            if (kw) keywords[url] = kw;
        });
        if (!added && !updated) {
            notify('没有识别到有效链接，格式：关键词 链接', 'error');
            return;
        }
        persistAll();
        syncPartnerData();
        if (typeof renderPartnerChips === 'function') renderPartnerChips();
        linesEl.value = '';
        $('csm-upload').classList.remove('show');
        renderCats();
        renderGrid();
        notify('已添加 ' + added + ' 个表情包', 'success');
    }

    /* ================= 2. 关键词推荐 ================= */
    var suggestBar = null;
    var suggestTimer = null;

    function ensureSuggestBar() {
        if (suggestBar) return suggestBar;
        var input = $('message-input');
        var wrap = input ? input.closest('.input-area-wrapper') : null;
        if (!wrap) return null;
        suggestBar = document.createElement('div');
        suggestBar.className = 'chat-sticker-suggest';
        suggestBar.id = 'chat-sticker-suggest';
        wrap.appendChild(suggestBar);
        return suggestBar;
    }

    function hideSuggest() {
        if (suggestBar) suggestBar.classList.remove('show');
    }

    function updateSuggest() {
        var bar = ensureSuggestBar();
        var input = $('message-input');
        if (!bar || !input) return;
        var text = String(input.value || '').trim();
        if (!text || !lib().length) { hideSuggest(); return; }
        var hits = [];
        Object.keys(keywords).forEach(function (src) {
            var kw = String(keywords[src] || '').trim();
            if (!kw || lib().indexOf(src) < 0) return;
            if (text.indexOf(kw) >= 0 && hits.map(function (x) { return x.src; }).indexOf(src) < 0) {
                hits.push({ src: src, kw: kw });
            }
        });
        if (!hits.length) { hideSuggest(); return; }
        hits = hits.slice(0, 8);
        bar.innerHTML = hits.map(function (h) {
            return '<img src="' + esc(h.src) + '" data-src="' + esc(h.src) + '" title="' + esc(h.kw) + '" alt="' + esc(h.kw) + '">';
        }).join('');
        bar.querySelectorAll('img').forEach(function (img) {
            img.addEventListener('pointerdown', function (e) {
                e.preventDefault();
                sendSticker(img.getAttribute('data-src'));
            });
        });
        bar.classList.add('show');
    }

    function sendSticker(src) {
        if (!src) return;
        closeModal();
        hideSuggest();
        var replyTo = null;
        try { if (typeof currentReplyTo !== 'undefined') replyTo = currentReplyTo; } catch (e) {}
        if (typeof isBatchMode !== 'undefined' && isBatchMode && typeof addToBatch === 'function') {
            addToBatch(src);
            return;
        }
        if (typeof addMessage !== 'function') return;
        addMessage({
            id: Date.now(),
            sender: 'user',
            text: '',
            timestamp: new Date(),
            image: src,
            images: [src],
            status: 'sent',
            favorited: false,
            note: null,
            replyTo: replyTo,
            type: 'normal'
        });
        try { if (typeof playSound === 'function') playSound('send'); } catch (e) {}
        try { currentReplyTo = null; if (typeof updateReplyPreview === 'function') updateReplyPreview(); } catch (e) {}
        if (typeof simulateReply === 'function') {
            var s = settingsRef();
            if (s && s.waitUntilDoneEnabled && typeof window._scheduleIdleReply === 'function') {
                if (typeof window._stopPartnerReply === 'function') window._stopPartnerReply();
                window._scheduleIdleReply();
                return;
            }
            var min = s && s.replyDelayMin ? s.replyDelayMin : 1000;
            var max = s && s.replyDelayMax ? s.replyDelayMax : 3000;
            var delay = min + Math.random() * Math.max(0, max - min);
            if (window._pendingReplyTimer) clearTimeout(window._pendingReplyTimer);
            window._pendingReplyTimer = setTimeout(function () {
                window._pendingReplyTimer = null;
                simulateReply();
            }, delay);
        }
    }

    /* ================= 3. Chat 设置 ================= */
    function loadPartnerGroups(cb) {
        var current = [];
        try { current = (window.customStickerGroups || []).slice(); } catch (e) {}
        if (current.length) { groupsForPartner(current); cb && cb(); return; }
        try {
            localforage.getItem(key('customStickerGroups')).then(function (saved) {
                if (Array.isArray(saved)) {
                    try { window.customStickerGroups = normalizeGroups(saved); } catch (e) {}
                    groupsForPartner(window.customStickerGroups || []);
                }
                cb && cb();
            }).catch(function () { cb && cb(); });
        } catch (e) { cb && cb(); }
    }
    function groupsForPartner(list) {
        try { window.__ovoPartnerStickerGroups = normalizeGroups(list); } catch (e) {}
    }

    function partnerGroups() {
        try { return window.__ovoPartnerStickerGroups || normalizeGroups(window.customStickerGroups || []); } catch (e) { return []; }
    }

    function syncPartnerUI() {
        ensureSettings();
        var s = settingsRef();
        var toggle = $('partner-sticker-toggle');
        var picker = $('partner-sticker-group-picker');
        var slider = $('partner-sticker-prob-slider');
        var val = $('partner-sticker-prob-value');
        if (!s) return;
        var on = s.partnerStickerEnabled !== false;
        if (toggle) toggle.classList.toggle('active', on);
        if (picker) picker.style.display = on ? 'block' : 'none';
        if (slider) slider.value = String(Math.max(0, Math.min(100, Number(s.partnerStickerChance) || 0)));
        if (val) val.textContent = String(Math.max(0, Math.min(100, Number(s.partnerStickerChance) || 0))) + '%';
        renderPartnerChips();
    }

    function renderPartnerChips() {
        var wrap = $('partner-sticker-group-chips');
        if (!wrap) return;
        var s = settingsRef();
        if (!s) return;
        var selected = Array.isArray(s.partnerStickerGroupIds) ? s.partnerStickerGroupIds.map(String) : [];
        var gs = partnerGroups();
        var html = '<button class="pss-chip ' + (!selected.length ? 'active' : '') + '" data-gid="__all__">全部</button>' +
            '<button class="pss-chip ' + (selected.indexOf('__ungrouped__') >= 0 ? 'active' : '') + '" data-gid="__ungrouped__">未分类</button>';
        gs.forEach(function (g) {
            html += '<button class="pss-chip ' + (selected.indexOf(g.id) >= 0 ? 'active' : '') + '" data-gid="' + esc(g.id) + '">' + esc(g.name) + '</button>';
        });
        wrap.innerHTML = html;
        wrap.querySelectorAll('.pss-chip').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var gid = btn.getAttribute('data-gid');
                var s2 = settingsRef();
                if (!s2) return;
                var cur = Array.isArray(s2.partnerStickerGroupIds) ? s2.partnerStickerGroupIds.slice() : [];
                if (gid === '__all__') {
                    s2.partnerStickerGroupIds = [];
                } else {
                    var idx = cur.indexOf(gid);
                    if (idx >= 0) cur.splice(idx, 1); else cur.push(gid);
                    s2.partnerStickerGroupIds = cur;
                }
                touchSave();
                renderPartnerChips();
            });
        });
    }

    function initPartnerSettings() {
        ensureSettings();
        var toggle = $('partner-sticker-toggle');
        if (toggle && !toggle._csmBound) {
            toggle._csmBound = true;
            toggle.addEventListener('click', function () {
                var s = settingsRef();
                if (!s) return;
                s.partnerStickerEnabled = s.partnerStickerEnabled === false;
                touchSave();
                syncPartnerUI();
            });
        }
        var slider = $('partner-sticker-prob-slider');
        if (slider && !slider._csmBound) {
            slider._csmBound = true;
            slider.addEventListener('input', function () {
                var s = settingsRef();
                if (!s) return;
                var v = Math.max(0, Math.min(100, parseInt(slider.value, 10) || 0));
                s.partnerStickerChance = v;
                var val = $('partner-sticker-prob-value');
                if (val) val.textContent = v + '%';
                touchSave();
            });
        }
        loadPartnerGroups(function () { syncPartnerUI(); });
    }

    /* ================= 启动 ================= */
    function bindEntry() {
        var attach = $('attachment-btn');
        if (attach && !attach._csmEntry) {
            attach._csmEntry = true;
            // 捕获阶段先接管，避免旧的「发送图片」弹窗同时打开
            document.addEventListener('click', function (e) {
                var hit = e.target && e.target.closest && e.target.closest('#attachment-btn');
                if (!hit) return;
                e.preventDefault();
                e.stopPropagation();
                if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                openModal();
            }, true);
        }
        var input = $('message-input');
        if (input && !input._csmSuggestBound) {
            input._csmSuggestBound = true;
            input.addEventListener('input', function () {
                if (suggestTimer) clearTimeout(suggestTimer);
                suggestTimer = setTimeout(updateSuggest, 80);
            });
            input.addEventListener('blur', function () {
                setTimeout(function () {
                    if (suggestBar && suggestBar.matches(':active')) return;
                    hideSuggest();
                }, 180);
            });
        }
    }

    function init() {
        if (ready) return;
        ensureSettings();
        buildModal();
        bindEntry();
        loadData(function () {
            renderCats();
            renderGrid();
            initPartnerSettings();
            ready = true;
        });
        // settings 可能晚于脚本异步恢复，稍后再同步一次
        setTimeout(initPartnerSettings, 900);
        setTimeout(function () {
            bindEntry();
            renderCats();
            renderGrid();
        }, 1600);
    }

    function boot() {
        var sid = null;
        try { if (typeof SESSION_ID !== 'undefined' && SESSION_ID) sid = SESSION_ID; } catch (e) {}
        if (!$('attachment-btn') || !$('message-input') || !sid || !window.__ovoDataReady) {
            if (++initTries < 40) setTimeout(boot, 250);
            return;
        }
        init();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        setTimeout(boot, 0);
    }
    window.ChatStickerApp = {
        open: openModal,
        close: closeModal,
        refresh: function () { loadData(function () { renderCats(); renderGrid(); syncPartnerUI(); }); }
    };
})();
