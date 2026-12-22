/* v122：旧的多步新手引导已下线，这里只保留一份静态基础教程。
   不再在首次打开时自动弹出，只能从「数据管理 > 查看基础教程」手动打开。 */
(function () {
    'use strict';

    var previousOverflow = '';

    function getOverlay() {
        return document.getElementById('tour-overlay');
    }

    function startTour() {
        var overlay = getOverlay();
        if (!overlay) return;
        previousOverflow = document.body.style.overflow;
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        try {
            if (window.AppStore && window.AppStore.setItem) window.AppStore.setItem('tour_seen', '1');
        } catch (e) {}
    }

    function endTour() {
        var overlay = getOverlay();
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = previousOverflow || '';
        try {
            if (window.AppStore && window.AppStore.setItem) window.AppStore.setItem('tour_seen', '1');
        } catch (e) {}
    }

    function setupTutorialListeners() {
        var overlay = getOverlay();
        if (!overlay || overlay.dataset.basicTutorialBound === '1') return;
        overlay.dataset.basicTutorialBound = '1';
        overlay.addEventListener('click', function (e) {
            if (e.target === overlay || (e.target.closest && e.target.closest('.basic-tutorial-close, .basic-tutorial-done'))) {
                endTour();
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && overlay.classList.contains('active')) endTour();
        });
    }

    window.startTour = startTour;
    window.endTour = endTour;
    window.setupTutorialListeners = setupTutorialListeners;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupTutorialListeners);
    } else {
        setupTutorialListeners();
    }
})();
