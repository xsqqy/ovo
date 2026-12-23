import io

ROOT = r'D:\projects\ovo'

def read(p):
    return io.open(ROOT + '\\' + p, 'rb').read().decode('utf-8').replace('\r\n', '\n')

def write(p, t):
    io.open(ROOT + '\\' + p, 'wb').write(t.replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))

js = read('js/bundle-v159.js')

def rep(old, new, tag):
    global js
    assert js.count(old) == 1, tag + ' count=' + str(js.count(old))
    js = js.replace(old, new)

rep("  var busy = false, lastReason = '', monTimer = null, uiTick = null;",
    """  var busy = false, lastReason = '', monTimer = null, uiTick = null;
  /* v160：媒体起播保护窗（防止保活音轨在视频起播瞬间把音频会话抢回来） */
  var mediaGraceUntil = 0, mediaGuardUntil = 0;""",
    'vars')

rep("""  function playEl() {
    try {
      if (busy || pageMediaBusy()) return;""",
    """  function playEl() {
    try {
      if (busy || Date.now() < mediaGuardUntil || pageMediaBusy()) return;""",
    'playEl')

rep("""      var hold = function () {
        try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
        try { if (audio && audio.paused) playEl(); } catch (e) {}
      };""",
    """      var hold = function () {
        /* v160：视频/语音在播时，绝不通过 Now Playing 的 pause 事件把音轨抢回来 */
        if (busy || Date.now() < mediaGuardUntil || pageMediaBusy()) return;
        try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {}
        try { if (audio && audio.paused) playEl(); } catch (e) {}
      };""",
    'hold')

rep("""  function pageMediaBusy() {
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
  }""",
    """  function pageMediaBusy() {
    /* v160：判定改成「页面里还有别的媒体在播」就算忙。
       旧逻辑要求 readyState > 2，而边下边播、首帧未就绪、封面图模式的视频
       readyState 常常只有 1~2，会被误判成「没媒体」，于是监视器把静音音轨重新点起来，
       系统随即把视频掐停 —— 这就是「一看视频就被保活阻止」的真正原因。
       再加一段起播保护窗，避免起播那一两秒被抢回。 */
    if (Date.now() < mediaGraceUntil) return true;
    try {
      var els = document.querySelectorAll('audio,video');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el === audio) continue;
        if (el.ended) continue;
        if (!el.paused) return true;
      }
    } catch (e) {}
    for (var j = mediaPool.length - 1; j >= 0; j--) {
      var m = mediaPool[j];
      if (m === audio) continue;
      if (m.ended || m.paused) { mediaPool.splice(j, 1); continue; }
      return true;
    }
    return false;
  }""",
    'busy')

rep("""        proto.play = function () {
          try {
            if (this !== audio) {
              if (mediaPool.indexOf(this) < 0) mediaPool.push(this);
              /* 视频开始前先切 ambient，让静音保活音频和视频声音共存 */
              setAmbientSession();
            }
          } catch (e) {}
          return orig.apply(this, arguments);
        };""",
    """        proto.play = function () {
          try {
            if (this !== audio) {
              if (mediaPool.indexOf(this) < 0) mediaPool.push(this);
              /* v160：在视频真正 play 之前就让位，而不是等 play 事件回来再让。
                 否则系统先看到「另一条音轨在占会话」，视频要么没声音、要么被直接掐掉。 */
              busy = true;
              mediaGuardUntil = Date.now() + 2500;
              mediaGraceUntil = Date.now() + 8000;
              setAmbientSession();
              /* v160：延后 60ms 再暂停保活音轨。同步在 play() 调用栈里暂停另一条音频，
                 iOS/Safari 有概率把这次 play() 直接 abort（视频没声音或起不来）。 */
              setTimeout(function () { stopForMedia(); }, 60);
              syncUI();
            }
          } catch (e) {}
          return orig.apply(this, arguments);
        };""",
    'protoPlay')

rep("""      busy = true;
      stopForMedia();
      setAmbientSession();
      reqWake();
      syncUI();""",
    """      busy = true;
      mediaGuardUntil = Math.max(mediaGuardUntil, Date.now() + 2500);
      mediaGraceUntil = Math.max(mediaGraceUntil, Date.now() + 8000);
      stopForMedia();
      setAmbientSession();
      reqWake();
      syncUI();""",
    'playEvent')

rep("""    document.addEventListener('pause', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 60);
      /* v157：视频/语音停下后 0.4s 把保活接回来（暂停后马上播不算，由 pageMediaBusy 判定） */
      resumeAfterMedia(400);
    }, true);""",
    """    document.addEventListener('pause', function (e) {
      if (e.target === audio) return;
      /* v160：这条媒体停了，立刻撤掉起播保护窗，让保活按真实结果接回 */
      mediaGraceUntil = 0;
      setTimeout(monitorTick, 60);
      /* 视频/语音停下后 0.4s 把保活接回来（暂停后马上又播不算，由 pageMediaBusy 判定） */
      resumeAfterMedia(400);
    }, true);""",
    'pauseEvent')

rep("""    document.addEventListener('ended', function (e) {
      if (e.target === audio) return;
      setTimeout(monitorTick, 120);
      resumeAfterMedia(300);
    }, true);""",
    """    document.addEventListener('ended', function (e) {
      if (e.target === audio) return;
      mediaGraceUntil = 0;
      setTimeout(monitorTick, 120);
      /* v160：视频播完 0.3s 接回，再用 1.8s 兜一次，确保看片结束后保活一定回来 */
      resumeAfterMedia(300);
      resumeAfterMedia(1800);
    }, true);""",
    'endedEvent')

write('js/bundle-v160.js', js)
print('js v160 written', len(js.encode('utf-8')))
