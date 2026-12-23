/* ============================================================
   v141：键盘态顶栏固定辅助
   - 记录 header 的真实高度，给 main-chat-area 让位
   - 聚焦输入框后把页面 scroll 归零，避免 iOS 把整页往上推
   - 不依赖 visualViewport.offsetTop，body 始终从 0 开始
   ============================================================ */
(function () {
    'use strict';
    if (window.__ovoKeyboardV141) return;
    window.__ovoKeyboardV141 = true;

    var root = document.documentElement;
    var input = null;
    var header = null;

    function measureHeader() {
        header = document.querySelector('.header');
        if (!header) return;
        var h = header.getBoundingClientRect().height;
        if (!h || !isFinite(h)) h = 62;
        root.style.setProperty('--kb-header-h', Math.round(h) + 'px');
    }

    function resetPageScroll() {
        if (!input || document.activeElement !== input) return;
        try { window.scrollTo(0, 0); } catch (e) { }
        try { root.scrollTop = 0; } catch (e) { }
        try { document.body.scrollTop = 0; } catch (e) { }
    }

    function onFocus() {
        root.setAttribute('data-input-focus', '1');
        measureHeader();
        resetPageScroll();
        setTimeout(function () { measureHeader(); resetPageScroll(); }, 80);
        setTimeout(function () { measureHeader(); resetPageScroll(); }, 280);
    }

    function onBlur() {
        setTimeout(function () {
            if (document.activeElement !== input) root.removeAttribute('data-input-focus');
        }, 40);
    }

    function bind() {
        input = document.getElementById('message-input');
        if (!input || input.__ovoKeyboardV141) return;
        input.__ovoKeyboardV141 = true;
        input.addEventListener('focus', onFocus, { passive: true });
        input.addEventListener('blur', onBlur, { passive: true });
        input.addEventListener('input', function () {
            if (root.getAttribute('data-kb') === 'open') resetPageScroll();
        }, { passive: true });
        header = document.querySelector('.header');
        if (header && window.ResizeObserver) {
            try {
                new ResizeObserver(function () { measureHeader(); }).observe(header);
            } catch (e) { }
        }
        window.addEventListener('resize', measureHeader);
        window.addEventListener('orientationchange', function () {
            setTimeout(measureHeader, 240);
        });
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function () {
                measureHeader();
                resetPageScroll();
            });
            window.visualViewport.addEventListener('scroll', function () {
                if (root.getAttribute('data-kb') === 'open') resetPageScroll();
            });
        }
        measureHeader();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { bind(); setTimeout(bind, 500); });
    } else {
        bind();
        setTimeout(bind, 500);
    }
    setTimeout(measureHeader, 1200);
})();
