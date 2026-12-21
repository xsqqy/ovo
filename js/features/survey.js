/* ============================================================
   survey.js —— 问卷（照搬 O_Q 的调查问卷）
   发送入口放在底部收纳面板「红包」旁边；消息以问卷卡片呈现，
   到点自动由对方随机选一个答案。
   ============================================================ */
(function () {
    'use strict';
    if (window.__svBooted) return;
    window.__svBooted = true;

    function el(tag, cls, html) {
        var d = document.createElement(tag);
        if (cls) d.className = cls;
        if (html != null) d.innerHTML = html;
        return d;
    }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }
    function uniq(arr) {
        var out = [], seen = {};
        (arr || []).forEach(function (v) {
            var s = String(v == null ? '' : v).trim();
            if (!s || seen[s]) return;
            seen[s] = 1;
            out.push(s);
        });
        return out;
    }
    function msgs() {
        /* messages 是 state.js 里的顶层 let 绑定，window.messages 只是旧快照，
           必须读活的绑定，否则到点结算永远找不到消息 */
        try {
            if (typeof messages !== 'undefined' && Array.isArray(messages)) return messages;
        } catch (e) { }
        return Array.isArray(window.messages) ? window.messages : [];
    }

    /* ---------- 卡片 ---------- */
    function cardHTML(msg) {
        var sv = msg.survey || {};
        var opts = sv.options || [];
        var answered = sv.answer != null && sv.answer !== '';
        var list = opts.map(function (o) {
            var cls = 'sv-opt';
            if (answered) cls += (o === sv.answer ? ' pick' : ' dim');
            return '<div class="' + cls + '">' + esc(o) + '</div>';
        }).join('');
        var foot = answered
            ? '<div class="sv-foot"><span>对方选择</span><span class="sv-foot-val">' + esc(sv.answer) + '</span></div>'
            : '<div class="sv-foot waiting" data-mid="' + esc(msg.id) + '" data-deadline="' + (sv.deadline || 0) + '"><span>等待对方选择</span><span class="sv-foot-val sv-cd">' + cdText((sv.deadline || 0) - Date.now()) + '</span></div>';
        return '<div class="sv-card"><div class="sv-q">' + esc(sv.question || '') + '</div>' +
            '<div class="sv-opts">' + list + '</div>' + foot + '</div>';
    }
    function cdText(left) {
        var s = Math.max(0, Math.ceil(left / 1000));
        if (s >= 60) return Math.floor(s / 60) + '分' + (s % 60) + '秒';
        return s + '秒';
    }

    /* ---------- 倒计时 & 结算 ---------- */
    function tick() {
        var now = Date.now();
        var nodes = document.querySelectorAll('.sv-foot.waiting');
        var due = false;
        for (var i = 0; i < nodes.length; i++) {
            var left = Number(nodes[i].dataset.deadline || 0) - now;
            var cd = nodes[i].querySelector('.sv-cd');
            if (cd) cd.textContent = cdText(left);
            if (left <= 0) due = true;
        }
        /* 卡片不在可视区（没在聊天页）也要照常到点结算 */
        if (!due) {
            var list = msgs();
            for (var k = 0; k < list.length; k++) {
                var m = list[k];
                if (!m || m.type !== 'survey' || !m.survey) continue;
                if (m.survey.answer != null && m.survey.answer !== '') continue;
                if ((m.survey.deadline || 0) <= now) { due = true; break; }
            }
        }
        if (due) resolveDue();
    }
    function resolveDue() {
        var now = Date.now(), changed = false;
        msgs().forEach(function (m) {
            if (!m || m.type !== 'survey' || !m.survey) return;
            if (m.survey.answer != null && m.survey.answer !== '') return;
            if ((m.survey.deadline || 0) > now) return;
            var opts = uniq(m.survey.options || []);
            if (!opts.length) return;
            m.survey.answer = opts[Math.floor(Math.random() * opts.length)];
            m.survey.answeredAt = now;
            changed = true;
        });
        if (changed) {
            if (typeof window.__ovoRender === 'function') window.__ovoRender(true);
            if (typeof window.__ovoSave === 'function') window.__ovoSave();
        }
    }

    /* ---------- 编辑面板 ---------- */
    var mask = null;
    function closeComposer() {
        if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
        mask = null;
    }
    function openComposer() {
        closeComposer();
        var panel = document.getElementById('collapsed-extras-panel');
        if (panel) panel.style.display = 'none';
        var exp = document.getElementById('collapse-expand-btn');
        if (exp) exp.classList.remove('open');

        mask = el('div', 'sv-mask');
        var sheet = el('div', 'sv-sheet');
        var head = el('div', 'sv-sheet-head');
        head.appendChild(el('div', 'sv-sheet-title', '问卷'));
        var close = el('button', 'sv-sheet-close', '✕');
        close.type = 'button';
        close.onclick = closeComposer;
        head.appendChild(close);
        sheet.appendChild(head);

        var items = el('div', 'sv-items');
        var seq = 0;
        function renumber() {
            Array.prototype.forEach.call(items.children, function (it, i) {
                var n = it.querySelector('.sv-item-no');
                if (n) n.textContent = '问卷 ' + (i + 1);
            });
        }
        function addItem() {
            seq++;
            var item = el('div', 'sv-item');
            var top = el('div', 'sv-item-top');
            top.appendChild(el('div', 'sv-item-no', '问卷 ' + seq));
            var del = el('button', 'sv-item-del', '删除');
            del.type = 'button';
            del.onclick = function () {
                if (items.children.length > 1) { item.parentNode.removeChild(item); renumber(); }
            };
            top.appendChild(del);
            item.appendChild(top);

            var qi = document.createElement('input');
            qi.className = 'sv-in sv-q-in';
            qi.type = 'text';
            qi.placeholder = '请输入你的问题';
            var oi = document.createElement('textarea');
            oi.className = 'sv-in sv-opts-in';
            oi.placeholder = '一行一个选项';
            oi.rows = 3;
            var timeRow = el('div', 'sv-time');
            timeRow.appendChild(el('span', '', '回答时间'));
            var si = document.createElement('input');
            si.className = 'sv-sec';
            si.type = 'number';
            si.value = '30';
            si.min = '5';
            si.max = '600';
            timeRow.appendChild(si);
            timeRow.appendChild(el('span', '', '秒'));

            item.appendChild(qi);
            item.appendChild(oi);
            item.appendChild(timeRow);
            item._qi = qi; item._oi = oi; item._si = si;
            items.appendChild(item);
        }
        addItem();
        sheet.appendChild(items);

        var addBtn = el('button', 'sv-add', '添加问卷');
        addBtn.type = 'button';
        addBtn.onclick = addItem;
        sheet.appendChild(addBtn);

        var send = el('button', 'sv-send', '发送问卷');
        send.type = 'button';
        send.onclick = function () {
            var now = Date.now();
            var jobs = [];
            Array.prototype.forEach.call(items.children, function (item) {
                var q = String(item._qi.value || '').trim();
                var opts = uniq(String(item._oi.value || '').split('\n'));
                if (!q || !opts.length) return;
                var secs = Math.max(5, Math.min(600, parseInt(item._si.value, 10) || 30));
                jobs.push({ question: q, options: opts, seconds: secs, deadline: now + secs * 1000 });
            });
            if (!jobs.length) {
                if (typeof showNotification === 'function') showNotification('至少填写一条完整问卷', 'warning', 2000);
                return;
            }
            closeComposer();
            if (typeof window.__ovoAddMessage !== 'function') return;
            jobs.forEach(function (sv) {
                window.__ovoAddMessage({
                    id: Date.now() + Math.random(),
                    sender: 'user',
                    text: '[问卷] ' + sv.question,
                    timestamp: new Date(),
                    status: 'sent',
                    type: 'survey',
                    survey: {
                        question: sv.question,
                        options: sv.options,
                        seconds: sv.seconds,
                        deadline: sv.deadline,
                        answer: null,
                        answeredAt: 0
                    },
                    favorited: false,
                    note: null
                });
            });
            /* 刚发出问卷，立刻拉起 1s 结算轮询（不必等 5s 兜底探测） */
            setTimeout(tick, 400);
            try { if (typeof window.__svEnsureWatcher === 'function') window.__svEnsureWatcher(); } catch (e) { }
        };
        sheet.appendChild(send);

        mask.appendChild(sheet);
        mask.addEventListener('pointerdown', function (e) { if (e.target === mask) closeComposer(); });
        document.body.appendChild(mask);
    }

    /* ---------- 收纳面板里的入口 ---------- */
    function injectEntry() {
        var grid = document.querySelector('.wx-extras-grid');
        if (!grid || grid.querySelector('#survey-extra-item')) return;
        var ref = document.getElementById('red-packet-btn-extra');
        var item = document.createElement('div');
        item.className = 'wx-extra-item';
        item.id = 'survey-extra-item';
        item.innerHTML = '<div class="wx-extra-icon"><i class="fas fa-clipboard-list"></i></div><div class="wx-extra-label">问卷</div>';
        item.onclick = function () {
            var panel = document.getElementById('collapsed-extras-panel');
            if (panel) panel.style.display = 'none';
            var exp = document.getElementById('collapse-expand-btn');
            if (exp) exp.classList.remove('open');
            openComposer();
        };
        if (ref && ref.nextSibling) grid.insertBefore(item, ref.nextSibling);
        else grid.appendChild(item);
    }

    window.surveyCardHTML = cardHTML;
    window.openSurveyComposer = openComposer;

    function boot() {
        try { injectEntry(); } catch (e) { }
        /* 冷启动时消息可能在 survey.js 载入前就渲染过一遍，
           那一版没有问卷卡；这里补一次重渲染，避免刷新后卡片变回普通气泡 */
        try {
            var need = false;
            var list = msgs();
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].type === 'survey') { need = true; break; }
            }
            if (need && !document.querySelector('.sv-card') && typeof window.__ovoRender === 'function') {
                window.__ovoRender(true);
            }
        } catch (e) { }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 800);
    setTimeout(boot, 2000);

    /* 性能：不再永远每秒全表扫描。只在“确实有未结算问卷”时才跑 1s 轮询，
       没有问卷就整段静默；顺带避免后台标签页空转 */
    var watchTimer = null;
    function hasLiveSurvey() {
        var list = msgs();
        for (var i = 0; i < list.length; i++) {
            var m = list[i];
            if (m && m.type === 'survey' && m.survey && (m.survey.answer == null || m.survey.answer === '')) return true;
        }
        return false;
    }
    function ensureWatcher() {
        if (watchTimer || !hasLiveSurvey()) return;
        tick();
        watchTimer = setInterval(function () {
            if (document.visibilityState === 'hidden') return;   // 后台不跑
            tick();
            if (!hasLiveSurvey()) { clearInterval(watchTimer); watchTimer = null; }
        }, 1000);
    }
    setInterval(ensureWatcher, 5000);
    setTimeout(ensureWatcher, 800);
    window.__svEnsureWatcher = ensureWatcher;

    /* 入口按钮不再每 3s 全页扫描：头 6 次探测后交给低频兜底 */
    var injectTries = 0;
    var injectTimer = setInterval(function () {
        injectTries++;
        try { injectEntry(); } catch (e) { }
        if (injectTries >= 6) { clearInterval(injectTimer); injectTimer = null; }
    }, 1500);
})();
