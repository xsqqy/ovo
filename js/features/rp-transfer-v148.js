/* v148：转账收取弹窗（白色教学型卡片）
 * 独立覆盖 showRedPacketReceiveModal，避免继续复用旧红金内联样式。
 */
(function () {
    if (window.__ovoTransferModalV148) return;
    window.__ovoTransferModalV148 = true;

    function esc(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
        });
    }

    function fmtAmount(cents) {
        try {
            return (Number(cents || 0) / 100).toLocaleString('zh-CN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        } catch (e) {
            return (Number(cents || 0) / 100).toFixed(2);
        }
    }

    function partnerName() {
        try {
            if (typeof getPartnerName === 'function') return getPartnerName();
        } catch (e) {}
        return (window.settings && window.settings.partnerName) || '对方';
    }

    function myName() {
        try {
            if (typeof getMyName === 'function') return getMyName();
        } catch (e) {}
        return (window.settings && window.settings.myName) || '我';
    }

    function avatarSrc(isPeer) {
        var selectors = isPeer
            ? ['#c2-top-peer-ava', '#partner-avatar img', '.partner-avatar img', '#chat-partner-avatar img']
            : ['#profile-avatar-img', '#my-avatar img', '.my-avatar img', '#chat-my-avatar img'];
        for (var i = 0; i < selectors.length; i++) {
            var img = document.querySelector(selectors[i]);
            if (img && img.getAttribute('src')) return img.getAttribute('src');
        }
        var key = isPeer ? 'partnerAvatar' : 'myAvatar';
        if (window.settings && window.settings[key]) return window.settings[key];
        try {
            if (isPeer && window.profileData && window.profileData.partner && window.profileData.partner.avatar) {
                return window.profileData.partner.avatar;
            }
            if (!isPeer && window.profileData && window.profileData.me && window.profileData.me.avatar) {
                return window.profileData.me.avatar;
            }
        } catch (e) {}
        return '';
    }

    function addChatCard(record) {
        var add = window.__ovoAddMessage;
        if (typeof add !== 'function') {
            try { add = addMessage; } catch (e) { add = null; }
        }
        if (typeof add === 'function') {
            add({
                id: 'rp_transfer_card_' + Date.now(),
                sender: 'user',
                text: record.message || '转账',
                timestamp: new Date(),
                status: 'sent',
                type: 'red-packet',
                redPacket: record
            });
        }
        if (typeof window.renderMessages === 'function') window.renderMessages();
        else {
            try { if (typeof renderMessages === 'function') renderMessages(); } catch (e) {}
        }
    }

    window.showRedPacketReceiveModal = function (recordId) {
        if (typeof window.initTransferData === 'function') window.initTransferData();
        var data = window.transferData;
        if (!data || !data.records) {
            if (typeof window.showNotification === 'function') window.showNotification('转账不存在', 'warning');
            return;
        }

        var record = null;
        for (var i = 0; i < data.records.length; i++) {
            if (data.records[i].id === recordId) { record = data.records[i]; break; }
        }
        if (!record) {
            if (typeof window.showNotification === 'function') window.showNotification('转账不存在', 'warning');
            return;
        }

        var isPending = record.status === 'pending';
        var isPeer = record.from !== 'me';
        if (!isPeer && isPending) {
            if (typeof window.showNotification === 'function') window.showNotification('自己发起的转账无法接收', 'info');
            return;
        }

        var name = isPeer ? partnerName() : myName();
        var note = record.message || '一点心意';
        var amount = fmtAmount(record.amount);
        var src = avatarSrc(isPeer);
        var avatarHtml = src
            ? '<img src="' + esc(src) + '" alt="" class="rp-transfer-avatar-img">'
            : '<span class="rp-transfer-avatar-initial">' + esc(String(name).slice(0, 1) || '·') + '</span>';

        var overlay = document.createElement('div');
        overlay.className = 'rp-transfer-mask';
        overlay.setAttribute('role', 'presentation');

        document.body.appendChild(overlay);

        function close() {
            overlay.remove();
        }

        function bodyHtml(state) {
            var statusText = state === 'received' ? '已接收' : (state === 'returned' ? '已退回' : '');
            if (state === 'pending') {
                return '' +
                    '<div class="rp-transfer-modal" id="rp-transfer-modal" role="dialog" aria-modal="true" aria-label="收取转账">' +
                        '<div class="rp-transfer-avatar">' + avatarHtml + '</div>' +
                        '<div class="rp-transfer-name">' + esc(name) + '</div>' +
                        '<div class="rp-transfer-note">' + esc(note) + '</div>' +
                        '<div class="rp-transfer-amount">¥' + amount + '</div>' +
                        '<div class="rp-transfer-actions">' +
                            '<button type="button" class="rp-transfer-btn rp-transfer-btn--receive" data-transfer-action="receive">接收转账</button>' +
                            '<button type="button" class="rp-transfer-btn rp-transfer-btn--return" data-transfer-action="return">退回转账</button>' +
                        '</div>' +
                    '</div>';
            }
            return '' +
                '<div class="rp-transfer-modal" id="rp-transfer-modal" role="dialog" aria-modal="true" aria-label="转账状态">' +
                    '<div class="rp-transfer-avatar">' + avatarHtml + '</div>' +
                    '<div class="rp-transfer-name">' + esc(name) + '</div>' +
                    '<div class="rp-transfer-note">' + esc(note) + '</div>' +
                    '<div class="rp-transfer-amount">¥' + amount + '</div>' +
                    '<div class="rp-transfer-result">' + statusText + '</div>' +
                    '<div class="rp-transfer-actions">' +
                        '<button type="button" class="rp-transfer-btn rp-transfer-btn--plain" data-transfer-action="close">完成</button>' +
                    '</div>' +
                '</div>';
        }

        function paint(state) {
            overlay.innerHTML = bodyHtml(state);
            var closeBtn = overlay.querySelector('[data-transfer-action="close"]');
            if (closeBtn) closeBtn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); close(); };
            if (state === 'pending') {
                var receiveBtn = overlay.querySelector('[data-transfer-action="receive"]');
                var returnBtn = overlay.querySelector('[data-transfer-action="return"]');
                if (receiveBtn) receiveBtn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); receive(); };
                if (returnBtn) returnBtn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); giveBack(); };
            }
        }

        function receive() {
            if (record.status !== 'pending') return;
            if (record.from === 'system') {
                data.myBalance = Number(data.myBalance || 0) + Number(record.amount || 0);
                data.systemBalance = Number(data.systemBalance || 0) - Number(record.amount || 0);
            }
            record.status = 'received';
            record.receivedAt = Date.now();

            if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
            if (typeof window.playSound === 'function') window.playSound('message');
            if (typeof window.showNotification === 'function') window.showNotification('转账已接收 ¥' + amount, 'success');
            addChatCard(record);
            paint('received');
        }

        function giveBack() {
            if (record.status !== 'pending') return;
            if (record.from === 'system') {
                data.systemBalance = Number(data.systemBalance || 0) + Number(record.amount || 0);
            }
            record.status = 'returned';
            record.returnedAt = Date.now();

            if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
            if (typeof window.showNotification === 'function') window.showNotification('转账已退回', 'info');
            addChatCard(record);
            paint('returned');
        }

        overlay.onclick = function (e) {
            if (e.target === overlay) close();
        };

        if (isPending) paint('pending');
        else paint(record.status === 'received' ? 'received' : 'returned');
    };
})();
