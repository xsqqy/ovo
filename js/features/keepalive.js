/* 传讯 · 后台保活（双通道：静音音频 + 屏幕锁；状态监测 + 自动恢复 + 视频共存）
   移植自上一站 O_Q 的 OQKeep，适配本站 AppStore(IndexedDB) 与设置面板 */
(function () {
  'use strict';
  var K_ON = 'keepaliveEnabled';
  var K_MODE = 'keepaliveMode';
  var SRC = 'silent.wav';

  var audio = null, ctx = null, srcNode = null, sentinel = null;
  var wantKeep = false, mode = 'audio';
  var audioFallback = false, failStreak = 0, lastTryAt = 0, nextWait = 0;
  var mediaPool = [], mediaBound = false, visBound = false;
  var busy = false, lastReason = '', monTimer = null, uiTick = null;
  var wakeWanted = false;
  var lastPauseRetryAt = 0;
  var lastAliveAt = 0, recoverTimers = [], lastEmittedCode = '';

  function stGet(k) { try { return AppStore.getItem(k); } catch (e) { return null; } }
  function stSet(k, v) { try { AppStore.setItem(k, v); } catch (e) {} }

  /* v127：把静音音频标成 ambient（可与其他 App 的视频/音乐混音），
     避免刷视频时把保活音频直接顶掉；系统不支持时静默忽略。 */
  function setAmbientSession() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
  }
  function resetAudioSession() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
  }

  function getOn() {
    var v = stGet(K_ON);
    if (v === null || v === undefined || v === '') return true;
    return v === 'true' || v === '1';
  }
  function getMode() { return stGet(K_MODE) === 'wake' ? 'wake' : 'audio'; }

  /* 内联静音 WAV：silent.wav 缺失/缓存失效时的兜底，不依赖网络 */
  function silentDataUrl(seconds) {
    try {
      var rate = 8000, n = rate * (seconds || 4);
      var buf = new ArrayBuffer(44 + n), v = new DataView(buf);
      function str(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
      str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE');
      str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
      str(36, 'data'); v.setUint32(40, n, true);
      for (var k = 0; k < n; k++) v.setUint8(44 + k, 128);
      var bytes = new Uint8Array(buf), parts = [];
      for (var j = 0; j < bytes.length; j += 4096) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(j, j + 4096)));
      }
      return 'data:audio/wav;base64,' + btoa(parts.join(''));
    } catch (e) { return ''; }
  }

  /* ---------- 通道一：静音音频元素（后台 JS 保活主力） ---------- */
  function ensureAudio() {
    if (audio) return audio;
    audio = document.createElement('audio');
    audio.loop = true;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.setAttribute('aria-hidden', 'true');
    audio.src = SRC;
    audio.addEventListener('error', function () {
      if (!audioFallback) {
        audioFallback = true;
        var d = silentDataUrl(4);
        if (d) { audio.src = d; if (wantKeep) playEl(); return; }
      }
      lastReason = '静音音频加载失败';
    });
    audio.addEventListener('playing', function () {
      failStreak = 0; nextWait = 0;
      lastAliveAt = Date.now();
      clearRecoverTimers();
      if (!busy) lastReason = '';
      syncUI();
    });
    audio.addEventListener('pause', function () {
      if (!wantKeep || mode !== 'audio') return;
      if (!busy) lastReason = '被系统或其他播放打断，正在自动恢复';
      syncUI();
      /* v128：视频抢走音频后按 0.3s / 1.8s / 5s 三档接回，
         视频还在播就先让位，播完由 monitorTick 或可见性变化接回。 */
      var now = Date.now();
      if (now - lastPauseRetryAt < 1200) return;
      lastPauseRetryAt = now;
      clearRecoverTimers();
      recoverAudio(320);
      recoverAudio(1800);
      recoverAudio(5000);
    });
    document.body.appendChild(audio);
    return audio;
  }

  function playEl() {
    try {
      var p = ensureAudio().play();
      if (p && p.catch) p.catch(function () {
        failStreak++;
        lastReason = '等待首次点击解锁音频';
        syncUI();
      });
    } catch (e) { lastReason = '音频播放异常：' + (e.message || e); }
  }

  function clearRecoverTimers() {
    recoverTimers.forEach(function (t) { clearTimeout(t); });
    recoverTimers = [];
  }

  function recoverAudio(delay) {
    var timer = setTimeout(function () {
      recoverTimers = recoverTimers.filter(function (t) { return t !== timer; });
      if (!wantKeep || mode !== 'audio') return;
      if (busy || pageMediaBusy()) return;
      if (audio && audio.paused) {
        setAmbientSession();
        playEl();
        resumeCtx();
      }
    }, delay || 320);
    recoverTimers.push(timer);
  }

  function forceRecover() {
    failStreak = 0; nextWait = 0; lastTryAt = 0; lastPauseRetryAt = 0;
    lastReason = '';
    if (!wantKeep) return;
    if (mode === 'audio') {
      if (busy || pageMediaBusy()) { reqWake(); syncUI(); return; }
      setAmbientSession();
      if (audio && audio.paused) playEl();
      resumeCtx();
    } else if (!sentinel) {
      reqWake();
    }
    syncUI();
  }

  /* ---------- 通道二：AudioContext 静音缓冲（音频元素被拦截时兜底） ---------- */
  function ensureCtx() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        var len = Math.max(1, Math.ceil(ctx.sampleRate));
        var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        srcNode = ctx.createBufferSource();
        srcNode.buffer = buffer;
        srcNode.loop = true;
        srcNode.connect(ctx.destination);
        srcNode.start(0);
      }
    } catch (e) { ctx = null; srcNode = null; lastReason = 'AudioContext 启动失败'; }
    return ctx;
  }
  function resumeCtx() { try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
  function suspendCtx() { try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) {} }

  /* ---------- 通道三：屏幕锁 ---------- */
  function reqWake() {
    wakeWanted = true;
    if (!navigator.wakeLock || !navigator.wakeLock.request) {
      lastReason = '此系统不支持屏幕锁，请改用占用音频';
      return;
    }
    if (document.visibilityState === 'hidden') return;
    if (sentinel) return;
    try {
      navigator.wakeLock.request('screen').then(function (s) {
        sentinel = s;
        s.addEventListener('release', function () {
          if (sentinel === s) {
            sentinel = null;
            if (wantKeep && wakeWanted && document.visibilityState === 'visible') {
              setTimeout(function () { if (wantKeep && wakeWanted && !sentinel) reqWake(); }, 1200);
            }
          }
        });
        syncUI();
      }).catch(function () {
        lastReason = '屏幕锁仅在前台亮屏时生效';
        syncUI();
      });
    } catch (e) {}
  }
  function releaseWake() {
    wakeWanted = false;
    if (sentinel) { try { sentinel.release(); } catch (e) {} sentinel = null; }
  }

  /* ---------- 本页其他媒体（视频/语音）跟踪 ---------- */
  function pageMediaBusy() {
    try {
      var els = document.querySelectorAll('audio,video');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el === audio) continue;
        if (!el.paused && !el.ended && el.readyState > 2) return true;
      }
    } catch (e) {}
    for (var j = mediaPool.length - 1; j >= 0; j--) {
      var m = mediaPool[j];
      if (m === audio) continue;
      if (m.paused || m.ended) { mediaPool.splice(j, 1); continue; }
      if (m.readyState > 2) return true;
    }
    return false;
  }

  function hookMediaPlay() {
    if (mediaBound) return;
    try {
      var proto = window.HTMLMediaElement && HTMLMediaElement.prototype;
      if (proto && proto.play) {
        var orig = proto.play;
        proto.play = function () {
          try {
            if (this !== audio) {
              if (mediaPool.indexOf(this) < 0) mediaPool.push(this);
              /* 视频开始前先切 ambient，让静音保活音频和视频声音共存 */
              setAmbientSession();
            }
          } catch (e) {}
          return orig.apply(this, arguments);
        };
      }
    } catch (e) {}
    document.addEventListener('play', function (e) {
      var el = e.target;
      if (!el || el === audio || !/^(AUDIO|VIDEO)$/.test(el.tagName || '')) return;
      if (mediaPool.indexOf(el) < 0) mediaPool.push(el);
      /* 视频/语音开始：不掐断保活。播放本身即第三条保活通道，再叠加屏幕锁，
         静音音频若被系统抢占则先让位（避免把视频声音顶掉），播完自动接回 */
      busy = true;
      reqWake();
      syncUI();
    }, true);
    document.addEventListener('pause', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 60);
    }, true);
    document.addEventListener('ended', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 120);
    }, true);
    mediaBound = true;
  }

  /* ---------- 状态监测 + 自动恢复 ---------- */
  function isRunning() {
    if (mode === 'audio') {
      return !!(audio && !audio.paused) || !!(ctx && ctx.state === 'running') || !!sentinel;
    }
    return !!sentinel || !!(ctx && ctx.state === 'running');
  }
  function status() {
    if (!wantKeep) return { state: 'stopped', code: 'OFF', label: '已关闭', lastAliveAt: lastAliveAt };
    if (busy || pageMediaBusy()) {
      return {
        state: 'running',
        code: 'VIDEO',
        label: 'VIDEO · 视频/语音在播，借用播放通道保活',
        lastAliveAt: Date.now()
      };
    }
    if (isRunning()) {
      return {
        state: 'running',
        code: 'LIVE',
        label: mode === 'wake' ? 'LIVE · 屏幕锁保活' : 'LIVE · 页面已保活',
        lastAliveAt: lastAliveAt || Date.now()
      };
    }
    if (document.visibilityState === 'hidden') {
      return {
        state: 'interrupted',
        code: 'DEAD',
        label: 'DEAD · 后台音频被系统打断',
        lastAliveAt: lastAliveAt
      };
    }
    return {
      state: 'recovering',
      code: 'RECOVERING',
      label: lastReason || '恢复中 · 等待交互解锁…',
      lastAliveAt: lastAliveAt
    };
  }

  function monitorTick() {
    if (!wantKeep) return;
    busy = pageMediaBusy();
    if (mode === 'audio') {
      if (busy) {
        reqWake();
      } else {
        releaseWakeUnlessWakeMode();
        if (audio && audio.paused) {
          var now = Date.now();
          if (now - lastTryAt >= nextWait) {
            lastTryAt = now;
            playEl();
            failStreak++;
            nextWait = Math.min(20000, 1500 * Math.pow(2, Math.min(4, Math.max(0, failStreak - 1))));
          }
        }
        if (!isRunning()) {
          ensureCtx();
          resumeCtx();
        } else {
          failStreak = 0; nextWait = 0;
        }
      }
    } else {
      if (!sentinel && document.visibilityState === 'visible') reqWake();
    }
    syncUI();
  }
  function releaseWakeUnlessWakeMode() {
    if (mode !== 'wake' && sentinel) {
      wakeWanted = false;
      try { sentinel.release(); } catch (e) {}
      sentinel = null;
    }
  }
  function startMonitor() { stopMonitor(); monTimer = setInterval(monitorTick, 2000); }
  function stopMonitor() { if (monTimer) { clearInterval(monTimer); monTimer = null; } }

  function applyMode() {
    if (!wantKeep) return;
    if (mode === 'audio') {
      releaseWakeUnlessWakeMode();
      setAmbientSession();
      playEl();
      resumeCtx();
    } else {
      try { if (audio) audio.pause(); } catch (e) {}
      suspendCtx();
      reqWake();
    }
  }

  function start() {
    wantKeep = true;
    lastReason = ''; failStreak = 0; nextWait = 0; lastTryAt = 0;
    lastPauseRetryAt = 0; lastAliveAt = Date.now();
    ensureAudio();
    setAmbientSession();
    applyMode();
    startMonitor();
    syncUI();
  }
  function stop() {
    wantKeep = false; busy = false;
    clearRecoverTimers();
    try { if (audio) { audio.pause(); audio.currentTime = 0; } } catch (e) {}
    try { if (srcNode) { srcNode.stop(); srcNode.disconnect(); srcNode = null; } } catch (e) {}
    suspendCtx();
    releaseWake();
    stopMonitor();
    resetAudioSession();
    syncUI();
  }
  function setMode(m) {
    mode = (m === 'wake') ? 'wake' : 'audio';
    stSet(K_MODE, mode);
    failStreak = 0; nextWait = 0; lastReason = '';
    clearRecoverTimers();
    if (wantKeep) applyMode();
    syncUI();
  }

  /* ---------- 解锁：必须在真实手势的调用栈里 play/resume ---------- */
  function gestureUnlock() {
    if (!wantKeep) return;
    forceRecover();
  }
  function bindVis() {
    if (visBound) return;
    hookMediaPlay();
    document.addEventListener('visibilitychange', function () {
      busy = pageMediaBusy();
      if (document.visibilityState === 'visible') {
        if (!wantKeep) return;
        lastReason = ''; failStreak = 0; nextWait = 0; lastTryAt = 0;
        try { resetAudioSession(); } catch (e) {}
        forceRecover();
        return;
      } else if (wantKeep) {
        setAmbientSession();
        if (mode === 'audio' && !busy && (!audio || audio.paused)) playEl();
        resumeCtx();
      }
      syncUI();
    });
    window.addEventListener('pageshow', function () {
      if (wantKeep) forceRecover();
    });
    /* 冒泡阶段：用户激活在冒泡时才稳定生效 */
    ['pointerdown', 'touchstart', 'click'].forEach(function (t) {
      document.addEventListener(t, gestureUnlock, false);
    });
    visBound = true;
  }

  /* ---------- 设置面板同步 ---------- */
  function el(id) { return document.getElementById(id); }
  function emitState(st) {
    var code = st.code || st.state;
    if (code === lastEmittedCode) return;
    lastEmittedCode = code;
    try {
      window.dispatchEvent(new CustomEvent('ovo-keepalive-state', { detail: st }));
    } catch (e) {}
  }

  function syncUI() {
    var sw = el('keepalive-audio-switch');
    var dot = el('keepalive-dot');
    var desc = el('keepalive-audio-desc');
    var row = el('keepalive-bar-row');
    var text = el('keepalive-state-text');
    var segA = el('keepalive-mode-audio');
    var segW = el('keepalive-mode-wake');
    var st = status();
    var code = st.code || st.state;
    if (sw) sw.classList.toggle('active', wantKeep);
    if (dot) dot.className = 'keepalive-dot' + (wantKeep && (code === 'LIVE' || code === 'VIDEO') ? ' alive' : '');
    if (desc) {
      if (!wantKeep) desc.textContent = '双通道：静音音频 + 屏幕锁';
      else desc.textContent = st.label;
    }
    if (row) row.style.display = wantKeep ? 'flex' : 'none';
    if (text) {
      text.textContent = code === 'VIDEO' ? 'VIDEO' : (code === 'LIVE' ? 'LIVE' : (code === 'DEAD' ? 'DEAD' : (code === 'RECOVERING' ? '恢复中' : 'OFF')));
      text.style.color = (code === 'LIVE' || code === 'VIDEO') ? 'var(--accent-color)' : 'var(--text-secondary)';
    }
    var bars = document.querySelectorAll('.keepalive-wave-bar');
    for (var i = 0; i < bars.length; i++) {
      bars[i].style.animationPlayState = (wantKeep && (code === 'LIVE' || code === 'VIDEO')) ? 'running' : 'paused';
    }
    if (segA) segA.classList.toggle('active', mode === 'audio');
    if (segW) segW.classList.toggle('active', mode === 'wake');
    emitState(st);
    if (uiTick) uiTick(st);
  }

  function boot() {
    bindVis();
    wantKeep = getOn();
    mode = getMode();
    if (wantKeep) start(); else syncUI();
    setTimeout(syncUI, 1200);
    setTimeout(function () { if (wantKeep) forceRecover(); }, 2600);
  }

  window.KeepAlive = {
    init: boot,
    start: start,
    stop: stop,
    setMode: setMode,
    getMode: function () { return mode; },
    isOn: function () { return wantKeep; },
    status: status,
    onTick: function (fn) { uiTick = fn; },
    forceRecover: forceRecover,
    onState: function (fn) { window.addEventListener('ovo-keepalive-state', function (e) { fn(e.detail); }); }
  };

  window._toggleKeepaliveAudio = function () {
    var next = !wantKeep;
    stSet(K_ON, next ? 'true' : 'false');
    if (next) start(); else stop();
    try {
      if (typeof showNotification === 'function') {
        showNotification(next ? '后台保活已开启' : '后台保活已关闭', next ? 'success' : 'info', 1800);
      }
    } catch (e) {}
    syncUI();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();