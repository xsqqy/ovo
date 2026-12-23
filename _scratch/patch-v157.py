import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, text):
    io.open(ROOT + '\\' + p, 'wb').write(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

js = read('js/bundle-v156.js')

def rep(old, new, tag):
    global js
    assert js.count(old) == 1, tag + ' count=' + str(js.count(old))
    js = js.replace(old, new)

# 1) 主动让位函数：视频/语音开始时彻底交出音频会话，避免互抢
rep(
    "  function setAmbientSession() {",
    """  /* v157：页面里出现视频/语音时，保活音轨主动退场（暂停 + 挂起 AudioContext + 撤掉 Now Playing），
     把音频会话完整让给视频，避免两边互相抢、视频没声音或卡住。
     视频结束后由 resumeAfterMedia 自动接回。 */
  function stopForMedia() {
    try { if (audio && !audio.paused) audio.pause(); } catch (e) {}
    try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) {}
    try {
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = 'none';
      }
    } catch (e) {}
  }
  function resumeAfterMedia(delay) {
    setTimeout(function () {
      busy = pageMediaBusy();
      if (!wantKeep || mode !== 'audio' || busy) { syncUI(); return; }
      failStreak = 0; nextWait = 0; lastReason = '';
      setPlaybackSession();
      if (!audio || audio.paused) playEl();
      resumeCtx();
      setSession();
      syncUI();
    }, delay || 320);
  }

  function setAmbientSession() {""",
    'stopForMedia')

# 2) 保活音频被系统暂停时，别跟正在播的视频抢
rep(
    """    audio.addEventListener('pause', function () {
      if (!wantKeep || mode !== 'audio') return;""",
    """    audio.addEventListener('pause', function () {
      if (!wantKeep || mode !== 'audio') return;
      /* v157：视频/语音在播时是我们主动让位，别在 pause 事件里反复抢回 */
      if (busy || pageMediaBusy()) { syncUI(); return; }""",
    'pause guard')

# 3) playEl 在别的媒体在播时不起播
rep(
    """  function playEl() {
    try {
      var p = ensureAudio().play();""",
    """  function playEl() {
    try {
      if (busy || pageMediaBusy()) return;
      var p = ensureAudio().play();""",
    'playEl guard')

# 4) 视频/语音开始：让位 + ambient
rep(
    """      /* 视频/语音开始：不掐断保活。播放本身即第三条保活通道，再叠加屏幕锁，
         静音音频若被系统抢占则先让位（避免把视频声音顶掉），播完自动接回 */
      busy = true;
      reqWake();
      syncUI();
    }, true);""",
    """      /* v157：视频/语音开始，保活音轨主动让出音频会话（播放本身就是保活通道），
         播完再由 pause/ended 自动接回 */
      busy = true;
      stopForMedia();
      setAmbientSession();
      reqWake();
      syncUI();
    }, true);""",
    'media play yield')

# 5) 视频/语音结束：接回保活
rep(
    """    document.addEventListener('pause', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 60);
    }, true);
    document.addEventListener('ended', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 120);
    }, true);""",
    """    document.addEventListener('pause', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 60);
      /* v157：视频/语音停下后 0.4s 把保活接回来（暂停后马上播不算，由 pageMediaBusy 判定） */
      resumeAfterMedia(400);
    }, true);
    document.addEventListener('ended', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 120);
      resumeAfterMedia(300);
    }, true);""",
    'media end resume')

# 6) monitorTick：busy 时确保自己已让位
rep(
    """    if (mode === 'audio') {
      if (busy) {
        reqWake();
      } else {""",
    """    if (mode === 'audio') {
      if (busy) {
        if (audio && !audio.paused) stopForMedia();
        reqWake();
      } else {""",
    'monitor busy yield')

write('js/bundle-v157.js', js)
print('js v157 written', len(js.encode('utf-8')))
