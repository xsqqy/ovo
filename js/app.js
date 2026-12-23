document.addEventListener('DOMContentLoaded', async () => {
    const loaderBar = document.getElementById('loader-tech-bar');
    const welcomeSubtitle = document.querySelector('.welcome-subtitle-scramble');
    const welcomeScreen = document.getElementById('welcome-animation');
    const disclaimerModal = document.getElementById('disclaimer-modal');
    const acceptDisclaimerBtn = document.getElementById('accept-disclaimer');

    const updateLoader = (text, width) => {
        if (welcomeSubtitle) welcomeSubtitle.textContent = text;
        if (loaderBar) loaderBar.style.width = width;
    };

    const hideWelcomeScreen = (fast) => {
        if (!welcomeScreen) return;
        const fade = fast ? 240 : 800;
        welcomeScreen.classList.add('hidden');
        setTimeout(() => {
            welcomeScreen.style.display = 'none';
            // 加载动画结束后显示主页
            if (typeof window.showHomePage === 'function') {
                window.showHomePage();
            }
            /* v102：初次进入必须是桌面，不允许落在聊天页（loadData/updateUI 之后可能把聊天区顶出来） */
            setTimeout(() => {
                try {
                    const home = document.getElementById('home-container');
                    if (home && !home.classList.contains('active') && typeof window.showHomePage === 'function') {
                        window.showHomePage();
                    }
                } catch (e) { }
            }, 900);
        }, fade);
    };

    const safeAwait = async (promise, fallback = null) => {
        try {
            return await promise;
        } catch (error) {
            console.error('操作失败:', error);
            return fallback;
        }
    };

    try {
        try { setupEventListeners?.(); } catch(e) { console.error('setupEventListeners:', e); }

        if (typeof localforage === 'undefined') {
            console.warn('LocalForage 未加载，将使用 AppStore 降级方案');
        }

        try {
            // 尝试按 SESSION_ID 查找会话专属备份（此时 SESSION_ID 可能尚未初始化，故尝试旧格式）
            const emergencyBackupRaw = AppStore.getItem('BACKUP_V1_critical');
            if (emergencyBackupRaw) {
                const emergencyBackup = JSON.parse(emergencyBackupRaw);
                if (emergencyBackup && Array.isArray(emergencyBackup.messages) && emergencyBackup.messages.length > 0) {
                    console.warn('[boot] 检测到旧格式紧急备份（不含会话ID），后续 loadData 将按需处理');
                }
            }
        } catch (e) {
            console.warn('[boot] 紧急备份检查失败:', e);
        }

        updateLoader('正在建立安全连接...', '10%');
        await safeAwait(initializeSession());

        updateLoader('正在读取记忆存档...', '40%');
        await safeAwait(loadData());

        updateLoader('正在渲染我们的世界...', '70%');
        
        await Promise.allSettled([
            safeAwait(initializeRandomUI?.())
        ]);

        setInterval(checkStatusChange, 60000);

        if (disclaimerModal) {
            const tourSeen = await safeAwait(localforage?.getItem(APP_PREFIX + 'tour_seen'), false);
            
            if (!tourSeen) {
                showModal(disclaimerModal);
                
                if (acceptDisclaimerBtn && !acceptDisclaimerBtn._bound) {
                    acceptDisclaimerBtn._bound = true;
                    acceptDisclaimerBtn.addEventListener('click', () => {
                        hideModal(disclaimerModal);
                        localforage?.setItem(APP_PREFIX + 'tour_seen', true).catch(() => {});
                        /* v122：不再自动弹多步新手引导，基础教程只在数据管理里手动查看 */
                    }, { once: true });
                }
            }
        }

        updateLoader('连接成功，欢迎回来。', '100%');
        /* v103：只有第一次访问才播完整开场；之后秒进桌面，不再每次先看一屏加载 */
        let welcomeSeen = false;
        try { welcomeSeen = await localforage?.getItem(APP_PREFIX + 'welcome_seen'); } catch (e) { }
        if (welcomeSeen) {
            hideWelcomeScreen(true);
        } else {
            try { localforage?.setItem(APP_PREFIX + 'welcome_seen', true).catch(() => {}); } catch (e) {}
            setTimeout(() => hideWelcomeScreen(false), 2600);
        }

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                try {
                    if (typeof saveTimeout !== 'undefined') clearTimeout(saveTimeout);
                } catch (e) {}
                try { _backupCriticalData(); } catch (e) { console.warn('[visibilitychange] 紧急备份失败:', e); }
                try {
                    const p = saveData();
                    if (p && typeof p.catch === 'function') {
                        p.catch(e => console.error('[visibilitychange] 保存失败:', e));
                    }
                } catch (e) {
                    console.error('[visibilitychange] 保存失败:', e);
                }
            } else if (document.visibilityState === 'visible') {
                try {
                    const backup = typeof _tryRecoverFromBackup === 'function' ? _tryRecoverFromBackup() : null;
                    if (backup && Array.isArray(backup.messages) && backup.messages.length > 0 && Array.isArray(messages) && backup.messages.length > messages.length) {
                        // 校验备份是否属于当前会话，防止跨会话污染
                        if (backup.sessionId && String(backup.sessionId) !== String(SESSION_ID)) {
                            console.warn('[visibilitychange] 备份属于其他会话 (' + backup.sessionId + ')，跳过恢复');
                        } else {
                            console.warn('[visibilitychange] 检测到备份消息比当前更多，自动尝试恢复');
                            try {
                                messages = backup.messages.map(m => ({
                                    ...m,
                                    timestamp: new Date(m.timestamp)
                                }));
                                if (backup.settings) Object.assign(settings, backup.settings);
                                if (typeof updateUI === 'function') updateUI();
                                /* 恢复的是消息本体，必须显式重绘（updateUI 现在只做局部同步） */
                                if (typeof renderMessages === 'function') renderMessages();
                                if (typeof throttledSaveData === 'function') throttledSaveData();
                                showNotification('已自动恢复本地临时备份内容', 'warning', 3500);
                            } catch (restoreErr) {
                                console.warn('[visibilitychange] 自动恢复失败，保留当前页面内容:', restoreErr);
                            }
                        }
                    }
                } catch (e) {
                    console.warn('[visibilitychange] 恢复备份失败:', e);
                }
            }
        });

        window.addEventListener('pagehide', () => {
            try { _backupCriticalData(); } catch (e) {}
        });

        window.addEventListener('beforeunload', () => {
            try { _backupCriticalData(); } catch (e) {}
        });

        setInterval(() => {
            saveData().catch(e => console.warn('[autoBackup] 定时保存失败:', e));
        }, 3 * 60 * 1000);

        /* v123：备份提醒已改为可交互弹窗，见 js/backup-reminder.js。
           这里不再用 8 秒 toast，避免同一件事提醒两遍。 */

        setTimeout(async () => {
            if ('Notification' in window && Notification.permission === 'default') {
                try {
                    const permission = await Notification.requestPermission();
                    if (permission === 'granted') {
                        showNotification('已开启系统通知，收到消息时会提醒你', 'success', 3000);
                    }
                } catch(e) {
                    console.warn('通知权限请求失败:', e);
                }
            }
        }, 3000);

    } catch (err) {
        console.error('严重初始化错误:', err);
        try {
            const backup = typeof _tryRecoverFromBackup === 'function' ? _tryRecoverFromBackup() : null;
            if (backup && Array.isArray(backup.messages) && backup.messages.length > 0) {
                messages = backup.messages.map(m => ({
                    ...m,
                    timestamp: new Date(m.timestamp)
                }));
                if (backup.settings) Object.assign(settings, backup.settings);
                if (typeof updateUI === 'function') updateUI();
                if (typeof renderMessages === 'function') renderMessages();
                showNotification('初始化异常，已使用本地紧急备份恢复', 'warning', 5000);
            }
        } catch (recoverErr) {
            console.warn('[boot] 初始化失败后的恢复也失败:', recoverErr);
        }
        updateLoader('加载遇到问题，已强制进入...', '100%');
        setTimeout(hideWelcomeScreen, 3500);
    }
});
/* v129：表情包本地文件读取。GIF 不压缩，保留动图；普通图仍走 optimizeImage。 */
function readImageFileRaw(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(String(e.target.result || ''));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
    });
}
const stickerInput = document.getElementById('sticker-file-input');
            if (stickerInput) {
                stickerInput.addEventListener('change', async (e) => {
                    const files = Array.from(e.target.files);
                    if (!files.length) return;

                    const isGif = f => f.type === 'image/gif';
                    const limitOf = f => isGif(f) ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
                    const oversized = files.filter(f => f.size > limitOf(f));
                    if (oversized.length > 0) {
                        showNotification(oversized.length + ' 张图片超过大小限制（GIF 5MB / 普通图 2MB），已跳过', 'warning');
                    }

                    const validFiles = files.filter(f => f.size <= limitOf(f));
                    if (!validFiles.length) return;

                    showNotification('正在批量处理 ' + validFiles.length + ' 张图片...', 'info');

                    let successCount = 0;
                    let failCount = 0;

                    for (const file of validFiles) {
                        try {
                            // GIF 必须原样读取，走 canvas 压缩会丢动画
                            const base64 = isGif(file) ? await readImageFileRaw(file) : await optimizeImage(file, 300, 0.8);
                            stickerLibrary.push(base64);
                            // 同步更新全局变量
                            window._stickerLibrary = stickerLibrary;
                            successCount++;
                        } catch (err) {
                            console.error(err);
                            failCount++;
                        }
                    }

                    // 通知其他模块表情包已更新
                    try {
                        window.dispatchEvent(new CustomEvent('stickerLibraryUpdated', { detail: { count: stickerLibrary.length } }));
                    } catch(e) {}

                    throttledSaveData();
                    renderReplyLibrary();

                    if (failCount > 0) {
                        showNotification('上传完成：' + successCount + ' 张成功，' + failCount + ' 张失败', 'warning');
                    } else {
                        showNotification('上传成功，共 ' + successCount + ' 张', 'success');
                    }

                    e.target.value = '';
                });
            }
const myStickerQuickUpload = document.getElementById('my-sticker-quick-upload');
if (myStickerQuickUpload) {
    myStickerQuickUpload.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        const isGif = f => f.type === 'image/gif';
        const limitOf = f => isGif(f) ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
        const oversized = files.filter(f => f.size > limitOf(f));
        if (oversized.length > 0) showNotification(oversized.length + ' 张超过限制（GIF 5MB / 普通图 2MB），已跳过', 'warning');
        const validFiles = files.filter(f => f.size <= limitOf(f));
        if (!validFiles.length) return;
        showNotification('正在处理 ' + validFiles.length + ' 张...', 'info');
        let ok = 0, fail = 0;
        for (const file of validFiles) {
            try {
                const base64 = isGif(file) ? await readImageFileRaw(file) : await optimizeImage(file, 300, 0.8);
                myStickerLibrary.push(base64);
                ok++;
            } catch(err) { fail++; }
        }
        throttledSaveData();
        if (typeof renderComboContent === 'function') renderComboContent('my-sticker');
        showNotification(fail > 0 ? `上传完成：${ok} 成功 ${fail} 失败` : `✓ 已添加 ${ok} 张到我的表情库`, fail > 0 ? 'warning' : 'success');
        e.target.value = '';
    });
}

window.addEventListener('load', function() {
    setTimeout(function() {
        try {
            if (AppStore.getItem('dailyGreetingShown') === new Date().toDateString()) return;
            try { if (typeof checkPartnerDailyMood === 'function') checkPartnerDailyMood(); } catch(e2) { console.warn('checkPartnerDailyMood error:', e2); }
            if (typeof _buildDailyGreeting === 'function') _buildDailyGreeting();
            if (window.localforage && window.APP_PREFIX) {
                localforage.getItem(window.APP_PREFIX + 'tour_seen').then(function(seen) {
                    if (seen) {
                        var modal = document.getElementById('daily-greeting-modal');
                        if (modal) modal.classList.remove('hidden');
                        AppStore.setItem('dailyGreetingShown', new Date().toDateString());
                    }
                }).catch(function() {
                    var modal = document.getElementById('daily-greeting-modal');
                    if (modal) modal.classList.remove('hidden');
                    AppStore.setItem('dailyGreetingShown', new Date().toDateString());
                });
            } else {
                var modal = document.getElementById('daily-greeting-modal');
                if (modal) modal.classList.remove('hidden');
                AppStore.setItem('dailyGreetingShown', new Date().toDateString());
            }
        } catch(e) { console.warn('Daily greeting timing error:', e); }
    }, 4500);
}, { once: true });
