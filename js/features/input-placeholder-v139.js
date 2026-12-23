/* v139：输入框提示文字覆盖层
   iOS 聚焦 textarea 时偶尔会把原生 placeholder 隐藏，导致「点一下提示就没了」。
   这里用一层 pointer-events:none 的文字覆盖在输入框上：
   - 空值且未聚焦时显示；聚焦/键盘弹起时隐藏，收起后恢复；
   - 有内容时隐藏；
   - 批量模式等 placeholder 文案变化时自动跟随。 */
(function () {
    'use strict';
    if (window.__ovoInputPhV139) return;
    window.__ovoInputPhV139 = true;

    var input = null;
    var ph = null;
    var area = null;
    var raf = 0;
    var mo = null;
    var phText = '';
    var writingPlaceholder = false;

    /* v142：iOS / 内嵌浏览器对 ::placeholder 的透明处理并不可靠，
       只要原生属性还在，就会在覆盖层底下再透出一层字。
       这里把文案抢到 JS 里保存，然后移除原生 placeholder 属性，
       原生层永远不会再画任何字；其它代码设置新文案时由 observer 再接一次。 */
    function adoptPlaceholder() {
        if (!input || writingPlaceholder) return;
        var raw = input.getAttribute('placeholder');
        if (raw === null) return;
        phText = String(raw).trim();
        writingPlaceholder = true;
        try { input.removeAttribute('placeholder'); } catch (e) { }
        writingPlaceholder = false;
    }

    function sync() {
        raf = 0;
        if (!input || !ph || !area) return;
        adoptPlaceholder();
        var text = phText;
        if (ph.textContent !== text) ph.textContent = text;

        var focused = document.activeElement === input;
        var empty = input.value.length === 0;
        /* v141：键盘弹起（输入框聚焦）时不显示提示字，收起键盘后再出现；
           只由覆盖层承担占位文字，原生 placeholder 由 CSS 隐藏，避免重影。 */
        var visible = !!(empty && text && !focused && input.offsetParent !== null && area.offsetParent !== null);
        area.setAttribute('data-ph-overlay', '1');
        ph.setAttribute('data-hidden', visible ? '0' : '1');
        if (!visible) return;

        /* 让覆盖层和输入框的文字区域像素对齐 */
        var ir = input.getBoundingClientRect();
        var ar = area.getBoundingClientRect();
        var cs = getComputedStyle(input);
        var padL = parseFloat(cs.paddingLeft) || 0;
        var padT = parseFloat(cs.paddingTop) || 0;
        var fs = parseFloat(cs.fontSize) || 15;
        var lh = parseFloat(cs.lineHeight);
        if (!lh || !isFinite(lh)) lh = fs * 1.4;
        var w = Math.max(0, ir.width - padL * 2);

        ph.style.left = (ir.left - ar.left + padL) + 'px';
        ph.style.top = (ir.top - ar.top + padT) + 'px';
        ph.style.width = w + 'px';
        ph.style.height = lh + 'px';
        ph.style.lineHeight = lh + 'px';
        ph.style.fontSize = cs.fontSize;
        ph.style.fontWeight = cs.fontWeight;
        ph.style.fontFamily = cs.fontFamily;
        area.setAttribute('data-ph-overlay', '1');
    }

    function schedule() {
        if (raf) return;
        raf = requestAnimationFrame(sync);
    }

    function scheduleSoon() {
        schedule();
        setTimeout(schedule, 60);
        setTimeout(schedule, 180);
    }

    function bind() {
        area = input.closest ? input.closest('.input-area') : null;
        if (!area) area = input.parentElement;
        if (!area) return;

        ['input', 'focus', 'blur', 'click', 'keyup', 'compositionend', 'paste', 'cut', 'change'].forEach(function (ev) {
            input.addEventListener(ev, scheduleSoon, { passive: true });
        });
        area.addEventListener('click', function () { setTimeout(schedule, 40); }, { passive: true });
        area.addEventListener('touchstart', function () { setTimeout(schedule, 120); }, { passive: true });
        /* 进入聊天页、点击任何入口后补一次同步，避免聊天页刚打开时提示层仍是隐藏态 */
        document.addEventListener('click', function () { setTimeout(scheduleSoon, 500); }, true);
        window.addEventListener('pageshow', scheduleSoon, { passive: true });
        try {
            new MutationObserver(scheduleSoon).observe(document.body, {
                attributes: true,
                attributeFilter: ['class']
            });
        } catch (e) { }

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', scheduleSoon);
            window.visualViewport.addEventListener('scroll', scheduleSoon);
        }
        window.addEventListener('resize', scheduleSoon);
        window.addEventListener('orientationchange', function () { setTimeout(schedule, 220); });

        try {
            mo = new MutationObserver(scheduleSoon);
            mo.observe(input, { attributes: true, attributeFilter: ['placeholder'] });
        } catch (e) { }

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(schedule).catch(function () { });
        }
        scheduleSoon();
    }

    function start() {
        input = document.getElementById('message-input');
        ph = document.getElementById('message-input-ph');
        if (!input || !ph) return;
        if (input.__ovoPhBound) { scheduleSoon(); return; }
        input.__ovoPhBound = true;
        bind();
        window.__ovoSyncInputPh = scheduleSoon;
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    setTimeout(start, 400);
})();
