/* ============================================================
   v147 · 长按消息 → 多选删除
   - 长按浮条里的「多选」进入批量删除
   - 点消息勾选/取消，底部操作条只保留「取消」「删除 n」
   - 删除沿用现有 messages + renderMessages/throttledSaveData
   ============================================================ */
(function () {
    'use strict';
    if (window.__ovoBatchDeleteLoaded) return;
    window.__ovoBatchDeleteLoaded = true;

    var active = false;
    var selected = Object.create(null);
    var bar = null;
    var container = null;

    function selectedIds() {
        return Object.keys(selected);
    }

    function refresh() {
        if (!container) container = document.getElementById('chat-container');
        if (!container) return;
        var wrappers = container.querySelectorAll('.message-wrapper');
        for (var i = 0; i < wrappers.length; i++) {
            var w = wrappers[i];
            var id = String(w.dataset.id || w.dataset.msgId || '');
            w.classList.toggle('selected', !!selected[id]);
        }
        updateBar();
    }

    function updateBar() {
        if (!bar) return;
        var n = selectedIds().length;
        var count = bar.querySelector('.batch-delete-count');
        var del = bar.querySelector('.batch-delete-confirm');
        if (count) count.textContent = n ? ('已选 ' + n + ' 条') : '选择消息';
        if (del) {
            del.textContent = n ? ('删除 ' + n) : '删除';
            del.disabled = n === 0;
            del.classList.toggle('is-disabled', n === 0);
        }
    }

    function showBar() {
        if (bar) return;
        bar = document.createElement('div');
        bar.className = 'batch-delete-actions';
        bar.innerHTML =
            '<span class="batch-delete-count">选择消息</span>' +
            '<button type="button" class="batch-delete-cancel">取消</button>' +
            '<button type="button" class="batch-delete-confirm is-disabled" disabled>删除</button>';
        document.body.appendChild(bar);
        bar.querySelector('.batch-delete-cancel').addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            exit();
        });
        bar.querySelector('.batch-delete-confirm').addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            removeSelected();
        });
        updateBar();
    }

    function hideBar() {
        if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
        bar = null;
    }

    function selectWrapper(w) {
        if (!w) return;
        var id = String(w.dataset.id || w.dataset.msgId || '');
        if (!id) return;
        if (selected[id]) delete selected[id];
        else selected[id] = true;
        w.classList.toggle('selected', !!selected[id]);
                updateBar();
    }

    function enter(id) {
        if (active) return;
        active = true;
        selected = Object.create(null);
        document.body.classList.add('batch-delete-mode');
        try {
            var inp = document.getElementById('message-input');
            if (inp) inp.blur();
        } catch (e) {}
        container = document.getElementById('chat-container');
        showBar();
        if (id && container) {
            var w = container.querySelector('.message-wrapper[data-id="' + String(id).replace(/"/g, '\\"') + '"]');
            if (w) selectWrapper(w);
        }
        refresh();
    }

    function exit() {
        if (!active) return;
        active = false;
        selected = Object.create(null);
        document.body.classList.remove('batch-delete-mode');
        hideBar();
        if (container) {
            var ws = container.querySelectorAll('.message-wrapper.selected');
            for (var i = 0; i < ws.length; i++) ws[i].classList.remove('selected');
        }
    }

    function removeSelected() {
        var ids = selectedIds();
        if (!ids.length) return;
        if (!confirm('确定删除选中的 ' + ids.length + ' 条消息吗？')) return;
        var savedScrollTop = container ? container.scrollTop : 0;
        for (var i = messages.length - 1; i >= 0; i--) {
            if (selected[String(messages[i].id)]) messages.splice(i, 1);
        }
        exit();
        throttledSaveData();
        renderMessages(true);
        requestAnimationFrame(function () {
            if (container) container.scrollTop = savedScrollTop;
        });
        showNotification('已删除 ' + ids.length + ' 条消息', 'success');
    }

    function onChatClick(e) {
        if (!active) return;
        var w = e.target.closest ? e.target.closest('.message-wrapper') : null;
        if (!w) return;
        e.preventDefault();
        e.stopPropagation();
        selectWrapper(w);
    }

    function boot() {
        if (window.__ovoBatchDeleteBooted) return;
        window.__ovoBatchDeleteBooted = true;
        container = document.getElementById('chat-container');
        if (!container) return;
        container.addEventListener('click', onChatClick, true);
        var back = document.getElementById('c2-back');
        if (back) back.addEventListener('click', function () { if (active) exit(); }, true);
        try {
            new MutationObserver(function () {
                if (document.body.classList.contains('home-active') && active) exit();
            }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
        } catch (e) {}
        try {
            new MutationObserver(function () {
                if (active) refresh();
            }).observe(container, { childList: true });
        } catch (e) {}
    }

    window.OVOBatchDelete = { enter: enter, exit: exit };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    setTimeout(boot, 400);
})();
