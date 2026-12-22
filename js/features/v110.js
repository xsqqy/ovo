/* v110：屏蔽非输入区域的系统长按菜单，输入区域不影响编辑 / 粘贴 */
(function () {
    'use strict';

    function isEditableTarget(target) {
        if (!target || !target.closest) return false;
        return !!target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], .allow-select');
    }

    document.addEventListener('contextmenu', function (e) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
    }, true);

    document.addEventListener('selectstart', function (e) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
    }, true);
})();
