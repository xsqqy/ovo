/* 备份提醒 v123
   - 距离上次备份或上次提醒满 7 天，进入首页后弹窗
   - 取消：从当前时间重新计算，7 天后再提醒
   - 去备份：跳到数据管理里的「全量备份」抽屉
   - 导出成功后由 utils.js 写入 lastFullBackupAt，并重新计算 7 天
*/
(function () {
  'use strict';

  var DAY = 24 * 60 * 60 * 1000;
  var PERIOD = 7 * DAY;
  var KEY_BACKUP = 'lastFullBackupAt';
  var KEY_PROMPT = 'exportReminderLastShown';
  var shown = false;
  var checking = false;

  function num(key) {
    try {
      var v = Number(AppStore.getItem(key) || 0);
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function due() {
    var last = Math.max(num(KEY_BACKUP), num(KEY_PROMPT));
    if (!last) return true;
    return (Date.now() - last) >= PERIOD;
  }

  function splashVisible() {
    var love = document.getElementById('splash-love');
    if (love) {
      try {
        if (getComputedStyle(love).display !== 'none') return true;
      } catch (e) {
        return love.style.display !== 'none';
      }
    }
    var splash = document.getElementById('splash-declaration');
    if (!splash) return false;
    if (document.documentElement.getAttribute('data-splash-signed') === '1') return false;
    if (splash.classList.contains('splash-fade-out')) return false;
    try {
      return getComputedStyle(splash).display !== 'none';
    } catch (e) {
      return splash.style.display !== 'none';
    }
  }

  function build() {
    var old = document.getElementById('backup-reminder-overlay');
    if (old) old.parentNode.removeChild(old);

    var overlay = document.createElement('div');
    overlay.id = 'backup-reminder-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'backup-reminder-title');
    overlay.innerHTML =
      '<div class="br-card">' +
        '<div class="br-kicker">BACKUP</div>' +
        '<div class="br-title" id="backup-reminder-title">该备份了</div>' +
        '<div class="br-desc">已经 7 天没有导出备份。清理缓存或换设备前，备份可以保住聊天、字卡和设置。</div>' +
        '<div class="br-actions">' +
          '<button type="button" class="br-btn br-btn-ghost" data-br="cancel">取消</button>' +
          '<button type="button" class="br-btn br-btn-primary" data-br="go">去备份</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (e) {
      var action = e.target && e.target.getAttribute && e.target.getAttribute('data-br');
      if (action === 'cancel') cancel();
      else if (action === 'go') goBackup();
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () { overlay.classList.add('show'); });
    });
    setTimeout(function () {
      var btn = overlay.querySelector('[data-br="cancel"]');
      if (btn) btn.focus();
    }, 260);
  }

  function close() {
    var overlay = document.getElementById('backup-reminder-overlay');
    if (!overlay) return;
    overlay.classList.remove('show');
    setTimeout(function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 220);
  }

  function cancel() {
    try { AppStore.setItem(KEY_PROMPT, String(Date.now())); } catch (e) {}
    close();
  }

  function goBackup() {
    close();
    setTimeout(function () {
      var modal = document.getElementById('data-modal');
      if (!modal) {
        var settings = document.getElementById('data-settings');
        if (settings) settings.click();
        return;
      }
      try {
        if (typeof showModal === 'function') showModal(modal);
        else modal.style.display = 'flex';
      } catch (e) {
        modal.style.display = 'flex';
      }
      setTimeout(function () {
        var tile = document.getElementById('dm-tile-full-backup');
        if (tile) tile.click();
      }, 450);
    }, 240);
  }

  function maybeShow() {
    if (shown || checking) return;
    if (splashVisible()) {
      setTimeout(maybeShow, 1200);
      return;
    }
    if (!document.body || !document.body.classList.contains('home-active')) {
      setTimeout(maybeShow, 1000);
      return;
    }
    if (!due()) return;
    shown = true;
    build();
  }

  function start() {
    setTimeout(maybeShow, 3000);
  }

  window.BackupReminder = {
    cancel: cancel,
    goBackup: goBackup,
    check: maybeShow
  };

  window.addEventListener('ovo-backup-completed', function () {
    if (shown) close();
  });

  try {
    if (window.DoubaoStore && DoubaoStore.ready) DoubaoStore.ready.then(start);
    else start();
  } catch (e) {
    start();
  }
})();
