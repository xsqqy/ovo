/* ============================================================
   v143 · 对方撤回消息
   - 在“聊天设置 → 消息交互 → 回车键发送”下方提供概率
   - 仅对发送后 2 分钟内的对方消息生效
   - 撤回后气泡消失，聊天中间显示「梦角撤回了一条消息」小字
   - 点击小字打开原消息内容
   ============================================================ */
(function () {
  if (window.__ovoPartnerRecallLoaded) return;
  window.__ovoPartnerRecallLoaded = true;

  var TWO_MIN = 2 * 60 * 1000;
  var MIN_WAIT = 5000;
  var MAX_WAIT = 95000;
  var timers = {};

  function getSettings() {
    return window.settings || {};
  }

  function getMessages() {
    try {
      if (typeof window.ovoGetMessages === 'function') {
        return window.ovoGetMessages() || [];
      }
    } catch (e) { }
    return window.messages || [];
  }

  function partnerName(msg) {
    var s = getSettings();
    return String(
      (msg && msg.sender && msg.sender !== 'user' && msg.sender !== 'system')
        ? (s.partnerName || msg.sender)
        : (s.partnerName || '对方')
    ).trim() || '对方';
  }

  function recallChance() {
    var n = Number(getSettings().partnerRecallChance);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, n));
  }

  function findMessage(id) {
    var list = getMessages();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  function save() {
    try {
      if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
      else if (typeof throttledSaveData === 'function') throttledSaveData();
    } catch (e) {}
  }

  function repaint() {
    try {
      if (typeof window.renderMessages === 'function') window.renderMessages(true);
      else if (typeof renderMessages === 'function') renderMessages(true);
    } catch (e) {}
  }

  function check(id) {
    var msg = findMessage(id);
    if (!msg || msg.recalled || !msg.recallAt) return;
    var ts = new Date(msg.timestamp).getTime();
    if (!isFinite(ts) || Date.now() - ts > TWO_MIN) {
      delete msg.recallAt;
      return;
    }
    if (Date.now() < Number(msg.recallAt)) {
      setTimer(msg);
      return;
    }

    msg.recalled = true;
    msg.recalledAt = Date.now();
    msg.recallBy = 'partner';
    delete msg.recallAt;
    save();
    repaint();
  }

  function setTimer(msg) {
    var key = String(msg.id);
    if (timers[key]) return;
    var wait = Number(msg.recallAt) - Date.now();
    if (!isFinite(wait)) return;
    if (wait < 0) wait = 0;
    timers[key] = setTimeout(function () {
      delete timers[key];
      check(msg.id);
    }, Math.min(wait, 0x7fffffff));
  }

  function schedule(msg) {
    if (!msg || msg.recallChecked || msg.recalled) return;
    if (msg.sender === 'user' || msg.sender === 'system') return;
    if (msg.type === 'system' || msg.type === 'call-event') return;

    msg.recallChecked = true;
    var chance = recallChance();
    if (chance <= 0 || Math.random() * 100 >= chance) return;

    var ts = new Date(msg.timestamp).getTime();
    if (!isFinite(ts) || Date.now() - ts > TWO_MIN) return;
    var left = TWO_MIN - (Date.now() - ts);
    if (left < 5000) return;

    var maxWait = Math.min(MAX_WAIT, left - 1500);
    var minWait = Math.min(MIN_WAIT, Math.max(1000, maxWait - 1000));
    if (maxWait <= minWait) maxWait = minWait + 1000;
    msg.recallAt = Date.now() + minWait + Math.random() * (maxWait - minWait);
    msg.recallBy = 'partner';
    setTimer(msg);
  }

  function scan() {
    var list = getMessages();
    for (var i = 0; i < list.length; i++) {
      var msg = list[i];
      if (msg && msg.recallAt && !msg.recalled) setTimer(msg);
    }
  }

  window.ovoSchedulePartnerRecall = schedule;

  function previewText(msg) {
    if (!msg) return '（消息已不存在）';
    if (msg.type === 'voice') {
      var voice = String(msg.voiceText || '').trim();
      return voice ? '[语音] ' + voice : '[语音]';
    }
    if (msg.type === 'red-packet') return '[红包]';
    if (msg.type === 'survey') return '[问卷] ' + ((msg.survey && msg.survey.question) || '');
    if (msg.type === 'sticker' || msg.sticker || msg.stickerUrl) return '[表情]';
    var images = (Array.isArray(msg.images) && msg.images.length) ? msg.images : (msg.image ? [msg.image] : []);
    if (images.length) return '[图片]';
    return String(msg.text || '').trim() || '（这条消息没有可显示的文字）';
  }

  function previewImage(msg) {
    if (!msg) return '';
    if (Array.isArray(msg.images) && msg.images.length) return msg.images[0];
    return msg.image || '';
  }

  window.openRecallDetail = function (id) {
    var msg = findMessage(id);
    if (!msg) return;

    var mask = document.getElementById('recall-detail-mask');
    if (!mask) {
      mask = document.createElement('div');
      mask.id = 'recall-detail-mask';
      mask.className = 'msg-edit-mask recall-detail-mask';
      mask.innerHTML =
        '<div class="msg-edit-card recall-detail-card" role="dialog" aria-modal="true">' +
          '<div class="msg-edit-head">' +
            '<span class="msg-edit-title">撤回的消息</span>' +
            '<button type="button" class="msg-edit-close" aria-label="关闭">✕</button>' +
          '</div>' +
          '<div class="recall-detail-content"></div>' +
          '<div class="recall-detail-meta"></div>' +
          '<div class="msg-edit-actions"><button type="button" class="msg-edit-cancel recall-detail-close">关闭</button></div>' +
        '</div>';
      document.body.appendChild(mask);
      mask.addEventListener('click', function (e) {
        if (e.target === mask) closeRecallDetail();
      });
      mask.querySelector('.msg-edit-close').addEventListener('click', closeRecallDetail);
      mask.querySelector('.recall-detail-close').addEventListener('click', closeRecallDetail);
    }

    var content = mask.querySelector('.recall-detail-content');
    var meta = mask.querySelector('.recall-detail-meta');
    content.innerHTML = '';

    var image = previewImage(msg);
    if (image) {
      var img = document.createElement('img');
      img.className = 'recall-detail-image';
      img.src = image;
      img.alt = '撤回的图片';
      content.appendChild(img);
    } else {
      var text = document.createElement('div');
      text.className = 'recall-detail-text';
      text.textContent = previewText(msg);
      content.appendChild(text);
    }

    var t = new Date(msg.recalledAt || msg.timestamp);
    var time = isFinite(t.getTime())
      ? t.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
      : '';
    meta.textContent = partnerName(msg) + '撤回于 ' + time;

    document.body.classList.add('modal-open');
    mask.style.display = 'flex';
    requestAnimationFrame(function () { mask.classList.add('show'); });
  };

  function closeRecallDetail() {
    var mask = document.getElementById('recall-detail-mask');
    if (!mask) return;
    mask.classList.remove('show');
    setTimeout(function () {
      if (!mask.classList.contains('show')) {
        mask.style.display = 'none';
        if (!document.querySelector('.modal.is-open')) document.body.classList.remove('modal-open');
      }
    }, 180);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeRecallDetail();
  });

  setTimeout(scan, 1200);
  setInterval(scan, 5000);
})();
