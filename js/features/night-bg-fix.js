/* ============================================================
   v143 · 夜间保留自定义聊天背景
   - 夜间且有自定义背景时，不再用不透明容器盖住壁纸
   - 由 CSS 负责容器透明；这里只负责摘掉 html 上的重复压暗层
   - 主题 / 日夜切换会重写 html 内联背景，因此持续监听并重新收口
   ============================================================ */
(function () {
  'use strict';
  if (window.__ovoNightBgFixLoaded) return;
  window.__ovoNightBgFixLoaded = true;

  var savedHtmlBg = null;
  var raf = 0;

  function isWallpaperNight() {
    var html = document.documentElement;
    var body = document.body;
    return html.getAttribute('data-chat-night') === '1'
      && html.getAttribute('data-chat-bg') === '1'
      && !!body
      && !body.classList.contains('home-active');
  }

  function apply() {
    raf = 0;
    var html = document.documentElement;
    if (!html) return;

    /* v146：夜间聊天的背景已经由根画布统一合成（顶部美化 + 壁纸 + 底部美化），
       这里不再把 html 上的背景摘掉，否则会把根画布刚写进去的合成图抹成 none。 */
    if (html.getAttribute('data-ovo-canvas') === '1') {
      savedHtmlBg = null;
      html.removeAttribute('data-night-bg-fix');
      return;
    }

    if (!isWallpaperNight()) {
      html.removeAttribute('data-night-bg-fix');
      if (savedHtmlBg && html.style.getPropertyValue('background-image') === 'none') {
        if (savedHtmlBg.value) {
          html.style.setProperty('background-image', savedHtmlBg.value, savedHtmlBg.priority);
        } else {
          html.style.removeProperty('background-image');
        }
      }
      savedHtmlBg = null;
      return;
    }

    var current = html.style.getPropertyValue('background-image');
    var priority = html.style.getPropertyPriority('background-image');

    /* 主题每次重绘都会把壁纸 + 压暗层写到 html 上。先记住最新值，再摘掉这一层，
       避免它和 body::before 的壁纸叠成两层，越叠越黑。 */
    if (current && current !== 'none') {
      savedHtmlBg = { value: current, priority: priority };
    }
    if (current !== 'none' || priority !== 'important') {
      html.style.setProperty('background-image', 'none', 'important');
    }
    if (html.getAttribute('data-night-bg-fix') !== '1') {
      html.setAttribute('data-night-bg-fix', '1');
    }
  }

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(apply);
  }

  function boot() {
    schedule();
    setTimeout(schedule, 120);
    setTimeout(schedule, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  try {
    var mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-chat-night', 'data-chat-bg', 'style']
    });
    if (document.body) {
      mo.observe(document.body, {
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    }
  } catch (e) { }

  window.addEventListener('pageshow', boot);
  window.addEventListener('ovo:theme-changed', boot);
  window.addEventListener('resize', schedule);
})();
