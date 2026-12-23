import io, sys

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

js = read('js/bundle-v155.js')

def rep(old, new, tag):
    global js
    assert js.count(old) == 1, 'anchor not unique/found: ' + tag + ' count=' + str(js.count(old))
    js = js.replace(old, new)

# 1) 常量与状态
rep(
    "  var lastAliveAt = 0, recoverTimers = [], lastEmittedCode = '';\n",
    """  var lastAliveAt = 0, recoverTimers = [], lastEmittedCode = '';
  var lastCt = -1, lastCtAt = 0;

  /* v156：主音源改成「近静音但非零」的低幅正弦（约 -58dB，耳朵基本听不见，系统判定为在出声）。
     全零波形的 WAV 会被系统当成「没有音频输出」，后台照样掐页、控制中心也不会出现播放卡片；
     非零波形才能拿到真正的音频会话。400Hz @ 8kHz 正好 20 采样一周期，循环无接缝不咔哒。 */
  function toneDataUrl(seconds) {
    try {
      var rate = 8000, n = Math.max(400, rate * (seconds || 2)), amp = 40;
      var buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
      function str(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
      str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      str(36, 'data'); v.setUint32(40, n * 2, true);
      for (var k = 0; k < n; k++) {
        v.setInt16(44 + k * 2, Math.round(amp * Math.sin(2 * Math.PI * 400 * k / rate)), true);
      }
      var bytes = new Uint8Array(buf), parts = [];
      for (var j = 0; j < bytes.length; j += 4096) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(j, j + 4096)));
      }
      return 'data:audio/wav;base64,' + btoa(parts.join(''));
    } catch (e) { return 'silent.wav'; }
  }
  SRC = toneDataUrl(2);
""",
    'vars+tone')

# 2) 音频会话类型：playback / ambient 分开
rep(
    "  function resetAudioSession() {\n    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}\n  }\n",
    """  function resetAudioSession() { try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {} }
  /* v156：没有别的媒体在播时用 playback（会真正占住音频会话、控制中心出卡片）；
     有视频/语音在播时退回 ambient（混音，不把视频声音顶掉）。 */
  function setPlaybackSession() {
    try { if (navigator.audioSession) navigator.audioSession.type = pageMediaBusy() ? 'ambient' : 'playback'; } catch (e) {}
  }
  /* v156：给保活音轨挂一个 Now Playing，让系统「看到」它在播放 */
  function setSession() {
    try {
      if (!('mediaSession' in navigator)) return;
      var art = [];
      try {
        var ico = document.querySelector('link[rel="apple-touch-icon"], link[rel="icon"]');
        if (ico && ico.href) art = [{ src: ico.href, sizes: '192x192', type: 'image/png' }];
      } catch (e) {}
      if (window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: '传讯 · 后台保活中',
          artist: 'O_Q',
          album: 'keepalive',
          artwork: art
        });
      }
      try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
      var hold = function () {
        try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
        try { if (audio && audio.paused) playEl(); } catch (e) {}
      };
      ['pause', 'stop', 'seekbackward', 'seekforward', 'seekto'].forEach(function (a) {
        try { navigator.mediaSession.setActionHandler(a, hold); } catch (e) {}
      });
      try { navigator.mediaSession.setActionHandler('play', hold); } catch (e) {}
    } catch (e) {}
  }
""",
    'session helpers')

# 3) ensureAudio：音量/静音显式放开 + 兜底顺序
rep(
    """    audio.setAttribute('aria-hidden', 'true');
    audio.src = SRC;""",
    """    audio.setAttribute('aria-hidden', 'true');
    audio.setAttribute('x5-playsinline', '');
    audio.volume = 1;
    audio.muted = false;
    audio.src = SRC;""",
    'ensureAudio props')

rep(
    """    audio.addEventListener('error', function () {
      if (!audioFallback) {
        audioFallback = true;
        var d = silentDataUrl(4);
        if (d) { audio.src = d; if (wantKeep) playEl(); return; }
      }
      lastReason = '静音音频加载失败';""",
    """    audio.addEventListener('error', function () {
      if (!audioFallback) {
        audioFallback = true;
        audio.src = 'silent.wav';
        if (wantKeep) playEl();
        return;
      }
      if (audio.src.indexOf('data:') !== 0) {
        var d = silentDataUrl(4);
        if (d) { audio.src = d; if (wantKeep) playEl(); return; }
      }
      lastReason = '保活音频加载失败';""",
    'ensureAudio fallback')

# 4) playing 后落 Now Playing
rep(
    """    audio.addEventListener('playing', function () {
      failStreak = 0; nextWait = 0;
      lastAliveAt = Date.now();""",
    """    audio.addEventListener('playing', function () {
      failStreak = 0; nextWait = 0;
      lastAliveAt = Date.now();
      setSession();""",
    'playing session')

# 5) playEl：成功后补 session
rep(
    """  function playEl() {
    try {
      var p = ensureAudio().play();
      if (p && p.catch) p.catch(function () {
        failStreak++;
        lastReason = '等待首次点击解锁音频';
        syncUI();
      });
""",
    """  function playEl() {
    try {
      var p = ensureAudio().play();
      if (p && p.then) p.then(function () { setSession(); syncUI(); }).catch(function () {});
      if (p && p.catch) p.catch(function () {
        failStreak++;
        lastReason = '等待首次点击解锁音频';
        syncUI();
      });
""",
    'playEl session')

# 6) 各处会话类型：静默保活优先 playback
rep(
    """      if (audio && audio.paused) {
        setAmbientSession();
        playEl();
        resumeCtx();
      }
    }, delay || 320);""",
    """      if (audio && audio.paused) {
        setPlaybackSession();
        playEl();
        resumeCtx();
      }
    }, delay || 320);""",
    'recoverAudio')

rep(
    """      if (busy || pageMediaBusy()) { reqWake(); syncUI(); return; }
      setAmbientSession();""",
    """      if (busy || pageMediaBusy()) { reqWake(); syncUI(); return; }
      setPlaybackSession();""",
    'forceRecover')

rep(
    """    if (mode === 'audio') {
      releaseWakeUnlessWakeMode();
      setAmbientSession();""",
    """    if (mode === 'audio') {
      releaseWakeUnlessWakeMode();
      setPlaybackSession();""",
    'applyMode')

rep(
    """    ensureAudio();
    setAmbientSession();
    applyMode();""",
    """    ensureAudio();
    setPlaybackSession();
    applyMode();
    setSession();""",
    'start')

rep(
    """      } else if (wantKeep) {
        setAmbientSession();
        if (mode === 'audio' && !busy && (!audio || audio.paused)) playEl();""",
    """      } else if (wantKeep) {
        setPlaybackSession();
        if (mode === 'audio' && !busy && (!audio || audio.paused)) playEl();""",
    'visibility hidden')

# 7) 冻结看门狗
rep(
    """        if (!isRunning()) {
          ensureCtx();""",
    """        if (audio && !audio.paused) {
          if (audio.currentTime === lastCt) {
            if (Date.now() - lastCtAt > 4500) {
              lastCtAt = Date.now();
              lastReason = '音频被系统冻结，正在重连';
              try { audio.load(); } catch (e) {}
              playEl();
              setSession();
            }
          } else {
            lastCt = audio.currentTime;
            lastCtAt = Date.now();
          }
        } else {
          lastCt = -1;
          lastCtAt = Date.now();
        }
        if (!isRunning()) {
          ensureCtx();""",
    'watchdog')

# 8) 手势解锁：捕获阶段 + 更多事件
rep(
    """    ['pointerdown', 'touchstart', 'click'].forEach(function (t) {
      document.addEventListener(t, gestureUnlock, false);
    });""",
    """    ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach(function (t) {
      document.addEventListener(t, gestureUnlock, true);
    });""",
    'gestures')

# 9) 状态文案
rep(
    """code: 'LIVE',
        label: mode === 'wake' ? 'LIVE · 屏幕锁保活' : 'LIVE · 页面已保活',""",
    """code: 'LIVE',
        label: mode === 'wake' ? 'LIVE · 屏幕锁保活' : 'LIVE · 音频占用中（控制中心可见）',""",
    'live label')

write('js/bundle-v156.js', js)
print('js written', len(js.encode('utf-8')))
