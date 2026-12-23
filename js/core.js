/*核心应用逻辑：数据加载保存、消息渲染、会话管理等*/

        function clearAllAppData() {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.6);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s ease;';
    overlay.innerHTML = `
        <div style="background:var(--secondary-bg);border-radius:20px;padding:24px;width:88%;max-width:340px;box-shadow:0 20px 60px rgba(0,0,0,0.4);animation:modalContentSlideIn 0.3s ease forwards;">
            <div style="text-align:center;margin-bottom:20px;">
                <div style="width:52px;height:52px;border-radius:50%;background:rgba(255,80,80,0.12);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;">
                    <i class="fas fa-trash-alt" style="color:#ff5050;font-size:20px;"></i>
                </div>
                <div style="font-size:16px;font-weight:700;color:var(--text-primary);margin-bottom:6px;">重置数据</div>
                <div style="font-size:12px;color:var(--text-secondary);">请选择要重置的范围</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
                <button id="_reset_current" style="width:100%;padding:12px 16px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);color:var(--text-primary);font-size:13px;font-weight:600;cursor:pointer;text-align:left;display:flex;align-items:center;gap:10px;transition:all 0.2s;">
                    <i class="fas fa-comment-slash" style="color:var(--accent-color);font-size:15px;width:18px;text-align:center;"></i>
                    <span>仅清除当前会话消息</span>
                </button>
                <button id="_reset_all" style="width:100%;padding:12px 16px;border:1px solid rgba(255,80,80,0.3);border-radius:12px;background:rgba(255,80,80,0.06);color:#ff5050;font-size:13px;font-weight:600;cursor:pointer;text-align:left;display:flex;align-items:center;gap:10px;transition:all 0.2s;">
                    <i class="fas fa-bomb" style="font-size:15px;width:18px;text-align:center;"></i>
                    <span>重置所有数据（完全清空）</span>
                </button>
                <button id="_reset_cancel" style="width:100%;padding:10px 16px;border:none;border-radius:12px;background:none;color:var(--text-secondary);font-size:13px;cursor:pointer;transition:all 0.2s;">取消</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    function closeDialog() { overlay.remove(); }
    overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
    const _resetCancelBtn = document.getElementById('_reset_cancel');
    const _resetCurrentBtn = document.getElementById('_reset_current');
    const _resetAllBtn = document.getElementById('_reset_all');

    if (_resetCancelBtn) _resetCancelBtn.onclick = closeDialog;

    if (_resetCurrentBtn) _resetCurrentBtn.onclick = () => {
        closeDialog();
        if (confirm('确定要清除当前会话的所有消息吗？此操作无法恢复！')) {
            messages = [];
            window.messages = messages; // 双保险：同步 window 属性
            displayedMessageCount = HISTORY_BATCH_SIZE;

            // 立即清除 AppStore 备份，防止 _tryRecoverFromBackup 在 IndexedDB 写入前恢复旧消息
            try { AppStore.removeItem('BACKUP_V1_critical'); } catch(e) {}
            try { AppStore.removeItem('BACKUP_V1_timestamp'); } catch(e) {}

            // 直接写入 IndexedDB（跳过 500ms 防抖），确保刷新后不恢复
            localforage.setItem(getStorageKey('chatMessages'), []).catch(() => {});

            renderMessages();
            showNotification('当前会话消息已清除', 'success');
        }
    };

    if (_resetAllBtn) _resetAllBtn.onclick = () => {
        closeDialog();
        if (confirm('【高危操作】确定要重置所有数据吗？此操作将清除所有本地数据且无法恢复！')) {
            window._skipBackup = true;
            messages = [];
            settings = {};
            localforage.clear().then(() => {
                AppStore.clear();
                showNotification('所有数据已重置，页面即将刷新', 'info', 2000);
                setTimeout(() => {
                    if (window.ovoReload) window.ovoReload('?reset=' + Date.now(), 'reset-all');
                    else window.location.href = window.location.pathname + '?reset=' + Date.now();
                }, 2000);
            }).catch(e => {
                window._skipBackup = false;
                showNotification('清除数据时发生错误', 'error');
                console.error("清除 localforage 失败:", e);
            });
        }
    };
}

function loadMoreHistory() {
    const historyLoader = document.getElementById('history-loader');
    const container = DOMElements && DOMElements.chatContainer;
    const currentOldestMsgIndex = messages.length - displayedMessageCount;

    if (!container) return;
    if (isLoadingHistory) return;

    if (currentOldestMsgIndex <= 0) {
        if (historyLoader) historyLoader.style.display = 'none';
        return;
    }

    isLoadingHistory = true;
    if (historyLoader) historyLoader.style.display = 'flex';

    const visibleWrappers = Array.from(container.querySelectorAll('.message-wrapper'));
    const firstVisible = visibleWrappers.find(function(el) {
        return el.offsetTop + el.offsetHeight >= container.scrollTop;
    }) || visibleWrappers[0] || null;

    const anchorId = firstVisible ? firstVisible.dataset.msgId : null;
    const anchorTop = firstVisible ? firstVisible.getBoundingClientRect().top : 0;

    const prevVisibility = container.style.visibility;
    const prevOverflow = container.style.overflow;
    const prevScrollBehavior = container.style.scrollBehavior;
    const prevOpacity = container.style.opacity;

    container.style.opacity = '0.015';
    container.style.visibility = 'hidden';
    container.style.overflow = 'hidden';
    container.style.scrollBehavior = 'auto';

    setTimeout(() => {
        displayedMessageCount = Math.min(messages.length, displayedMessageCount + HISTORY_BATCH_SIZE);
        renderMessages(true);

        requestAnimationFrame(() => {
            if (anchorId) {
                const newAnchor = container.querySelector('[data-msg-id="' + anchorId + '"]');
                if (newAnchor) {
                    const newTop = newAnchor.getBoundingClientRect().top;
                    container.scrollTop += (newTop - anchorTop);
                }
            }

            requestAnimationFrame(() => {
                container.style.opacity = prevOpacity || '';
                container.style.visibility = prevVisibility || '';
                container.style.overflow = prevOverflow || '';
                container.style.scrollBehavior = prevScrollBehavior || '';

                if (historyLoader) {
                    historyLoader.style.display = (messages.length > displayedMessageCount) ? 'flex' : 'none';
                }
                isLoadingHistory = false;
            });
        });
    }, 120);
}


        function getDefaultSettings() {
            return {
                partnerName: "梦角",
                myName: "我",
                myStatus: "在线",
                partnerStatus: "在线",
                isDarkMode: false,
                colorTheme: "gold",
                soundEnabled: true,
                typingIndicatorEnabled: true,
                readReceiptsEnabled: true,
                replyEnabled: true,
                lastStatusChange: Date.now(),
                nextStatusChange: 1 + Math.random() * 7,
                fontSize: 16,
                bubbleStyle: 'standard',
                messageFontFamily: "'Noto Serif SC', serif",
                messageFontWeight: 400,
                messageLineHeight: 1.5,
                replyDelayMin: 3000,
                replyDelayMax: 7000,
                replyPacingMode: 'burst',
                waitUntilDoneEnabled: false,
                waitUntilDoneSeconds: 5,
                inChatAvatarEnabled: true,
                inChatAvatarSize: 36,
                inChatAvatarPosition: 'center',
                alwaysShowAvatar: false,
                showPartnerNameInChat: false,
                customFontUrl: "", 
        customBubbleCss: "",
        customGlobalCss: "",
                myAvatarFrame: null, 
                partnerAvatarFrame: null,
                myAvatarShape: 'circle',
                partnerAvatarShape: 'circle',
autoSendEnabled: false,
autoSendInterval: 5,
/* v97：主动发消息改成区间 + 不发送概率（老用户由 autoSendInterval 迁移成 min=max） */
autoSendMinInterval: 5,
autoSendMaxInterval: 5,
autoSendSkipChance: 0,
        moyuAutoGenerateEnabled: false,
        moyuAutoGenerateInterval: 60,
        moyuShowDetail: true,
        // 信封投递设置
        envelopeAutoSendEnabled: false,
        envelopeAutoSendMinVal: 1,
        envelopeAutoSendMinUnit: 'hours',
        envelopeAutoSendMaxVal: 3,
        envelopeAutoSendMaxUnit: 'hours',
        envelopeCustomRuleEnabled: false,
        envelopeReplyMinVal: 10,
        envelopeReplyMinUnit: 'hours',
        envelopeReplyMaxVal: 24,
        envelopeReplyMaxUnit: 'hours',
        envelopeReplyMinSentences: 8,
        envelopeReplyMaxSentences: 12,
        // 主页绑定会话开关（默认关闭）
        homeSessionBindEnabled: false,
        allowReadNoReply: false, 
        readNoReplyChance: 0.2,
        timeFormat: 'HH:mm',
        timestampPosition: 'bubbleBelow',
        timestampFilter: 'all',
        timestampColor: '#9F98AA',
        timestampSize: 11.5,
        timestampWeight: 400,
        timestampBgColor: '#FFFFFF',
        timestampBgOpacity: 50,
        customSoundUrl: '',
        // 音效：两方分别可选（若对应 URL 为空则使用内置预设）
        mySendSoundPreset: 'tone_low',
        mySendCustomSoundUrl: '',
        partnerMessageSoundPreset: 'tone_low',
        partnerMessageCustomSoundUrl: '',
        myPokeSoundPreset: 'tone_low',
        myPokeCustomSoundUrl: '',
        partnerPokeSoundPreset: 'tone_low',
        partnerPokeCustomSoundUrl: '',
        soundVolume: 0.15,
        bottomCollapseMode: true,
        emojiMixEnabled: true,
        kaomojiMixEnabled: true,
        /* v97：随机的回复条数与各功能的出现概率（默认值 = 原先写死的概率） */
        replyCountMin: 1,
        replyCountMax: 3,
        emojiMixChance: 20,
        kaomojiMixChance: 25,
        pinyinCardChance: 30,
        callChance: 25,
        enterKeySendEnabled: false,
        /* v143：对方撤回消息概率（0–100），只在发送后 2 分钟内生效 */
        partnerRecallChance: 0,
        pinyinCardEnabled: false,
        pinyinCardMin: 2,
        pinyinCardMax: 3,
        /* v128：字卡变形（原卡/变形卡/拼字卡统一分配） */
        cardVariationEnabled: false,
        cardVariationOriginalWeight: 70,
        cardVariationWeight: 30,
        cardVariationAddWeight: 40,
        cardVariationDeleteWeight: 20,
        cardVariationReplaceWeight: 20,
        cardVariationComposeWeight: 20,
        cardVariationGranularity: 'block',
        cardVariationChat: true,
        cardVariationMoments: false,
        cardVariationEnvelope: false,
        /* v128：本机保活断开时，由 Cloudflare 延迟补一句 */
        serverReplyEnabled: false
            };
        }


        function renderBackgroundGallery() {
            const list = document.getElementById('background-gallery-list');
            if (!list) return;

            list.innerHTML = '';

            
            const addBtn = document.createElement('div');
            addBtn.className = 'bg-item bg-add-btn';
            
            addBtn.innerHTML = '<i class="fas fa-plus"></i><span></span>';
            addBtn.onclick = () => document.getElementById('bg-gallery-input').click();
            list.appendChild(addBtn);

            const currentBg = safeGetItem(getStorageKey('chatBackground'));

            savedBackgrounds.forEach((bg, index) => {
                const item = document.createElement('div');
                let isActive = false;

                if (currentBg && currentBg === bg.value) isActive = true;

                item.className = `bg-item ${isActive ? 'active': ''}`;

                if (bg.type === 'image') {
                    item.innerHTML = `<img src="${bg.value}" loading="lazy" alt="bg">`;
                } else {
                    item.innerHTML = `<div class="bg-color-block" style="background: ${bg.value}"></div>`;
                }

                item.onclick = (e) => {
                    if (e.target.closest('.bg-delete-btn')) return;
                    try {
                        applyBackground(bg.value);
                        try { safeSetItem(getStorageKey('chatBackground'), bg.value); } catch(_) {}
                        localforage.setItem(getStorageKey('chatBackground'), bg.value);
                        renderBackgroundGallery();
                        showNotification('背景已切换', 'success');
                    } catch(err) {
                        console.error('[renderBackgroundGallery] 点击背景出错:', err);
                        showNotification && showNotification('背景切换失败', 'error');
                    }
                };

                if (bg.id.startsWith('user-')) {
                    const delBtn = document.createElement('div');
                    delBtn.className = 'bg-delete-btn';
                    delBtn.innerHTML = '<i class="fas fa-trash"></i>';
                    delBtn.title = "删除此背景";
                    delBtn.onclick = (e) => {
                        e.stopPropagation();
                        if (confirm('确定删除这张背景图吗？')) {
                            savedBackgrounds.splice(index, 1);
                            saveBackgroundGallery();

                            if (isActive) {
                                removeBackground(); 
                                renderBackgroundGallery();
                            } else {
                                renderBackgroundGallery();
                            }
                        }
                    };
                    item.appendChild(delBtn);
                }

                list.appendChild(item);
            });
        }



        function saveBackgroundGallery() {
    localforage.setItem(getStorageKey('backgroundGallery'), savedBackgrounds);
}


        const applyBackground = (value) => {
            if (!value || typeof value !== 'string') return;
            try {
                let cssValue;
                if (value.startsWith('linear-gradient') || value.startsWith('#') || value.startsWith('rgb')) {
                    cssValue = value;
                    document.documentElement.style.setProperty('--chat-bg-image', value);
                } else {
                    cssValue = value.startsWith('url(') ? value : `url(${value})`;
                    document.documentElement.style.setProperty('--chat-bg-image', cssValue);
                }
                document.body.classList.add('with-background');
                /* v97：给 html 打标记，CSS 里据此把聊天容器/主区底色清成透明，让用户背景真正透出来 */
                document.documentElement.setAttribute('data-chat-bg', '1');

                // 确保 chatContainer 上没有残留的内联背景遮挡 body::before
                const chatContainer = document.getElementById('chat-container');
                if (chatContainer) {
                    chatContainer.style.removeProperty('background');
                }
                const mainArea = document.querySelector('#chat-container .main-chat-area') || document.querySelector('.main-chat-area');
                if (mainArea) {
                    mainArea.style.removeProperty('background');
                    mainArea.style.removeProperty('background-color');
                }

                // 同步到 Home 界面
                if (typeof window.syncChatBgToHome === 'function') {
                    window.syncChatBgToHome(cssValue);
                }
            } catch (e) {
                if (typeof removeBackground === 'function') removeBackground();
            }
        };
        window.applyBackground = applyBackground;


/* v103：数据是否已从存储读回。未读回前不许渲染「暂无消息」、不许写回存储，
   否则首屏会先看到空聊天，甚至把空数组覆盖到真实数据上（聊天记录消失的元凶之一）。 */
window.__ovoDataReady = false;

const loadData = async () => {
    try {
        settings = getDefaultSettings();

        
        const results = await Promise.allSettled([
            localforage.getItem(getStorageKey('chatSettings')),
            localforage.getItem(getStorageKey('chatMessages')),
            localforage.getItem(getStorageKey('backgroundGallery')),
            localforage.getItem(getStorageKey('customReplies')),
            localforage.getItem(getStorageKey('customPokes')),
            localforage.getItem(getStorageKey('customStatuses')),
            localforage.getItem(getStorageKey('myPokes')),
            localforage.getItem(getStorageKey('customMottos')),
            localforage.getItem(getStorageKey('customIntros')),
            localforage.getItem(getStorageKey('stickerLibrary')),
            localforage.getItem(`${APP_PREFIX}customThemes`),
            localforage.getItem(getStorageKey('chatBackground')),
            localforage.getItem(getStorageKey('partnerAvatar')),
            localforage.getItem(getStorageKey('myAvatar')),
            localforage.getItem(getStorageKey('partnerPersonas')), 
            localforage.getItem(getStorageKey('showPartnerNameInChat')),
            localforage.getItem(`${APP_PREFIX}themeSchemes`),
            localforage.getItem(getStorageKey('myStickerLibrary')),
            localforage.getItem(getStorageKey('customReplyGroups')),
            localforage.getItem(getStorageKey('customPokeGroups')),
            localforage.getItem(getStorageKey('customStatusGroups')),
            localforage.getItem(getStorageKey('kaomojiLibrary')),
            localforage.getItem(getStorageKey('kaomojiGroups')),
            localforage.getItem(getStorageKey('customStickerGroups')),
            localforage.getItem(getStorageKey('moyuRecords')),
            localforage.getItem(getStorageKey('moyuLocations')),
            localforage.getItem(getStorageKey('moyuActivities')),
            localforage.getItem(getStorageKey('currentMoyuRecord')),
            localforage.getItem(getStorageKey('moyuUnread')),
            localforage.getItem(getStorageKey('moyuWorkSession')),
            localforage.getItem(getStorageKey('transferData')),
            localforage.getItem(getStorageKey('customVoices')),
            localforage.getItem(getStorageKey('customVoiceGroups'))
        ]);
        const getVal = (index) => results[index].status === 'fulfilled' ? results[index].value : null;

        const savedSettings = getVal(0);
        const savedMessages = getVal(1);
        const savedBgGallery = getVal(2);
        const savedCustomReplies = getVal(3);
        const savedPokes = getVal(4);
        const savedStatuses = getVal(5);
        const savedMyPokes = getVal(6);
        const savedMottos = getVal(7);
        const savedIntros = getVal(8);
        const savedStickers = getVal(9);
        const savedCustomThemes = getVal(10);
        const savedChatBg = getVal(11);
        // 头像优先从 localforage 读取，如果没有则从 AppStore 读取备份
        let partnerAvatarSrc = getVal(12);
        let myAvatarSrc = getVal(13);
        if (!partnerAvatarSrc && SESSION_ID) {
            try {
                partnerAvatarSrc = AppStore.getItem(`${APP_PREFIX}${SESSION_ID}_partnerAvatar`);
            } catch(e) {}
        }
        if (!myAvatarSrc && SESSION_ID) {
            try {
                myAvatarSrc = AppStore.getItem(`${APP_PREFIX}${SESSION_ID}_myAvatar`);
            } catch(e) {}
        }
        const savedPartnerPersonas = getVal(14);
        const savedShowNameConfig = getVal(15);
        const savedThemeSchemes = getVal(16);
        const savedMyStickers = getVal(17);
        const savedReplyGroups = getVal(18);
        const savedPokeGroups = getVal(19);
        const savedStatusGroups = getVal(20);
        const savedKaomojiLibrary = getVal(21);
        const savedKaomojiGroups = getVal(22);
        const savedStickerGroups = getVal(23);
        const savedMoyuRecords = getVal(24);
        const savedMoyuLocations = getVal(25);
        const savedMoyuActivities = getVal(26);
        const savedCurrentMoyuRecord = getVal(27);
        const savedMoyuUnread = getVal(28);
        const savedMoyuWorkSession = getVal(29);
        const savedTransferData = getVal(30);
        const savedVoices = getVal(31);
        const savedVoiceGroups = getVal(32);

        if (savedPartnerPersonas) partnerPersonas = savedPartnerPersonas;

        if (savedSettings) Object.assign(settings, savedSettings);
        window.settings = settings; // 暴露到 window，供 home.js 等模块读取
        try {
            window.dispatchEvent(new CustomEvent('ovo-settings-ready'));
        } catch (e) {}

        /* v123：主动消息统一交给 Cloudflare 后台保活，避免 App 内定时器和 Worker 同时发两遍。
           设置页里的「主动发消息给我」已经移除。这里不只关掉内存状态，也把存量的 true 写回，
           否则用户直接关页面、saveData 还没跑，下次又会被历史设置重新打开。 */
        try {
            var autoSendRetiredDirty = false;
            if (settings.autoSendEnabled) {
                settings.autoSendEnabled = false;
                autoSendRetiredDirty = true;
            }
            if (AppStore.getItem('localAutoSendRetiredV123') !== '1') {
                AppStore.setItem('localAutoSendRetiredV123', '1');
                autoSendRetiredDirty = true;
            }
            if (autoSendRetiredDirty && window.localforage) {
                localforage.setItem(getStorageKey('chatSettings'), settings).catch(function() {});
            }
        } catch (e) {}

        // v97 迁移：老的「主动发送间隔」是单值，升级成 min=max 的区间
        if (savedSettings && savedSettings.autoSendMinInterval === undefined) {
            var legacyInterval = Number(savedSettings.autoSendInterval);
            if (isFinite(legacyInterval) && legacyInterval >= 1) {
                settings.autoSendMinInterval = legacyInterval;
                settings.autoSendMaxInterval = legacyInterval;
            }
        }

        if (settings.showPartnerNameInChat !== undefined) {
            showPartnerNameInChat = settings.showPartnerNameInChat;
        } else if (savedShowNameConfig !== null) {
            showPartnerNameInChat = savedShowNameConfig;
        }
        document.body.classList.toggle('show-partner-name', showPartnerNameInChat);
        try {
            if (settings.customFontUrl) applyCustomFont(settings.customFontUrl);
            if (settings.customBubbleCss) applyCustomBubbleCss(settings.customBubbleCss);
            if (settings.customChatUiCss && window.applyCustomChatUiCss) { try { window.applyCustomChatUiCss(settings.customChatUiCss); } catch (e) {} }
            if (settings.customGlobalCss) applyGlobalThemeCss(settings.customGlobalCss);
        } catch(e) { console.warn("样式应用失败", e); }
        
        if (savedPokes) customPokes = savedPokes;
        else customPokes = [...CONSTANTS.POKE_ACTIONS];

        // myPokes 独立库（表情快捷栏专用拍一拍）
        if (savedMyPokes && Array.isArray(savedMyPokes)) {
            myPokes = savedMyPokes;
        } else {
            myPokes = [];
        }

        if (savedStatuses) customStatuses = savedStatuses;
        else customStatuses = [...CONSTANTS.PARTNER_STATUSES];

        if (savedMottos) customMottos = savedMottos;
        else customMottos = [...CONSTANTS.HEADER_MOTTOS];
        
        if (savedIntros) customIntros = savedIntros;
        else customIntros = CONSTANTS.WELCOME_ANIMATIONS.map(a => `${a.line1}|${a.line2}`);

        if (savedMessages && Array.isArray(savedMessages)) {
            messages = savedMessages.map(m => ({
                ...m, timestamp: new Date(m.timestamp)
            }));
            // 检查备份中是否有主存储缺失的消息（如 beforeunload 时保存的通话记录）
            try {
                const backup = _tryRecoverFromBackup();
                if (backup && Array.isArray(backup.messages) && backup.messages.length > 0) {
                    const existingIds = new Set(messages.map(m => String(m.id)));
                    const newMsgs = backup.messages.filter(m => !existingIds.has(String(m.id)));
                    if (newMsgs.length > 0) {
                        console.log('[loadData] 从备份合并', newMsgs.length, '条新消息（如通话记录）');
                        messages.push(...newMsgs.map(m => ({ ...m, timestamp: new Date(m.timestamp) })));
                        messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
                        setTimeout(() => saveData(), 1000);
                    }
                }
            } catch (e) {}
        } else {
            const backup = _tryRecoverFromBackup();
            if (backup && Array.isArray(backup.messages) && backup.messages.length > 0) {
                const timeSince = Math.round((Date.now() - backup.ts) / 60000);
                console.warn(`[loadData] 主存储无消息，正在从备份恢复（备份时间：${timeSince} 分钟前）`);
                messages = backup.messages.map(m => ({
                    ...m, timestamp: new Date(m.timestamp)
                }));
                if (backup.settings) Object.assign(settings, backup.settings);
                setTimeout(() => saveData(), 1000);
                showNotification(
                    `已从备份恢复 ${messages.length} 条消息${backup._truncated ? '（备份为最近200条）' : ''}`,
                    'warning', 6000
                );
            } else {
                messages = [];
            }
        }

        if (savedBgGallery) {
            savedBackgrounds = savedBgGallery;
        } else {
            savedBackgrounds = [{ id: 'preset-1', type: 'color', value: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)' }];
        }

        if (savedCustomReplies) customReplies = savedCustomReplies;
        if (savedReplyGroups) window.customReplyGroups = savedReplyGroups;
        if (savedPokeGroups) window.customPokeGroups = savedPokeGroups;
        if (savedStatusGroups) window.customStatusGroups = savedStatusGroups;
        if (savedStickers) stickerLibrary = savedStickers;
        if (savedMyStickers) myStickerLibrary = savedMyStickers;
        if (savedCustomThemes) customThemes = savedCustomThemes;
        if (savedThemeSchemes) themeSchemes = savedThemeSchemes;
        if (savedKaomojiLibrary) kaomojiLibrary = savedKaomojiLibrary;
        if (savedKaomojiGroups) window.kaomojiGroups = savedKaomojiGroups;
        if (savedStickerGroups) window.customStickerGroups = savedStickerGroups;
        if (savedMoyuRecords) moyuRecords = savedMoyuRecords;
        if (savedMoyuLocations) moyuLocations = savedMoyuLocations;
        if (savedMoyuActivities) window.moyuActivities = savedMoyuActivities;
        if (savedCurrentMoyuRecord) window.currentMoyuRecord = savedCurrentMoyuRecord;
        if (savedMoyuUnread) {
            moyuUnread = true;
            // 延迟显示小红点（等待 DOM 加载）
            setTimeout(() => {
                if (typeof window.setMoyuUnread === 'function') window.setMoyuUnread();
            }, 1000);
        }
        if (savedVoices) customVoices = savedVoices;
        if (savedVoiceGroups) window.customVoiceGroups = savedVoiceGroups;
        if (savedMoyuWorkSession) {
            window.moyuWorkSession = savedMoyuWorkSession;
            // 恢复时检查是否需要结束会话
            const now = Date.now();
            if (now >= window.moyuWorkSession.endTime) {
                // 会话已结束，保存到记录列表
                if (!moyuRecords) moyuRecords = [];
                if (window.currentMoyuRecord) {
                    moyuRecords.push({...currentMoyuRecord});
                    localforage.setItem(getStorageKey('moyuRecords'), moyuRecords).catch(() => {});
                }
                window.currentMoyuRecord = null;
                window.moyuWorkSession = null;
                localforage.setItem(getStorageKey('currentMoyuRecord'), null).catch(() => {});
                localforage.setItem(getStorageKey('moyuWorkSession'), null).catch(() => {});
            } else {
                // 会话仍在进行中，设置结束检测
                scheduleWorkEndCheck();
            }
        }
        try { const ce = await localforage.getItem(getStorageKey('customEmojis')); if (ce && Array.isArray(ce)) customEmojis = ce; } catch(e) {}
        if (savedTransferData) transferData = savedTransferData;
        window._customReplies = customReplies;
        window._stickerLibrary = stickerLibrary;
        window._kaomojiLibrary = kaomojiLibrary;
        window._customEmojis = customEmojis;
        window._CONSTANTS = CONSTANTS;

        // 将头像数据保存到 settings，供 Home 页同步使用
        if (partnerAvatarSrc) settings.partnerAvatar = partnerAvatarSrc;
        if (myAvatarSrc) settings.myAvatar = myAvatarSrc;

        if (DOMElements && DOMElements.partner && DOMElements.me) {
            updateAvatar(DOMElements.partner.avatar, partnerAvatarSrc);
            updateAvatar(DOMElements.me.avatar, myAvatarSrc);
        }

        if (savedChatBg) {
            applyBackground(savedChatBg);
        } else {
            const lsBg = safeGetItem(getStorageKey('chatBackground'));
            if (lsBg) {
                applyBackground(lsBg);
                localforage.setItem(getStorageKey('chatBackground'), lsBg);
            }
        }

        try { await initMoodData(); } catch(e) { console.warn("心情数据加载失败", e); }
        try { await loadEnvelopeData(); } catch(e) { console.warn("信封数据加载失败", e); }
        
        displayedMessageCount = HISTORY_BATCH_SIZE;

        /* v103：把「刚发出但还没来得及落盘」的消息补回来 */
        try { await _ovoMergeJournal(); } catch (e) { console.warn('journal merge failed', e); }
        window.__ovoDataReady = true;

        setTimeout(() => {
            if (typeof applyAllAvatarFrames === 'function') applyAllAvatarFrames();
            /* v103：数据到手后主动渲染一次，桌面模式下也不会留下空聊天 */
            try { if (typeof renderMessages === 'function') renderMessages(); } catch (e) { }
            if (typeof manageAutoSendTimer === 'function') manageAutoSendTimer();
            if (typeof manageMoyuAutoGenerateTimer === 'function') manageMoyuAutoGenerateTimer();
            if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer();
            if (typeof checkEnvelopeStatus === 'function') checkEnvelopeStatus();
            if (typeof updateUI === 'function') updateUI();
            try { if (window.V107 && typeof window.V107.syncTS === 'function') window.V107.syncTS(); } catch (e) { }
            if (settings.customBubbleCss) {
                try { applyCustomBubbleCss(settings.customBubbleCss); } catch(e) {}
                if (settings.customChatUiCss && window.applyCustomChatUiCss) { try { window.applyCustomChatUiCss(settings.customChatUiCss); } catch(e) {} }
            }
            // 同步数据到 Home 页
            if (typeof window.syncHomePageData === 'function') {
                window.syncHomePageData();
            }
            // 初始化 Home 页（加载设置等）
            if (typeof window.initHomePage === 'function') {
                window.initHomePage();
            }
        }, 100);

    } catch (e) {
        console.error("LoadData 内部致命错误:", e);
        settings = getDefaultSettings();
        messages = [];
        updateUI();
        if (typeof renderMessages === 'function') renderMessages();
    }
};

const LIBRARY_CONFIG = {
    reply: {
        title: "回复库管理",
        tabs: [
            { id: 'custom', name: '主字卡', mode: 'list' },
            { id: 'kaomojis', name: '颜文字', mode: 'list' },
            { id: 'emojis', name: 'Emoji', mode: 'grid' },
            { id: 'stickers', name: '表情库', mode: 'grid' },
            { id: 'voices', name: '语音', mode: 'list' }
        ]
    },
    moyu: {
        title: "摸鱼管理",
        tabs: [
            { id: 'moyu', name: '摸鱼活动', mode: 'list' },
            { id: 'moyuLocations', name: '工作地点', mode: 'list' }
        ]
    },
    atmosphere: {
        title: "氛围感配置",
        tabs: [
            { id: 'pokes', name: '拍一拍', mode: 'list' },
            { id: 'statuses', name: '对方状态', mode: 'list' },
            { id: 'mottos', name: '顶部格言', mode: 'list' },
            { id: 'intros', name: '开场动画', mode: 'list' }
        ]
    }
};
window.openMyStickerSettings = function() {
    const picker = document.getElementById('user-sticker-picker');
    if (picker) picker.classList.remove('active');
    if (typeof currentMajorTab !== 'undefined') {
        currentMajorTab = 'reply';
        currentSubTab = 'stickers';
    }
    var sidebarBtns = document.querySelectorAll('.sidebar-btn');
    sidebarBtns.forEach(function(b) { b.classList.toggle('active', b.dataset.major === 'reply'); });
    if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
    var modal = document.getElementById('custom-replies-modal');
    if (modal && typeof showModal === 'function') showModal(modal);
};



const _BACKUP_PREFIX = 'BACKUP_V1_';
function _backupCriticalData() {
    if (window._skipBackup) return;
    if (!SESSION_ID) return;
    try {
        const backupPayload = {
            ts: Date.now(),
            messages: messages,
            settings: settings,
            sessionId: SESSION_ID
        };

        let payloadToStore = backupPayload;
        const msgSizeEstimate = messages.length * 500; 
        if (msgSizeEstimate > 3 * 1024 * 1024) {
            payloadToStore = {
                ...backupPayload,
                messages: messages.slice(-200),
                _truncated: true
            };
        }

        const json = JSON.stringify(payloadToStore);

        if (json.length > 4.5 * 1024 * 1024) {
            const smallerPayload = {
                ...payloadToStore,
                messages: messages.slice(-50),
                _truncated: true
            };
            const smallerJson = JSON.stringify(smallerPayload);
            AppStore.setItem(_BACKUP_PREFIX + SESSION_ID + '_critical', smallerJson);
        } else {
            AppStore.setItem(_BACKUP_PREFIX + SESSION_ID + '_critical', json);
        }
        AppStore.setItem(_BACKUP_PREFIX + SESSION_ID + '_timestamp', String(Date.now()));
    } catch (e) {
        console.warn('AppStore 备份写入失败（可能存储已满）:', e);
    }
}

/* v103：消息日记。500ms 防抖落盘期间页面被杀，就等于这条消息从没存在过。
   所以每发一条立刻把最近 40 条同步进一个很小的日记槽；启动时若发现
   「日记时间 > 最后一次完整保存时间」，把缺失的消息补回来。 */
const _JOURNAL_PREFIX = 'OVO_MSG_JOURNAL_';
const _SAVED_AT_PREFIX = 'OVO_CHAT_SAVED_AT_';

function _ovoJournalTail() {
    if (!SESSION_ID) return;
    /* 空数组不许冲掉已有日记（否则新页面在数据读回前的一次保存会把最后 40 条抹掉） */
    if (messages.length === 0 && !window.__ovoAllowEmptyWrite) return;
    try {
        const json = JSON.stringify({
            ts: Date.now(),
            sessionId: SESSION_ID,
            msgs: messages.slice(-40)
        });
        AppStore.setItem(_JOURNAL_PREFIX + SESSION_ID, json);
        /* 真正的同步副本：on reload / 秒退都能读到 */
        try { (window.__ovoRawLS || null) && window.__ovoRawLS.setItem(_JOURNAL_PREFIX + SESSION_ID, json); } catch (e) { }
        /* localStorage 是同步写，AppStore/IDB 是异步刷盘：秒退也能保住最后 40 条 */
        try { localStorage.setItem(_JOURNAL_PREFIX + SESSION_ID, json); } catch (e) { }
    } catch (e) { console.warn('[ovo] journal 写入失败', e); }
}

async function _ovoMergeJournal() {
    if (!SESSION_ID) return;
    /* AppStore 的 IndexedDB 复水是异步的：等它 ready，否则日记还在 localStorage 里没被搬进内存 */
    try { if (window.AppStore && AppStore.ready) await AppStore.ready; } catch (e) { }
    let raw = null;
    try { raw = (window.__ovoRawLS || window.localStorage).getItem(_JOURNAL_PREFIX + SESSION_ID); } catch (e) { }
    if (!raw) return;
    const savedAt = Number(AppStore.getItem(_SAVED_AT_PREFIX + SESSION_ID) || 0);
    let j = null;
    try { j = JSON.parse(raw); } catch (e) { return; }
    if (!j || j.sessionId !== SESSION_ID || !Array.isArray(j.msgs)) return;
    /* 不再按“日记新旧”判断：日记会在每次写盘前同步刷新，只按 id 补缺失 */
    if (!j.msgs.length) return;
    const ids = {};
    messages.forEach(function (m) { ids[String(m.id)] = 1; });
    let added = 0;
    j.msgs.forEach(function (m) {
        if (!m || !m.id || ids[String(m.id)]) return;
        if (m.timestamp && typeof m.timestamp === 'string') m.timestamp = new Date(m.timestamp);
        messages.push(m);
        added += 1;
    });
    if (added) {
        messages.sort(function (a, b) { return new Date(a.timestamp) - new Date(b.timestamp); });
        console.log('[ovo] journal 补回 ' + added + ' 条消息');
    }
}

function _tryRecoverFromBackup() {
    if (!SESSION_ID) return null;
    try {
        const raw = AppStore.getItem(_BACKUP_PREFIX + SESSION_ID + '_critical');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        // 仅在 sessionId 匹配时返回备份，防止跨会话污染
        if (parsed && parsed.sessionId && String(parsed.sessionId) !== String(SESSION_ID)) {
            console.warn('[_tryRecoverFromBackup] 备份 sessionId 不匹配当前会话，忽略');
            return null;
        }
        return parsed;
    } catch (e) {
        return null;
    }
}

const saveData = async () => {
    if (!SESSION_ID) {
        console.warn('[saveData] SESSION_ID 尚未初始化，跳过保存以防数据写入临时 key');
        return;
    }

    /* v103：数据还没读回来就写盘 = 用空状态覆盖真实数据，必须挡住 */
    if (!window.__ovoDataReady) {
        console.warn('[saveData] 数据尚未加载完成，已跳过本次写入');
        return;
    }
    /* v103：写盘前先把当前状态同步进日记。日记是 localStorage 同步写，
       比 IndexedDB 先落地，进程被秒杀也不会丢；也保证删除的消息不会留在日记里被复活。 */
    try { _ovoJournalTail(); } catch (e) { }

    const promises = [
        { key: 'chatSettings',           val: () => localforage.setItem(getStorageKey('chatSettings'), settings) },        { key: 'customReplies',          val: () => localforage.setItem(getStorageKey('customReplies'), customReplies) },
        { key: 'customReplyGroups',      val: () => localforage.setItem(getStorageKey('customReplyGroups'), window.customReplyGroups || []) },
        { key: 'customPokeGroups',        val: () => localforage.setItem(getStorageKey('customPokeGroups'), window.customPokeGroups || []) },
        { key: 'customStatusGroups',      val: () => localforage.setItem(getStorageKey('customStatusGroups'), window.customStatusGroups || []) },
        { key: 'kaomojiGroups',           val: () => localforage.setItem(getStorageKey('kaomojiGroups'), window.kaomojiGroups || []) },
        { key: 'customStickerGroups',     val: () => localforage.setItem(getStorageKey('customStickerGroups'), window.customStickerGroups || []) },
        { key: 'customVoices',            val: () => localforage.setItem(getStorageKey('customVoices'), customVoices || []) },
        { key: 'customVoiceGroups',       val: () => localforage.setItem(getStorageKey('customVoiceGroups'), window.customVoiceGroups || []) },
        { key: 'customEmojis',           val: () => localforage.setItem(getStorageKey('customEmojis'), customEmojis) },
        { key: 'kaomojiLibrary',         val: () => localforage.setItem(getStorageKey('kaomojiLibrary'), kaomojiLibrary) },
        { key: 'moyuRecords',            val: () => localforage.setItem(getStorageKey('moyuRecords'), moyuRecords) },
        { key: 'moyuLocations',          val: () => localforage.setItem(getStorageKey('moyuLocations'), moyuLocations) },
        { key: 'moyuActivities',         val: () => localforage.setItem(getStorageKey('moyuActivities'), moyuActivities) },
        { key: 'currentMoyuRecord',      val: () => localforage.setItem(getStorageKey('currentMoyuRecord'), window.currentMoyuRecord) },
        { key: 'moyuUnread',             val: () => localforage.setItem(getStorageKey('moyuUnread'), moyuUnread) },
        { key: 'moyuWorkSession',        val: () => localforage.setItem(getStorageKey('moyuWorkSession'), window.moyuWorkSession) },
        { key: 'customPokes',            val: () => localforage.setItem(getStorageKey('customPokes'), customPokes) },
        { key: 'myPokes',               val: () => localforage.setItem(getStorageKey('myPokes'), myPokes || []) },
        { key: 'customStatuses',         val: () => localforage.setItem(getStorageKey('customStatuses'), customStatuses) },
        { key: 'customMottos',           val: () => localforage.setItem(getStorageKey('customMottos'), customMottos) },
        { key: 'customIntros',           val: () => localforage.setItem(getStorageKey('customIntros'), customIntros) },
        { key: 'stickerLibrary',         val: () => localforage.setItem(getStorageKey('stickerLibrary'), stickerLibrary) },
        { key: 'myStickerLibrary',       val: () => localforage.setItem(getStorageKey('myStickerLibrary'), myStickerLibrary) },
        { key: 'customThemes',           val: () => localforage.setItem(`${APP_PREFIX}customThemes`, customThemes) },
        { key: 'themeSchemes',           val: () => localforage.setItem(`${APP_PREFIX}themeSchemes`, themeSchemes) },
        { key: 'chatMessages',           val: () => (messages.length === 0 && !window.__ovoAllowEmptyWrite)
            ? Promise.resolve()   /* v103：空数组绝不覆盖已有记录，除非用户主动清空 */
            : localforage.setItem(getStorageKey('chatMessages'), messages) },
        { key: 'transferData',            val: () => localforage.setItem(getStorageKey('transferData'), transferData) },
    ];

    // 头像保存：优先从独立存储键读取，如果没有则从 settings 读取
    // 注意：头像由 handleAvatarUpload/updateHomeAvatar 直接保存到 localforage，这里只保存 settings 对象
    // 不主动删除头像，避免竞态条件导致头像丢失

    const results = await Promise.allSettled(promises.map(p => {
        try { return p.val(); }
        catch(e) { return Promise.reject(e); }
    }));

    const failed = [];
    results.forEach((r, i) => {
        if (r.status === 'rejected') {
            failed.push(promises[i].key);
            console.error(`[saveData] 保存失败: ${promises[i].key}`, r.reason);
        }
    });

    if (failed.length > 0) {
        console.warn(`[saveData] ${failed.length} 项写入失败，已触发 AppStore 降级备份`, failed);
    }

    if (!failed.length && SESSION_ID) {
        try {
            AppStore.setItem(_SAVED_AT_PREFIX + SESSION_ID, String(Date.now()));
            /* 日记不在这里清：IndexedDB 写入是异步的，页面被秒杀时可能根本没落盘，
               清了日记就等于把唯一的同步副本扔掉。日记由下一次 addMessage/saveData 覆盖。 */
        } catch (e) { /* 忽略 */ }
    }

    _backupCriticalData();
};
window.saveData = saveData;
window.__ovoMsgs = function () { return messages; };

        function initializeRandomUI() {


            document.querySelector('.header-motto').textContent = getRandomItem(CONSTANTS.HEADER_MOTTOS);
if (customMottos && customMottos.length > 0) {
    document.querySelector('.header-motto').textContent = getRandomItem(customMottos);
} else {
    document.querySelector('.header-motto').textContent = '';
}
            const placeholder = "메시지를 보내주세요";
            DOMElements.messageInput.placeholder = placeholder.length > 20 ? placeholder.substring(0, 20) + "...": placeholder;


            const starsContainer = document.getElementById('stars-container');
            starsContainer.innerHTML = '';
            const starCount = 80;
            for (let i = 0; i < starCount; i++) {
                const star = document.createElement('div');
                star.className = 'star';
                const x = Math.random() * 100;
                const y = Math.random() * 100;
                const size = Math.random() * 2.5 + 0.5;
                const duration = Math.random() * 4 + 2;
                const delay = Math.random() * 6;
                star.style.left = `${x}%`;
                star.style.top = `${y}%`;
                star.style.width = `${size}px`;
                star.style.height = `${size}px`;
                star.style.setProperty('--duration', `${duration}s`);
                star.style.animationDelay = `${delay}s`;
                starsContainer.appendChild(star);
            }
            const particlesContainer = document.getElementById('welcome-particles');
            if (particlesContainer) {
                particlesContainer.innerHTML = '';
                const types = ['petal', 'petal', 'petal', 'sparkle', 'sparkle'];
                for (let i = 0; i < 22; i++) {
                    const p = document.createElement('div');
                    const type = types[i % types.length];
                    p.className = `wp ${type}`;
                    const sz = type === 'petal' ? (Math.random() * 6 + 5) : (Math.random() * 4 + 2);
                    p.style.setProperty('--pSz', sz + 'px');
                    p.style.left = (Math.random() * 100) + '%';
                    p.style.setProperty('--pDur', (Math.random() * 10 + 9) + 's');
                    p.style.setProperty('--pDel', (Math.random() * 8) + 's');
                    p.style.setProperty('--pX1', (Math.random() * 50 - 25) + 'px');
                    p.style.setProperty('--pX2', (Math.random() * 80 - 40) + 'px');
                    p.style.setProperty('--pX3', (Math.random() * 50 - 25) + 'px');
                    particlesContainer.appendChild(p);
                }
            }

            const meteorsContainer = document.getElementById('welcome-meteors');
            if (meteorsContainer) {
                meteorsContainer.innerHTML = '';
                let meteorCount = 0;
                const MAX_METEORS = 12;
                const createMeteor = () => {
                    if (meteorCount >= MAX_METEORS) return;
                    meteorCount++;
                    const m = document.createElement('div');
                    m.className = 'meteor';
                    m.style.left = (Math.random() * 100) + '%';
                    m.style.top = (Math.random() * 35) + '%';
                    const dur = (Math.random() * 0.8 + 0.7);
                    m.style.setProperty('--mDur', dur + 's');
                    m.style.setProperty('--mDel', '0s');
                    m.style.setProperty('--mRot', (25 + Math.random() * 20) + 'deg');
                    meteorsContainer.appendChild(m);
                    setTimeout(() => { m.remove(); meteorCount = Math.max(0, meteorCount - 1); }, (dur + 0.1) * 1000);
                };
                for (let i = 0; i < 8; i++) setTimeout(createMeteor, i * 350);
                const meteorTimer = setInterval(createMeteor, 600);
                setTimeout(() => clearInterval(meteorTimer), 5000);
            }

            const loaderBarEl = document.getElementById('loader-tech-bar');
            if (loaderBarEl) {
                setTimeout(() => loaderBarEl.classList.add('pulsing'), 300);
            }


            const welcomeIcon = getRandomItem(CONSTANTS.WELCOME_ICONS);
document.querySelector('.logo-icon-main').innerHTML = `<i class="${welcomeIcon}"></i>`;

if (customIntros && customIntros.length > 0) {
    const rawIntro = getRandomItem(customIntros);
    const parts = rawIntro.split('|');
    const line1 = parts[0];
    const line2 = parts[1] || ""; 

    const titleEl = document.getElementById('welcome-title-glitch');
    const subEl = document.getElementById('welcome-subtitle-scramble');

    titleEl.classList.remove('playing');
    titleEl.textContent = line1;
    void titleEl.offsetWidth;
    titleEl.classList.add('playing');

    const scrambleText = (element, finalText, duration = 1500) => {
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()';
                const length = finalText.length;
                let start = Date.now();

                const interval = setInterval(() => {
                    const now = Date.now();
                    const progress = (now - start) / duration;

                    if (progress >= 1) {
                        element.textContent = finalText;
                        clearInterval(interval);
                        return;
                    }

                    let result = '';

                    const revealIndex = Math.floor(progress * length);

                    for (let i = 0; i < length; i++) {
                        if (i <= revealIndex) {
                            result += finalText[i];
                        } else {

                            result += chars[Math.floor(Math.random() * chars.length)];
                        }
                    }
                    element.textContent = result;
                },
                    40);
            };


          setTimeout(() => {
        scrambleText(subEl, line2, 2000);
    }, 600);
} else {
    document.getElementById('welcome-title-glitch').textContent = "Love";
    document.getElementById('welcome-subtitle-scramble').textContent = "请在设置中添加开场动画";
}


            const loaderBar = document.getElementById('loader-tech-bar');
            const statusText = document.getElementById('loader-status-text');
            loaderBar.style.width = '0%';
            const loadingPhases = [
                { width: '15%', text: 'INITIALIZING · 初始化中' },
                { width: '40%', text: 'LOADING MEMORIES · 读取记忆' },
                { width: '70%', text: 'BUILDING WORLD · 构建世界' },
                { width: '90%', text: 'ALMOST THERE · 即将完成' },
                { width: '100%', text: 'CONNECTED · 连接成功' }
            ];
            const delays = [100, 700, 1600, 2400, 2900];
            delays.forEach((delay, i) => {
                setTimeout(() => {
                    loaderBar.style.width = loadingPhases[i].width;
                    if (statusText) statusText.textContent = loadingPhases[i].text;
                }, delay);
            });
        }

function manageAutoSendTimer() {
    if (autoSendTimer) {
        clearInterval(autoSendTimer);
        clearTimeout(autoSendTimer);
        autoSendTimer = null;
    }
    /* v97：区间 + 不发送概率
       · 每次排程都重新随机一个 [最少, 最多] 分钟的时间点
       · 到点后按「不发送概率」掷骰；跳过就再重新排程，发出去之后也重新排程 */
    if (!settings.autoSendEnabled) return;
    scheduleNextAutoSend();
}

function scheduleNextAutoSend() {
    if (autoSendTimer) { clearTimeout(autoSendTimer); autoSendTimer = null; }
    if (!settings || !settings.autoSendEnabled) return;

    var legacy = Number(settings.autoSendInterval || 5);
    var minM = Number(settings.autoSendMinInterval);
    var maxM = Number(settings.autoSendMaxInterval);
    if (!isFinite(minM) || minM < 1) minM = legacy > 0 ? legacy : 5;
    if (!isFinite(maxM) || maxM < 1) maxM = minM;
    if (maxM < minM) maxM = minM;

    var waitMs = (minM + Math.random() * (maxM - minM)) * 60 * 1000;
    var skip = Number(settings.autoSendSkipChance || 0);
    if (!isFinite(skip)) skip = 0;

    autoSendTimer = setTimeout(function () {
        autoSendTimer = null;
        var rolled = Math.random() * 100;
        if (!(skip > 0 && rolled < skip)) {
            if (!document.body.classList.contains('batch-favorite-mode') && typeof simulateReply === 'function') {
                try { simulateReply(); } catch (e) { }
            }
        }
        scheduleNextAutoSend();
    }, waitMs);
}
window.scheduleNextAutoSend = scheduleNextAutoSend;

let moyuSessionTimer = null; // 工作会话定时器
let moyuMessageTimer = null; // 会话期间消息定时器
let envelopeAutoSendTimer = null; // 时空来信定时器

function manageEnvelopeAutoSendTimer() {
    // 清除现有定时器
    if (envelopeAutoSendTimer) {
        clearTimeout(envelopeAutoSendTimer);
        envelopeAutoSendTimer = null;
    }

    if (!settings.envelopeAutoSendEnabled) return;

    // 计算下次写信时间
    const unitToMs = { minutes: 60 * 1000, hours: 60 * 60 * 1000, days: 24 * 60 * 60 * 1000 };
    const minVal = settings.envelopeAutoSendMinVal || 1;
    const maxVal = settings.envelopeAutoSendMaxVal || 3;
    const minUnit = unitToMs[settings.envelopeAutoSendMinUnit] || unitToMs.hours;
    const maxUnit = unitToMs[settings.envelopeAutoSendMaxUnit] || unitToMs.hours;
    const minMs = minVal * minUnit;
    const maxMs = maxVal * maxUnit;
    const randomMs = Math.random() * (maxMs - minMs) + minMs;

    envelopeAutoSendTimer = setTimeout(() => {
        if (settings.envelopeAutoSendEnabled && typeof generateRandomEnvelopeLetter === 'function') {
            generateRandomEnvelopeLetter();
        }
        manageEnvelopeAutoSendTimer(); // 继续安排下一次
    }, randomMs);
}
window.manageEnvelopeAutoSendTimer = manageEnvelopeAutoSendTimer;

function manageMoyuAutoGenerateTimer() {
    // 清除现有定时器
    if (moyuSessionTimer) {
        clearTimeout(moyuSessionTimer);
        moyuSessionTimer = null;
    }
    if (moyuMessageTimer) {
        clearTimeout(moyuMessageTimer);
        moyuMessageTimer = null;
    }

    if (!settings.moyuAutoGenerateEnabled) return;

    const now = Date.now();

    // 如果有进行中的会话，恢复定时器
    if (window.moyuWorkSession && now < window.moyuWorkSession.endTime) {
        // 会话仍在进行中，安排下一条消息
        scheduleNextMoyuMessage();
        return;
    }

    // 如果有已结束的会话，先保存
    if (window.currentMoyuRecord && window.moyuWorkSession && now >= window.moyuWorkSession.endTime) {
        finishMoyuWorkSession();
    }

    // 没有进行中的会话，随机延迟 0~12 小时后开始新会话
    const nextSessionDelay = Math.floor(Math.random() * 13) * 60 * 60 * 1000; // 0~12小时
    moyuSessionTimer = setTimeout(() => {
        if (settings.moyuAutoGenerateEnabled) {
            generateRandomMoyuRecord();
        }
    }, nextSessionDelay);
}

// 安排下一次消息（会话期间，10-30分钟）
function scheduleNextMoyuMessage() {
    if (moyuMessageTimer) {
        clearTimeout(moyuMessageTimer);
        moyuMessageTimer = null;
    }

    if (!settings.moyuAutoGenerateEnabled || !window.moyuWorkSession) return;

    const now = Date.now();
    // 检查会话是否已结束
    if (now >= window.moyuWorkSession.endTime) {
        finishMoyuWorkSession();
        // 会话结束后，随机延迟2-24小时开始新会话
        const nextSessionDelay = Math.floor(Math.random() * 13) * 60 * 60 * 1000; // 0~12小时
        moyuSessionTimer = setTimeout(() => {
            generateRandomMoyuRecord();
        }, nextSessionDelay);
        return;
    }

    // 随机间隔10-30分钟
    const messageInterval = (Math.floor(Math.random() * 21) + 10) * 60 * 1000;
    // 确保不会超出会话结束时间
    const timeUntilEnd = window.moyuWorkSession.endTime - now;
    const actualInterval = Math.min(messageInterval, timeUntilEnd);

    moyuMessageTimer = setTimeout(() => {
        generateRandomMoyuRecord();
    }, actualInterval);
}

function generateRandomMoyuRecord() {
    const locations = moyuLocations || [];
    const activities = moyuActivities || [];

    // 如果没有数据，不生成
    if (locations.length === 0 || activities.length === 0) return;

    const now = Date.now();
    const today = new Date().toISOString().split('T')[0];

    // 检查是否有活跃的工作会话
    if (window.moyuWorkSession && now < window.moyuWorkSession.endTime) {
        // 在会话期间，合并新活动到当前记录
        const randomActivity = activities[Math.floor(Math.random() * activities.length)];
        window.moyuWorkSession.activities.push({
            content: randomActivity,
            time: now
        });

        // 更新当前记录显示
        window.currentMoyuRecord = {
            id: window.moyuWorkSession.id,
            location: window.moyuWorkSession.location,
            date: today,
            hours: window.moyuWorkSession.totalHours,
            note: window.moyuWorkSession.activities.map(a => `• ${a.content}`).join('\n'),
            isSession: true,
            createdAt: new Date(window.moyuWorkSession.startTime).toISOString()
        };

        // 保存状态
        localforage.setItem(getStorageKey('currentMoyuRecord'), window.currentMoyuRecord).catch(() => {});
        localforage.setItem(getStorageKey('moyuWorkSession'), window.moyuWorkSession).catch(() => {});

        // 刷新界面
        if (typeof window.renderMoyuCurrent === 'function') {
            window.renderMoyuCurrent();
        }

        // 显示新消息通知
        showMoyuNewMessageNotification(randomActivity);

        // 安排下一次消息
        scheduleNextMoyuMessage();
        return;
    }

    // 如果之前有完成的会话，先保存到记录列表
    if (window.currentMoyuRecord && window.moyuWorkSession && now >= window.moyuWorkSession.endTime) {
        if (!moyuRecords) moyuRecords = [];
        moyuRecords.push({
            ...currentMoyuRecord,
            activities: window.moyuWorkSession.activities
        });
        localforage.setItem(getStorageKey('moyuRecords'), moyuRecords).catch(() => {});

        // 显示工作结束提示
        showMoyuWorkEndNotification();
    }

    // 开始新的工作会话
    const randomLocation = locations[Math.floor(Math.random() * locations.length)];
    const randomActivity = activities[Math.floor(Math.random() * activities.length)];
    const workHours = Math.floor(Math.random() * 13); // 0~12小时

    window.moyuWorkSession = {
        id: Date.now(),
        startTime: now,
        endTime: now + (workHours * 60 * 60 * 1000), // 转换为毫秒
        location: randomLocation,
        totalHours: workHours,
        activities: [{
            content: randomActivity,
            time: now
        }]
    };

    window.currentMoyuRecord = {
        id: window.moyuWorkSession.id,
        location: randomLocation,
        date: today,
        hours: workHours,
        note: `• ${randomActivity}`,
        isSession: true,
        createdAt: new Date().toISOString()
    };

    // 保存状态
    localforage.setItem(getStorageKey('currentMoyuRecord'), window.currentMoyuRecord).catch(() => {});
    localforage.setItem(getStorageKey('moyuWorkSession'), window.moyuWorkSession).catch(() => {});

    // 刷新摸鱼小记界面
    if (typeof window.renderMoyuCurrent === 'function') {
        window.renderMoyuCurrent();
    }
    if (typeof window.renderMoyuRecords === 'function') {
        window.renderMoyuRecords();
    }

    // 安排下一次消息（10-30分钟后）
    scheduleNextMoyuMessage();

    // 设置工作结束检测
    scheduleWorkEndCheck();

    // 显示弹窗提示
    showMoyuNotification();
}

// 工作结束检测定时器
let moyuWorkEndTimer = null;

function scheduleWorkEndCheck() {
    if (moyuWorkEndTimer) {
        clearTimeout(moyuWorkEndTimer);
        moyuWorkEndTimer = null;
    }

    if (!window.moyuWorkSession) return;

    const now = Date.now();
    const timeUntilEnd = window.moyuWorkSession.endTime - now;

    if (timeUntilEnd > 0) {
        moyuWorkEndTimer = setTimeout(() => {
            finishMoyuWorkSession();
        }, timeUntilEnd);
    } else {
        finishMoyuWorkSession();
    }
}

// 结束当前工作会话
function finishMoyuWorkSession() {
    if (!window.currentMoyuRecord || !window.moyuWorkSession) return;

    // 保存到记录列表（包含 activities 数组）
    if (!moyuRecords) moyuRecords = [];
    moyuRecords.push({
        ...currentMoyuRecord,
        activities: window.moyuWorkSession.activities
    });

    // 清空当前状态
    window.currentMoyuRecord = null;
    window.moyuWorkSession = null;

    // 保存数据
    localforage.setItem(getStorageKey('moyuRecords'), moyuRecords).catch(() => {});
    localforage.setItem(getStorageKey('currentMoyuRecord'), null).catch(() => {});
    localforage.setItem(getStorageKey('moyuWorkSession'), null).catch(() => {});

    // 刷新界面
    if (typeof window.renderMoyuCurrent === 'function') {
        window.renderMoyuCurrent();
    }
    if (typeof window.renderMoyuRecords === 'function') {
        window.renderMoyuRecords();
    }

    // 显示工作结束提示
    showMoyuWorkEndNotification();

    // 如果功能仍开启，安排下一次工作会话（2-24小时后）
    if (settings.moyuAutoGenerateEnabled) {
        const nextSessionDelay = Math.floor(Math.random() * 13) * 60 * 60 * 1000; // 0~12小时
        moyuSessionTimer = setTimeout(() => {
            generateRandomMoyuRecord();
        }, nextSessionDelay);
    }
}

// 显示新消息通知（会话期间）
function showMoyuNewMessageNotification(activityContent) {
    // 移除已存在的新消息通知
    const existing = document.getElementById('moyu-new-message-notification');
    if (existing) existing.remove();

    const showDetail = settings.moyuShowDetail !== false;
    const detailHtml = showDetail ? `
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 10px; padding: 8px; background: var(--primary-bg); border-radius: 8px; line-height: 1.4;">
            ${activityContent}
        </div>
        <div style="font-size: 11px; color: var(--accent-color); margin-bottom: 14px;">
            <i class="fas fa-info-circle" style="margin-right: 4px;"></i>已并入当前工作记录
        </div>
    ` : `
        <div style="font-size: 11px; color: var(--accent-color); margin-bottom: 14px; margin-top: 8px;">
            <i class="fas fa-info-circle" style="margin-right: 4px;"></i>已并入当前工作记录
        </div>
    `;

    const notification = document.createElement('div');
    notification.id = 'moyu-new-message-notification';
    notification.innerHTML = `
        <div style="position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 10000; background: var(--secondary-bg); border: 1px solid var(--border-color); border-radius: 16px; padding: 16px 20px; box-shadow: 0 8px 32px rgba(0,0,0,0.2); max-width: 360px; font-family: var(--font-family);">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                <div style="width: 36px; height: 36px; border-radius: 50%; background: rgba(var(--accent-color-rgb), 0.15); display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-fish" style="color: var(--accent-color); font-size: 16px;"></i>
                </div>
                <div style="flex: 1;">
                    <div style="font-size: 14px; font-weight: 600; color: var(--text-primary);">滴！${settings.partnerName || '梦角'} 发来一条摸鱼信息</div>
                </div>
                <button onclick="window.closeMoyuNewMessageNotification()" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; font-size: 16px;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            ${detailHtml}
            <div style="display: flex; gap: 10px;">
                <button onclick="window.openMoyuFromNewMessageNotification()" style="flex: 1; padding: 10px 16px; border: none; border-radius: 10px; background: var(--accent-color); color: white; font-size: 13px; font-weight: 600; cursor: pointer; font-family: var(--font-family);">
                    <i class="fas fa-check" style="margin-right: 6px;"></i>查看
                </button>
                <button onclick="window.closeMoyuNewMessageNotification()" style="flex: 1; padding: 10px 16px; border: 1px solid var(--border-color); border-radius: 10px; background: transparent; color: var(--text-secondary); font-size: 13px; cursor: pointer; font-family: var(--font-family);">
                    关闭
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(notification);

    // 5秒后自动关闭
    setTimeout(() => {
        const el = document.getElementById('moyu-new-message-notification');
        if (el) el.remove();
    }, 5000);
}

window.closeMoyuNewMessageNotification = function () {
    const notification = document.getElementById('moyu-new-message-notification');
    if (notification) notification.remove();
    window.setMoyuUnread();
};

window.openMoyuFromNewMessageNotification = function () {
    const notification = document.getElementById('moyu-new-message-notification');
    if (notification) notification.remove();
    window.clearMoyuUnread();
    if (typeof window.openMoyuModal === 'function') {
        window.openMoyuModal();
    }
};

// 显示工作结束通知
function showMoyuWorkEndNotification() {
    const notification = document.createElement('div');
    notification.id = 'moyu-work-end-notification';
    notification.innerHTML = `
        <div style="position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 10000; background: var(--secondary-bg); border: 1px solid var(--border-color); border-radius: 16px; padding: 16px 20px; box-shadow: 0 8px 32px rgba(0,0,0,0.2); max-width: 360px; font-family: var(--font-family);">
            <div style="display: flex; align-items: center; gap: 10px;">
                <div style="width: 36px; height: 36px; border-radius: 50%; background: rgba(var(--accent-color-rgb), 0.15); display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-check-circle" style="color: var(--accent-color); font-size: 16px;"></i>
                </div>
                <div style="flex: 1;">
                    <div style="font-size: 14px; font-weight: 600; color: var(--text-primary);">${settings.partnerName || '梦角'} 的工作结束啦</div>
                </div>
                <button onclick="document.getElementById('moyu-work-end-notification').remove()" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; font-size: 16px;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(notification);

    // 3秒后自动关闭
    setTimeout(() => {
        const el = document.getElementById('moyu-work-end-notification');
        if (el) el.remove();
    }, 3000);
}

function showMoyuNotification() {
    // 移除已存在的通知
    const existing = document.getElementById('moyu-notification');
    if (existing) existing.remove();

    const showDetail = settings.moyuShowDetail !== false;
    const session = window.moyuWorkSession;
    const detailHtml = (showDetail && session) ? `
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 10px; padding: 8px; background: var(--primary-bg); border-radius: 8px; line-height: 1.4;">
            <div style="font-size: 11px; color: var(--accent-color); margin-bottom: 4px;">
                <i class="fas fa-map-marker-alt" style="margin-right: 4px;"></i>${window.escapeHtml ? window.escapeHtml(session.location) : session.location}
            </div>
            <div style="font-size: 11px; color: var(--text-secondary);">
                <i class="fas fa-clock" style="margin-right: 4px;"></i>预计工作 ${session.totalHours} 小时
            </div>
        </div>
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 14px;">是否现在查看？</div>
    ` : `
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 14px; margin-top: 8px;">是否现在查看？</div>
    `;

    const notification = document.createElement('div');
    notification.id = 'moyu-notification';
    notification.innerHTML = `
        <div style="position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 10000; background: var(--secondary-bg); border: 1px solid var(--border-color); border-radius: 16px; padding: 16px 20px; box-shadow: 0 8px 32px rgba(0,0,0,0.2); max-width: 360px; font-family: var(--font-family);">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                <div style="width: 36px; height: 36px; border-radius: 50%; background: rgba(var(--accent-color-rgb), 0.15); display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-fish" style="color: var(--accent-color); font-size: 16px;"></i>
                </div>
                <div style="flex: 1;">
                    <div style="font-size: 14px; font-weight: 600; color: var(--text-primary);">${settings.partnerName || '梦角'} 开始工作了，是否前去陪伴？</div>
                </div>
                <button onclick="window.closeMoyuNotificationWithUnread()" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; font-size: 16px;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            ${detailHtml}
            <div style="display: flex; gap: 10px;">
                <button onclick="window.openMoyuFromNotification()" style="flex: 1; padding: 10px 16px; border: none; border-radius: 10px; background: var(--accent-color); color: white; font-size: 13px; font-weight: 600; cursor: pointer; font-family: var(--font-family);">
                    <i class="fas fa-check" style="margin-right: 6px;"></i>现在去
                </button>
                <button onclick="window.closeMoyuNotificationWithUnread()" style="flex: 1; padding: 10px 16px; border: 1px solid var(--border-color); border-radius: 10px; background: transparent; color: var(--text-secondary); font-size: 13px; cursor: pointer; font-family: var(--font-family);">
                    等会来
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(notification);

    // 5秒后自动关闭并标记未读
    setTimeout(() => {
        if (document.getElementById('moyu-notification')) {
            notification.remove();
            window.setMoyuUnread();
        }
    }, 5000);
}

// 设置摸鱼未读标记
window.setMoyuUnread = function () {
    moyuUnread = true;
    const btn = document.getElementById('moyu-btn');
    if (btn) {
        // 先移除已存在的小红点
        const existingDot = document.getElementById('moyu-unread-dot');
        if (existingDot) existingDot.remove();

        // 创建小红点
        const dot = document.createElement('span');
        dot.id = 'moyu-unread-dot';
        dot.style.cssText = 'position: absolute; top: -4px; right: -4px; width: 10px; height: 10px; background: #ff4757; border-radius: 50%; border: 2px solid #fff; z-index: 100; pointer-events: none; box-shadow: 0 0 4px rgba(255,71,87,0.5);';
        
        // 确保父容器有定位
        const parent = btn.parentElement;
        if (parent) {
            parent.style.position = 'relative';
            parent.appendChild(dot);
            // 根据按钮位置调整小红点位置
            const btnRect = btn.getBoundingClientRect();
            const parentRect = parent.getBoundingClientRect();
            dot.style.top = (btn.offsetTop - 4) + 'px';
            dot.style.right = 'auto';
            dot.style.left = (btn.offsetLeft + btn.offsetWidth - 6) + 'px';
        }
    }

    // 同时显示 Home 页面摸鱼图标的小红点
    const homeMoyuBadge = document.getElementById('moyu-badge');
    if (homeMoyuBadge) homeMoyuBadge.style.display = 'block';

    // 保存未读状态
    try {
        localforage.setItem(getStorageKey('moyuUnread'), true).catch(() => {});
    } catch (e) {}
};

// 清除摸鱼未读标记
window.clearMoyuUnread = function () {
    moyuUnread = false;
    const dot = document.getElementById('moyu-unread-dot');
    if (dot) dot.remove();

    // 同时清除 Home 页面摸鱼图标的小红点
    const homeMoyuBadge = document.getElementById('moyu-badge');
    if (homeMoyuBadge) homeMoyuBadge.style.display = 'none';

    // 保存未读状态
    try {
        localforage.setItem(getStorageKey('moyuUnread'), false).catch(() => {});
    } catch (e) {}
};

// 关闭通知并标记未读
window.closeMoyuNotificationWithUnread = function () {
    const notification = document.getElementById('moyu-notification');
    if (notification) notification.remove();
    window.setMoyuUnread();
};

window.openMoyuFromNotification = function () {
    // 关闭通知
    const notification = document.getElementById('moyu-notification');
    if (notification) notification.remove();

    // 清除未读标记
    window.clearMoyuUnread();

    // 打开摸鱼小记弹窗
    if (typeof window.openMoyuModal === 'function') {
        window.openMoyuModal();
    }
};

        const updateUI = () => {
            const isCustomTheme = settings.colorTheme.startsWith('custom-');
            if (isCustomTheme) {
                const themeId = settings.colorTheme;
                const theme = customThemes.find(t => t.id === themeId);
                if (theme) {
                    applyTheme(theme.colors);
                } else {
                    DOMElements.html.setAttribute('data-color-theme', 'gold');
                }
            } else {
                DOMElements.html.setAttribute('data-color-theme', settings.colorTheme);
                applyTheme(null, true);
            }
            
            if (settings.customThemeColors && Object.keys(settings.customThemeColors).length > 0) {
                for (const [variable, value] of Object.entries(settings.customThemeColors)) {
                    document.documentElement.style.setProperty(variable, value);
                }
            }

            DOMElements.html.setAttribute('data-theme', settings.isDarkMode ? 'dark': 'light');
            DOMElements.themeToggle.innerHTML = settings.isDarkMode ? '<i class="fas fa-sun"></i>': '<i class="fas fa-moon"></i>';
            DOMElements.partner.name.textContent = settings.partnerName;
            DOMElements.me.name.textContent = settings.myName;
            DOMElements.partner.status.textContent = settings.partnerStatus || '在线';
            DOMElements.me.statusText.textContent = settings.myStatus;
            if (typeof window.updateDynamicNames === 'function') window.updateDynamicNames();
            document.documentElement.style.setProperty('--font-size', `${settings.fontSize}px`);
            
            const fontToUse = settings.messageFontFamily || "'Noto Serif SC', serif";
            
            document.documentElement.style.setProperty('--message-font-family', fontToUse);
            document.documentElement.style.setProperty('--font-family', fontToUse);
            /* v97：上传/选择字体要作用到聊天 App 全部文字（chat-v2 的 --c2-ui 也跟随） */
            document.documentElement.style.setProperty('--c2-ui', fontToUse);
            document.documentElement.style.setProperty('--message-font-weight', settings.messageFontWeight);
            document.documentElement.style.setProperty('--message-line-height', settings.messageLineHeight);

            document.documentElement.style.setProperty('--in-chat-avatar-size', `${settings.inChatAvatarSize}px`);
            const _alignMap = { 'top': 'flex-start', 'center': 'center', 'bottom': 'flex-end', 'custom': 'flex-start' };
            document.documentElement.style.setProperty('--avatar-align', _alignMap[settings.inChatAvatarPosition || 'center'] || 'center');
            if (settings.inChatAvatarPosition === 'custom' && settings.inChatAvatarCustomOffset !== undefined) {
                document.documentElement.style.setProperty('--avatar-custom-offset', settings.inChatAvatarCustomOffset + 'px');
            }
            document.body.classList.toggle('always-show-avatar', !!settings.alwaysShowAvatar);
            if (typeof _applyCollapseState === 'function') _applyCollapseState(!!settings.bottomCollapseMode);
            document.body.classList.toggle('show-partner-name', !!(settings.showPartnerNameInChat || showPartnerNameInChat));

            document.querySelectorAll('.theme-color-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.theme === settings.colorTheme);
            });


            document.querySelectorAll('[data-bubble-style]').forEach(item => {
                item.classList.toggle('active', item.dataset.bubbleStyle === settings.bubbleStyle);
            });

            const _pillSyncMap = {
                '#reply-toggle': 'replyEnabled',
                '#sound-toggle': 'soundEnabled',
                '#read-receipts-toggle': 'readReceiptsEnabled',
                '#read-no-reply-toggle': 'allowReadNoReply',
                '#emoji-mix-toggle': 'emojiMixEnabled',
                '#kaomoji-mix-toggle': 'kaomojiMixEnabled',
                '#auto-send-toggle': 'autoSendEnabled',
                '#moyu-auto-generate-toggle': 'moyuAutoGenerateEnabled',
                '#moyu-show-detail-toggle': 'moyuShowDetail',
                '#envelope-auto-send-toggle': 'envelopeAutoSendEnabled',
                '#envelope-custom-rule-toggle': 'envelopeCustomRuleEnabled',
                '#bottom-collapse-cs-toggle': 'bottomCollapseMode',
                '#enter-key-send-toggle': 'enterKeySendEnabled',
                '#pinyin-card-toggle': 'pinyinCardEnabled'
            };
            for (const [sel, prop] of Object.entries(_pillSyncMap)) {
                const el = document.querySelector(sel);
                if (el) {
                    const val = (prop === 'emojiMixEnabled' || prop === 'kaomojiMixEnabled') ? (settings[prop] !== false) : !!settings[prop];
                    el.classList.toggle('active', val);
                }
            }
            const _immToggle = document.getElementById('immersive-toggle');
            if (_immToggle) _immToggle.classList.toggle('active', document.body.classList.contains('immersive-mode'));

            /* v91：这里以前无条件 renderMessages()，等于「改任何一个开关都重建整段聊天」。
               消息一多就会整屏重排 + 图片重新解码，手机上直接黑屏/闪回开屏页。
               现在只做两件事：① 头像显隐就地同步；② 真正影响消息结构的设置变了才重建一次。 */
            var sig = (typeof ovoUiSignature === 'function') ? ovoUiSignature() : '';
            var sigChanged = (__ovoUiSig !== null && sig !== __ovoUiSig);
            __ovoUiSig = sig;
            if (typeof syncMessageAvatars === 'function') {
                try { syncMessageAvatars(); } catch (e) { }
            }
            if (sigChanged) {
                /* v95：以前距上次重绘不足 300ms 时这次重绘会被直接丢掉（连开关两次头像就永远不刷新）。
                   现在改成延后到冷却结束再排一次 */
                var _wait = Math.max(0, 300 - (Date.now() - __ovoLastRenderAt));
                scheduleMessageRender(160 + _wait);
            }
        };

        // 暴露 updateUI 到全局，供 home.js 等模块调用
        window.updateUI = updateUI;

        const updateAvatar = (element, src) => {
            if (src) element.innerHTML = `<img src="${src}" alt="avatar">`; else element.innerHTML = `<i class="fas fa-user"></i>`;
        };

        const removeBackground = () => {
            document.documentElement.style.removeProperty('--chat-bg-image');
            document.documentElement.removeAttribute('data-chat-bg');
            document.body.classList.remove('with-background');

            // 清除 chatContainer 上可能残留的内联背景
            const chatContainer = document.getElementById('chat-container');
            if (chatContainer) {
                chatContainer.style.removeProperty('background');
            }

            localforage.removeItem(getStorageKey('chatBackground'));
            safeRemoveItem(getStorageKey('chatBackground'));
            showNotification('背景图片已移除', 'success');

            // 同步到 Home 界面（重置为默认）
            if (typeof window.syncChatBgToHome === 'function') {
                window.syncChatBgToHome('');
            }
        };
        window.removeBackground = removeBackground;

        window.scrollToQuotedMessage = function(el) {
            const id = el.getAttribute('data-reply-id');
            if (!id) return;
            const tryScroll = () => {
                const target = document.querySelector(`[data-msg-id="${id}"]`);
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    target.classList.add('msg-highlight');
                    setTimeout(() => target.classList.remove('msg-highlight'), 1500);
                    return true;
                }
                return false;
            };
            if (!tryScroll()) {
                const msgIndex = messages.findIndex(m => String(m.id) === String(id));
                if (msgIndex === -1) {
                    if (typeof showNotification === 'function') showNotification('消息可能已被删除', 'info');
                    return;
                }
                const needed = messages.length - msgIndex;
                if (needed > displayedMessageCount) {
                    displayedMessageCount = needed;
                    renderMessages(false);
                    setTimeout(tryScroll, 150);
                } else {
                    if (typeof showNotification === 'function') showNotification('消息可能已被删除', 'info');
                }
            }
        };

/* ============================================================
   v95：头像规则唯一真相源
   avatarRules[side] = { pos: 'top'|'center'|'bottom'|'custom', first: bool, last: bool }
   - first / last 都关 → 全部消息都显示头像（用户明确要求：不选首/末条 = 全显示）
   - first 开 → 同一段连续消息只给第一条显示头像
   - last 开 → 同一段连续消息只给最后一条显示头像
   - 两个都开 → 只显示这段的第一条和最后一条
   - 旧数据里只有 mode('first'|'last'|'each') 的，自动迁移成 first/last 布尔值
   ============================================================ */
function ovoAvatarRules() {
    var s = (typeof settings !== 'undefined' && settings) ? settings : {};
    if (!s.avatarRules || typeof s.avatarRules !== 'object') s.avatarRules = {};
    var r = s.avatarRules;
    ['partner', 'me'].forEach(function (side) {
        var o = r[side];
        if (!o || typeof o !== 'object') {
            o = r[side] = { pos: (s.inChatAvatarPosition && s.inChatAvatarPosition !== 'custom') ? s.inChatAvatarPosition : 'center', mode: 'each' };
        }
        if (o.first === undefined && o.last === undefined) {
            var m = o.mode || 'each';
            o.first = (m === 'first');
            o.last = (m === 'last');
        }
        o.first = !!o.first;
        o.last = !!o.last;
        if (!o.pos) o.pos = 'center';
        o.mode = 'each';
    });
    return r;
}
window.ovoAvatarRules = ovoAvatarRules;

function ovoAvatarWithin60(a, b) {
    if (!a || !b) return false;
    if (a.sender !== b.sender || a.type === 'system' || b.type === 'system') return false;
    return Math.abs(new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()) < 60000;
}

function ovoAvatarShouldHide(msg, prevMsg, nextMsg) {
    var s = (typeof settings !== 'undefined' && settings) ? settings : {};
    if (s.inChatAvatarEnabled === false) return true;
    if (s.alwaysShowAvatar) return false;
    var side = msg.sender === 'user' ? 'me' : 'partner';
    var r = (typeof ovoAvatarRules === 'function') ? ovoAvatarRules()[side] : null;
    if (!r) return false;
    var notFirst = ovoAvatarWithin60(prevMsg, msg);
    var notLast = ovoAvatarWithin60(msg, nextMsg);
    var hide = false;
    if (r.first && r.last) hide = notFirst && notLast;   /* 两个都开：只显示这段的首条与末条，中间隐藏 */
    else if (r.first) hide = notFirst;                    /* 仅首条 */
    else if (r.last) hide = notLast;                      /* 仅末条 */
    return hide;
}
window.ovoAvatarShouldHide = ovoAvatarShouldHide;

/* v134：时间戳统一变量（中心分隔条也要吃到同一套字体/背景设置） */
function ovoTimestampHexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return '255,255,255';
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
}
function ovoTimestampCssVars() {
    var s = (typeof settings !== 'undefined' && settings) ? settings : {};
    var bgOpacity = Number(s.timestampBgOpacity);
    if (!isFinite(bgOpacity)) bgOpacity = 50;
    bgOpacity = Math.max(0, Math.min(100, bgOpacity));
    return {
        '--ts-color': s.timestampColor || '#9F98AA',
        '--ts-size': (Number(s.timestampSize) || 11.5) + 'px',
        '--ts-weight': String(Number(s.timestampWeight) || 400),
        '--ts-bg-rgb': ovoTimestampHexRgb(s.timestampBgColor || '#FFFFFF'),
        '--ts-bg-alpha': String(bgOpacity / 100)
    };
}
function ovoApplyTimestampVars(el) {
    if (!el || !el.style) return;
    var vars = ovoTimestampCssVars();
    Object.keys(vars).forEach(function (k) { el.style.setProperty(k, vars[k]); });
}
window.ovoApplyTimestampVars = ovoApplyTimestampVars;

/* 哪些消息算「第一条 / 最后一条」：跳过系统提示、通话事件、图片/卡片等不显示时间的消息 */
function ovoTimestampEligible(msg) {
    if (!msg || msg.type === 'system' || msg.type === 'call-event') return false;
    if (settings && settings.timeFormat === 'off') return false;
    if (msg.type === 'red-packet' || msg.type === 'sticker' || msg.type === 'moments' ||
        msg.type === 'moment' || msg.type === 'share' || msg.image || msg.sticker || msg.stickerUrl) {
        return false;
    }
    return true;
}
window.ovoTimestampEligible = ovoTimestampEligible;

/* 追加消息时（addMessage 走增量渲染）把旧的“仅第一条/仅最后一条”时间戳收回，
   否则新消息到达后旧消息的 has-ts 还留着，会出现两条同时显示。 */
function ovoRetainTimestampTarget() {
    if (!settings) return;
    var filter = settings.timestampFilter || 'all';
    var pos = settings.timestampPosition || 'bubbleBelow';
    if (pos === 'center' || filter === 'all') return;

    /* 只处理当前已渲染出来的气泡：首条可能是几个月前的消息，
       不在当前渲染窗口里，硬按全局首条会让整段聊天一个时间都不显示。 */
    var wrappers = document.querySelectorAll('#chat-container .message-wrapper');
    if (!wrappers.length) return;
    var targetWrapper = filter === 'first' ? wrappers[0] : wrappers[wrappers.length - 1];
    Array.prototype.forEach.call(wrappers, function (w) {
        if (w === targetWrapper) {
            w.classList.add('has-ts');
            return;
        }
        w.classList.remove('has-ts');
        Array.prototype.forEach.call(w.querySelectorAll('.message-meta .timestamp'), function (t) { t.remove(); });
    });
}
window.ovoRetainTimestampTarget = ovoRetainTimestampTarget;

function createMessageFragment(msg, prevMsg, nextMsg, lastSenderRef, tsFlags) {
    const fragment = new DocumentFragment();
    const messageDate = new Date(msg.timestamp).toDateString();
    const prevDate = prevMsg ? new Date(prevMsg.timestamp).toDateString() : null;

    if (messageDate !== prevDate) {
        const dateDivider = document.createElement('div');
        dateDivider.className = 'date-divider';
        const _d = new Date(msg.timestamp);
        const displayDate = (_d.getMonth() + 1) + '/' + _d.getDate();
        dateDivider.innerHTML = `<span>${displayDate}</span>`;
        fragment.appendChild(dateDivider);
        lastSenderRef.current = null;
    }

    if (msg.type === 'system') {
        const systemMsgDiv = document.createElement('div');
        systemMsgDiv.className = 'system-message';
        systemMsgDiv.innerHTML = msg.text;
        fragment.appendChild(systemMsgDiv);
        lastSenderRef.current = 'system';
        return fragment;
    }

    if (msg.type === 'call-event') {
        const callEvDiv = document.createElement('div');
        callEvDiv.className = 'call-event-message';
        callEvDiv.dataset.id = msg.id;
        const icon = msg.callIcon || 'fa-video';
        const isRejected = icon === 'fa-phone-slash';
        const colorClass = isRejected ? 'call-event-pill--rejected' : 'call-event-pill--ended';
        const detail = msg.callDetail ? `<span class="call-event-detail">${msg.callDetail}</span>` : '';
        const callLabel = msg.callTpl ? window.__ovoFillNames(msg.callTpl) : msg.text.replace(/ · .*/, '');
        callEvDiv.innerHTML = `<div class="call-event-pill ${colorClass}"><i class="fas ${icon} call-event-icon"></i><span class="call-event-label">${callLabel}</span>${detail}<button class="call-event-delete" title="删除" onclick="(function(btn){const id=btn.closest('[data-id]').dataset.id;const idx=messages.findIndex(m=>String(m.id)===String(id));if(idx>-1){messages.splice(idx,1);renderMessages();throttledSaveData();}})(this)"><i class="fas fa-times"></i></button></div>`;
        fragment.appendChild(callEvDiv);
        lastSenderRef.current = 'system';
        return fragment;
    }

    /* v143：对方撤回后不再画气泡，只在聊天中间留一行可点的小字。
       原始内容仍保存在 msg.text / image / voice 里，点开 notice 即可查看。 */
    if (msg.recalled) {
        var recallName = String(
            (msg.sender && msg.sender !== 'user' && msg.sender !== 'system')
                ? ((settings && settings.partnerName) || msg.sender)
                : ((settings && settings.partnerName) || '对方')
        ).trim() || '对方';
        var recallEl = document.createElement('div');
        recallEl.className = 'system-message recall-message';
        recallEl.dataset.recallId = msg.id;
        recallEl.setAttribute('role', 'button');
        recallEl.tabIndex = 0;
        recallEl.title = '点击查看撤回内容';
        recallEl.textContent = recallName + '撤回了一条消息';
        var openRecall = function () {
            if (typeof window.openRecallDetail === 'function') window.openRecallDetail(msg.id);
        };
        recallEl.addEventListener('click', openRecall);
        recallEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openRecall();
            }
        });
        fragment.appendChild(recallEl);
        lastSenderRef.current = 'system';
        return fragment;
    }

    let tsMode = settings.timestampPosition || 'bubbleBelow';
    let tsFilter = settings.timestampFilter || 'all';
    /* 兼容旧版本：first / last 以前是独立“位置”，现在改成叠加在任意位置上的显示范围 */
    if (tsMode === 'first' || tsMode === 'last') {
        tsFilter = tsMode;
        tsMode = 'bubbleBelow';
    }
    if (['all', 'first', 'last'].indexOf(tsFilter) < 0) tsFilter = 'all';
    const _fmtMsgTime = function (rawTs) {
        const ts = new Date(rawTs);
        const fmt = settings.timeFormat || 'HH:mm';
        if (fmt === 'HH:mm:ss') return ts.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
        if (fmt === 'h:mm AM/PM') return ts.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        if (fmt === 'h:mm:ss AM/PM') return ts.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
        return ts.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    };
    let showTimestamp = true;
    /* v110：红包、图片、表情包、朋友圈分享这类卡片不显示时间 */
    const _noTimestampCard = msg.type === 'red-packet'
        || msg.type === 'sticker'
        || msg.type === 'moments'
        || msg.type === 'moment'
        || msg.type === 'share'
        || !!msg.image
        || !!msg.sticker
        || !!msg.stickerUrl;
    if (_noTimestampCard) {
        showTimestamp = false;
    } else if (settings.timeFormat === 'off') {
        showTimestamp = false;
    } else if (tsMode === 'center') {
        showTimestamp = false;
        const prevTs = prevMsg ? new Date(prevMsg.timestamp).getTime() : 0;
        const curTs = new Date(msg.timestamp).getTime();
        if (!prevMsg || curTs - prevTs >= 5 * 60 * 1000) {
            const sep = document.createElement('div');
            sep.className = 'time-separator';
            sep.textContent = _fmtMsgTime(msg.timestamp);
            ovoApplyTimestampVars(sep);
            fragment.appendChild(sep);
        }
    } else if (tsFilter === 'first') {
        showTimestamp = tsFlags ? !!tsFlags.first : !prevMsg;
    } else if (tsFilter === 'last') {
        showTimestamp = tsFlags ? !!tsFlags.last : !nextMsg;
    }

    let isLastInSenderGroup = true;
    if (nextMsg) {
        const currentTs = new Date(msg.timestamp).getTime();
        const nextTs = new Date(nextMsg.timestamp).getTime();
        if (nextMsg.sender === msg.sender && nextMsg.type !== 'system' && (nextTs - currentTs < 60000)) {
            isLastInSenderGroup = false;
        }
    }

    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${msg.sender === 'user' ? 'sent' : 'received'} ts-${tsMode} ts-scope-${tsFilter}${showTimestamp ? ' has-ts' : ''}`;
    wrapper.dataset.id = msg.id;
    wrapper.dataset.msgId = msg.id;
    ovoApplyTimestampVars(wrapper);

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    /* v95：头像内容始终建好（图片 / 形状 / 头像框），显隐只由 display 与 .hidden 控制。
       这样「显示头像」「仅首条/末条」「每条都显示」随时切换都能立刻看到正确的头像，
       不会再出现「打开了显示头像却是一块空白」的情况 */
    const groupMember = (msg.sender !== 'user' && typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(msg.id) : null;
    const isUserAvatar = msg.sender === 'user';
    (function buildAvatarContent() {
        ['circle', 'square', 'pentagon', 'heart'].forEach(s => avatarDiv.classList.remove('shape-' + s));
        if (groupMember) {
            const groupAvatarShape = settings.partnerAvatarShape || 'circle';
            if (groupAvatarShape !== 'none') avatarDiv.classList.add('shape-' + groupAvatarShape);
            if (groupMember.avatar) {
                avatarDiv.innerHTML = `<img src="${groupMember.avatar}" style="width:100%;height:100%;object-fit:cover;">`;
            } else {
                const initials = (groupMember.name || '?').charAt(0).toUpperCase();
                avatarDiv.innerHTML = `<div style="width:100%;height:100%;background:var(--accent-color);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;">${initials}</div>`;
            }
            return;
        }
        const avatarElement = isUserAvatar ? DOMElements.me.avatar : DOMElements.partner.avatar;
        const frameSettings = isUserAvatar ? settings.myAvatarFrame : settings.partnerAvatarFrame;
        const avatarShape = isUserAvatar ? (settings.myAvatarShape || 'circle') : (settings.partnerAvatarShape || 'circle');
        avatarDiv.innerHTML = avatarElement ? avatarElement.innerHTML : '';
        try { applyAvatarFrame(avatarDiv, frameSettings); } catch (e) { }
        if (avatarShape && avatarShape !== 'none') avatarDiv.classList.add('shape-' + avatarShape);
    })();
    if (settings.inChatAvatarEnabled === false) {
        avatarDiv.style.display = 'none';
    } else {
        avatarDiv.style.display = '';
        const hideByRule = (typeof ovoAvatarShouldHide === 'function') ? ovoAvatarShouldHide(msg, prevMsg, nextMsg) : false;
        avatarDiv.classList.toggle('hidden', !!hideByRule);
    }

    // 对方消息头像添加长按艾特功能
    if (msg.sender !== 'user' && settings.inChatAvatarEnabled) {
        (function(avt, grpMem) {
            var lpTimer = null;
            avt.addEventListener('pointerdown', function(e) {
                lpTimer = setTimeout(function() {
                    // 群聊模式下使用群成员角色名，否则使用全局 partner 昵称
                    var name = grpMem ? (grpMem.name || '对方').trim() : (settings.partnerName || '对方').trim();
                    var input = DOMElements.messageInput;
                    if (input) {
                        var start = input.selectionStart;
                        var end = input.selectionEnd;
                        var before = input.value.substring(0, start);
                        var after = input.value.substring(end);
                        input.value = before + '@' + name + ' ' + after;
                        input.focus();
                        var newPos = start + name.length + 2;
                        input.setSelectionRange(newPos, newPos);
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }, 500);
            });
            avt.addEventListener('pointerup', function() { clearTimeout(lpTimer); });
            avt.addEventListener('pointerleave', function() { clearTimeout(lpTimer); });
            avt.addEventListener('pointercancel', function() { clearTimeout(lpTimer); });
        })(avatarDiv, groupMember);
    }

    wrapper.appendChild(avatarDiv);

    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'message-content-wrapper';

    if (groupMember && groupChatSettings.showName) {
        const nameLabel = document.createElement('div');
        nameLabel.className = 'group-sender-name';
        nameLabel.textContent = groupMember.name;
        const isSameSenderGroupForName = lastSenderRef.current === 'group_' + groupMember.name;
        if (!isSameSenderGroupForName) contentWrapper.appendChild(nameLabel);
    } else if (!groupMember && msg.sender !== 'user' && msg.sender !== null && (settings.showPartnerNameInChat || showPartnerNameInChat)) {
        const isSameSenderForName = lastSenderRef.current === msg.sender;
        if (!isSameSenderForName) {
            const nameLabel = document.createElement('div');
            nameLabel.className = 'group-sender-name';
            nameLabel.textContent = settings.partnerName || msg.sender || '对方';
            contentWrapper.appendChild(nameLabel);
        }
    }

    /* v95：引用不再放到气泡顶部。正文在上，下方虚线分隔 + 引用文字（图三→图五要求） */
    let messageHTML = '';
    let quoteHTML = '';
    if (msg.replyTo) {
        const escQ = (window.escapeHtml || (s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')));
        const repliedText = msg.replyTo.text || (msg.replyTo.image ? '图片' : '消息');
        const repliedSender = String(
            msg.replyTo.senderName
            || (msg.replyTo.sender === 'user'
                ? (settings.myName || '我')
                : (settings.partnerName || '对方'))
        ).trim() || '对方';
        const quoteLine = repliedSender + '：' + repliedText;
        quoteHTML = `<div class="reply-indicator" data-reply-id="${msg.replyTo.id || ''}" title="${escQ(quoteLine)}" onclick="scrollToQuotedMessage(this)"><span class="reply-indicator-text"><span class="reply-indicator-name">${escQ(repliedSender)}：</span>${escQ(repliedText)}</span></div>`;
    }

    const imageList = (Array.isArray(msg.images) && msg.images.length)
        ? msg.images.filter(Boolean)
        : (msg.image ? [msg.image] : []);
    const hasImages = imageList.length > 0;
    const isImageOnly = !msg.text && hasImages;
    const isRedPacket = msg.type === 'red-packet';
    const isVoice = msg.type === 'voice';
    const isSurvey = msg.type === 'survey';
    const isAvatarReq = msg.type === 'avatar-request';
    let content = msg.text ? `<div>${msg.text.replace(/\n/g, '<br>')}</div>` : '';
    if (isSurvey) {
        content = (typeof window.surveyCardHTML === 'function')
            ? window.surveyCardHTML(msg)
            : `<div class="sv-card"><div class="sv-q">${(msg.survey && msg.survey.question) || ''}</div></div>`;
    }
    if (isAvatarReq) {
        content = (typeof window.avatarSwapCardHTML === 'function')
            ? window.avatarSwapCardHTML(msg)
            : '<div class="avreq-card"><div class="avreq-kicker">AVATAR REQUEST</div></div>';
    }
    if (isVoice) {
        // 微信风格语音消息
        const voiceText = msg.voiceText || '';
        const voiceUrl = msg.voiceUrl || '';
        const duration = msg.voiceDuration || 0;
        const durStr = duration > 0 ? (duration >= 60 ? Math.floor(duration/60) + ':' + String(duration%60).padStart(2,'0') : duration + '"') : '0"';
        let wavesHtml = '<div class="voice-waves">';
        for (let i = 0; i < 10; i++) wavesHtml += '<div class="voice-wave-bar"></div>';
        wavesHtml += '</div>';
        content = `<div class="voice-message-bubble" data-voice-url="${voiceUrl}" data-voice-text="${(window.escapeHtml || (s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')))(voiceText)}">`
            + `<div class="voice-icon"><i class="fas fa-play"></i></div>`
            + wavesHtml
            + `<div class="voice-duration">${durStr}</div>`
            + (voiceText ? `<div class="voice-trans-btn" title="转文字">转</div>` : '')
            + `</div>`;
    } else if (isRedPacket) {
        content = window.renderRedPacketMessage ? window.renderRedPacketMessage(msg) : '<div style="padding:10px;color:#c4453c;">红包消息</div>';
    } else if (hasImages) {
        if (imageList.length > 1) {
            const escSrc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const stackStep = imageList.length > 1 ? Math.min(12, 44 / (imageList.length - 1)) : 0;
            const stackSize = 100 + stackStep * (imageList.length - 1);
            content += `<div class="message-image-stack" data-count="${imageList.length}" style="--w:${stackSize}px;${isImageOnly ? '' : 'margin-top:6px;'}">`
                + imageList.map((src, i) => `<img src="${escSrc(src)}" data-index="${i}" alt="图片 ${i + 1}" style="--x:${i * stackStep}px;--y:${i * stackStep}px;z-index:${20 - i};" draggable="false">`).join('')
                + `</div>`;
        } else {
            const src = imageList[0];
            content += `<img src="${src}" class="message-image${isImageOnly ? ' message-image-only' : ''}" alt="图片" style="max-width:${isImageOnly ? '100px' : '100px'}; border-radius: 12px;${!isImageOnly ? ' margin-top: 6px;' : ''} cursor: pointer;" onclick="viewImage('${src}')">`;
        }
    }
    messageHTML += content;
    if (quoteHTML) {
        messageHTML += `<div class="reply-sep" aria-hidden="true"></div>` + quoteHTML;
    }

    const messageDiv = document.createElement('div');
    /* v130：保留旧版 sent/received 别名，让升级前写的自定义气泡 CSS 仍能命中 */
    const msgSide = msg.sender === 'user' ? 'sent' : 'received';
    const msgBaseClass = `message message-${msgSide} ${msgSide}`;
    /* v99：气泡只管纯文字。问卷卡片、红包、图片、表情包都自成一体，不被气泡包住 */
    const isBareMsg = isRedPacket || isSurvey || isAvatarReq || hasImages;
    if (isBareMsg) {
        messageDiv.className = msgBaseClass + ' message-image-bubble-none' + (isAvatarReq ? ' avreq-bare' : '');
        if (isAvatarReq) wrapper.classList.add('avreq-row');
    } else if (isVoice) {
        messageDiv.className = msgBaseClass + ' ' + settings.bubbleStyle;
        messageDiv.style.padding = '0';
    } else {
        messageDiv.className = msgBaseClass + ' ' + settings.bubbleStyle;
    }
    messageDiv.innerHTML = messageHTML;

    // 多图叠放：点开后进入可左右滑动的大图查看
    const imageStack = messageDiv.querySelector('.message-image-stack');
    if (imageStack) {
        imageStack.addEventListener('click', function () {
            viewImageGallery(imageList, 0);
        });
    }

    // 红包卡片点击事件
    if (isRedPacket) {
        const rpCard = messageDiv.querySelector('.red-packet-card');
        if (rpCard) {
            const rpId = rpCard.dataset.rpId || (msg.redPacket && msg.redPacket.id) || msg.id;
            rpCard.addEventListener('click', function(e) {
                e.stopPropagation();
                if (typeof window.showRedPacketReceiveModal === 'function') {
                    window.showRedPacketReceiveModal(rpId);
                }
            });
        }
    }

    // 语音消息：点击播放/暂停 + "转"按钮展开文字
    if (isVoice) {
        const voiceBubble = messageDiv.querySelector('.voice-message-bubble');
        if (voiceBubble) {
            const voiceUrl = voiceBubble.dataset.voiceUrl;
            const voiceText = voiceBubble.dataset.voiceText;
            let voiceAudio = null;
            let voicePlaying = false;
            const voiceIcon = voiceBubble.querySelector('.voice-icon i');

            // 点击气泡播放/暂停
            voiceBubble.addEventListener('click', function(e) {
                if (e.target.closest('.voice-trans-btn')) return;
                e.stopPropagation();
                if (!voiceUrl) return;
                // 停止其他正在播放的语音
                if (window._currentPlayingVoice && window._currentPlayingVoice !== voiceBubble) {
                    const prev = window._currentPlayingVoice;
                    prev._voiceAudio && prev._voiceAudio.pause();
                    prev._voicePlaying = false;
                    prev.classList.remove('voice-playing');
                    const prevIcon = prev.querySelector('.voice-icon i');
                    if (prevIcon) prevIcon.className = 'fas fa-play';
                }
                if (!voiceAudio) {
                    voiceAudio = new Audio(voiceUrl);
                    voiceBubble._voiceAudio = voiceAudio;
                    voiceBubble._voicePlaying = false;
                    voiceAudio.addEventListener('loadedmetadata', () => {
                        const dur = Math.round(voiceAudio.duration);
                        const durEl = voiceBubble.querySelector('.voice-duration');
                        if (durEl) durEl.textContent = dur >= 60 ? Math.floor(dur/60) + ':' + String(dur%60).padStart(2,'0') : dur + '"';
                    });
                    voiceAudio.addEventListener('ended', () => {
                        voicePlaying = false;
                        voiceBubble._voicePlaying = false;
                        voiceBubble.classList.remove('voice-playing');
                        if (voiceIcon) voiceIcon.className = 'fas fa-play';
                        if (window._currentPlayingVoice === voiceBubble) window._currentPlayingVoice = null;
                    });
                }
                if (voicePlaying) {
                    voiceAudio.pause();
                    voicePlaying = false;
                    voiceBubble._voicePlaying = false;
                    voiceBubble.classList.remove('voice-playing');
                    if (voiceIcon) voiceIcon.className = 'fas fa-play';
                    if (window._currentPlayingVoice === voiceBubble) window._currentPlayingVoice = null;
                } else {
                    voiceAudio.play().catch(err => console.error('语音播放失败:', err));
                    voicePlaying = true;
                    voiceBubble._voicePlaying = true;
                    voiceBubble.classList.add('voice-playing');
                    if (voiceIcon) voiceIcon.className = 'fas fa-pause';
                    window._currentPlayingVoice = voiceBubble;
                }
            });

            // "转"按钮展开文字（显示在气泡下方，contentWrapper 中 messageDiv 之后）
            const transBtn = voiceBubble.querySelector('.voice-trans-btn');
            if (transBtn) {
                transBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    const existing = contentWrapper.querySelector('.voice-transcript');
                    if (existing) {
                        existing.remove();
                        transBtn.textContent = '转';
                    } else {
                        const transcriptDiv = document.createElement('div');
                        transcriptDiv.className = 'voice-transcript';
                        transcriptDiv.textContent = voiceText || '';
                        // 插入到 messageDiv 之后
                        messageDiv.after(transcriptDiv);
                        transBtn.textContent = '收';
                    }
                });
            }
        }
    }

    let actionsHTML = '';
    if (settings.replyEnabled) actionsHTML += `<button class="meta-action-btn reply-btn" title="回复"><i class="fas fa-reply"></i></button>`;
    // 不显示头像时，对方消息添加 @ 按钮
    if (msg.sender !== 'user' && !settings.inChatAvatarEnabled) {
        actionsHTML += `<button class="meta-action-btn mention-btn" title="@对方"><i class="fas fa-at"></i></button>`;
    }
    const starIcon = msg.favorited ? 'fas fa-star' : 'far fa-star';
    actionsHTML += `<button class="meta-action-btn favorite-action-btn ${msg.favorited ? 'favorited' : ''}" title="${msg.favorited ? '取消收藏' : '收藏'}"><i class="${starIcon}"></i></button>`;
    // 用户发送的消息：2 分钟内可编辑、可撤回（超过 2 分钟两项都不可用）
    if (msg.sender === 'user' && msg.timestamp) {
        var elapsed = Date.now() - new Date(msg.timestamp).getTime();
        if (elapsed <= 2 * 60 * 1000) {
            if (msg.text && msg.type !== 'voice' && msg.type !== 'image' && msg.type !== 'sticker') {
                actionsHTML += `<button class="meta-action-btn edit-btn" title="编辑"><i class="fas fa-pen"></i></button>`;
            }
            actionsHTML += `<button class="meta-action-btn recall-btn" title="撤回"><i class="fas fa-undo"></i></button>`;
        }
    }
    actionsHTML += `<button class="meta-action-btn delete-btn" title="删除"><i class="fas fa-trash-alt"></i></button>`;
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'message-meta-actions';
    actionsDiv.innerHTML = actionsHTML;

    let metaHTML = '';
    if (showTimestamp) {
        const timeStr = _fmtMsgTime(msg.timestamp);
        metaHTML += `<div class="timestamp">${timeStr}</div>`;
    }

    if (msg.sender === 'user' && settings.readReceiptsEnabled && isLastInSenderGroup) {
        const rrStyle = settings.readReceiptStyle || 'icon';
        if (rrStyle === 'text') {
            if (msg.status === 'read') {
                metaHTML += `<div class="read-receipt read" style="font-size:9px;letter-spacing:0.3px;font-weight:500;">已读</div>`;
            } else {
                metaHTML += `<div class="read-receipt" style="font-size:9px;letter-spacing:0.3px;opacity:0.5;">未读</div>`;
            }
        } else {
            const statusIcon = msg.status === 'read' ? 'fa-check-double' : 'fa-check';
            metaHTML += `<div class="read-receipt ${msg.status === 'read' ? 'read' : ''}"><i class="fas ${statusIcon}"></i></div>`;
        }
    }

    if (metaHTML !== '') {
        const metaDiv = document.createElement('div');
        metaDiv.className = 'message-meta';
        if (!showTimestamp && !metaHTML.includes('timestamp')) {
            metaDiv.style.height = 'auto';
            metaDiv.style.marginTop = '2px';
        }
        /* v95：删掉给头像塞 inline marginBottom 的旧 hack —— 它让「居中/顶部/底部」永远对不齐 */
        metaDiv.innerHTML = metaHTML;
        // 功能栏绑定在消息头部（messageDiv 之前）
        contentWrapper.append(messageDiv, actionsDiv);
        /* v129：头像下方/上方的时间要相对整行定位，不能再挂到气泡内容区，
           否则 left/right:0 只贴着气泡，永远到不了头像那一列 */
        if (tsMode === 'avatarBelow' || tsMode === 'avatarAbove') {
            wrapper.appendChild(metaDiv);
        } else {
            contentWrapper.appendChild(metaDiv);
        }
    } else {
        // 功能栏绑定在消息头部（messageDiv 之前）
        contentWrapper.append(messageDiv, actionsDiv);
    }
    wrapper.appendChild(contentWrapper);
    fragment.appendChild(wrapper);

    lastSenderRef.current = groupMember ? ('group_' + groupMember.name) : msg.sender;
    return fragment;
}

function _updateReadReceiptsDOM() {
    const container = DOMElements.chatContainer;
    const rrStyle = settings.readReceiptStyle || 'icon';
    container.querySelectorAll('.message-wrapper.sent').forEach(wrapper => {
        const receiptEl = wrapper.querySelector('.read-receipt');
        if (!receiptEl) return;
        const msgId = wrapper.dataset.msgId || wrapper.dataset.id;
        const msg = messages.find(m => String(m.id) === String(msgId));
        if (!msg || msg.status !== 'read') return;
        if (rrStyle === 'text') {
            receiptEl.classList.add('read');
            receiptEl.textContent = '已读';
            receiptEl.style.opacity = '1';
        } else {
            receiptEl.classList.add('read');
            const icon = receiptEl.querySelector('i');
            if (icon) icon.className = 'fas fa-check-double';
        }
    });
}

function renderMessages(preserveScroll = false) {
    const container = DOMElements.chatContainer;

    /* v103：加载中先显示占位，别先给一个「暂无消息」空态（用户会以为记录丢了） */
    if (!window.__ovoDataReady && messages.length === 0) {
        if (DOMElements.emptyState) DOMElements.emptyState.style.display = 'none';
        container.innerHTML = '<div class="ovo-msg-loading">正在载入聊天记录…</div>';
        return;
    }

    const totalMessages = messages.length;
    const startIndex = Math.max(0, totalMessages - displayedMessageCount);
    const msgsToRender = messages.slice(startIndex);

    /* 第二次以后的重绘不再播放入场动画，否则整屏气泡一起淡入，看着就像整站刷新 */
    const hadContent = !!(container.querySelector('.message-wrapper'));

    const historyLoader = document.getElementById('history-loader');
    if (historyLoader) {
        historyLoader.style.display = startIndex > 0 ? 'flex' : 'none';
    }

    DOMElements.emptyState.style.display = totalMessages === 0 ? 'flex' : 'none';

    const oldScrollHeight = container.scrollHeight;
    const oldScrollTop = container.scrollTop;
    
    container.innerHTML = '';

    const fragment = new DocumentFragment();
    
    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    fragment.appendChild(spacer);

    let lastSenderRef = { current: null };
    let firstTsIndex = -1;
    let lastTsIndex = -1;
    msgsToRender.forEach((msg, i) => {
        if (!ovoTimestampEligible(msg)) return;
        if (firstTsIndex < 0) firstTsIndex = i;
        lastTsIndex = i;
    });
    msgsToRender.forEach((msg, i) => {
        const prevMsg = i > 0 ? msgsToRender[i - 1] : (startIndex > 0 ? messages[startIndex - 1] : null);
        const nextMsg = i < msgsToRender.length - 1 ? msgsToRender[i + 1] : null;
        const tsFlags = {
            first: i === firstTsIndex,
            last: i === lastTsIndex
        };
        const msgFragment = createMessageFragment(msg, prevMsg, nextMsg, lastSenderRef, tsFlags);
        fragment.appendChild(msgFragment);
    });

    container.appendChild(fragment);

    if (hadContent && container.setAttribute) container.setAttribute('data-rendered', '1');

    if (preserveScroll) {
        const newScrollHeight = container.scrollHeight;
        container.scrollTop = oldScrollTop + (newScrollHeight - oldScrollHeight);
    } else {
        requestAnimationFrame(() => {
            container.scrollTop = container.scrollHeight;
        });
    }
    try { __ovoLastRenderAt = Date.now(); } catch (e) { }
}

/* ============================================================
   v91 稳定性：把「整段重建」换成「就地同步」
   ============================================================ */
var __ovoUiSig = null;
var __ovoRenderTimer = null;
var __ovoLastRenderAt = 0;

/* 只有这些设置变化才需要重建消息 DOM；其余一律走 CSS 变量就地生效 */
function ovoUiSignature() {
    try {
        var s = settings || {};
        return [
            s.partnerName, s.myName, s.showPartnerNameInChat, s.timeFormat,
            s.inChatAvatarEnabled, s.myAvatarShape, s.partnerAvatarShape,
            s.myAvatarFrame, s.partnerAvatarFrame,
            s.groupChatSettings && s.groupChatSettings.showName
        ].join('|');
    } catch (e) { return ''; }
}

function scheduleMessageRender(delay) {
    if (__ovoRenderTimer) return;
    __ovoRenderTimer = setTimeout(function () {
        __ovoRenderTimer = null;
        if (document.hidden) return;
        try { renderMessages(true); } catch (e) { console.warn('[render] 延迟重建失败:', e); }
    }, delay || 160);
}

/* 头像显隐 / 位置就地同步：只改 class 和 margin，绝不重建消息 */
function syncMessageAvatars() {
    var container = DOMElements && DOMElements.chatContainer;
    if (!container || !container.querySelectorAll) return;
    var wraps = container.querySelectorAll('.message-wrapper');
    if (!wraps.length) return;

    var s = settings || {};
    var inChat = s.inChatAvatarEnabled !== false;
    var rules = (typeof ovoAvatarRules === 'function') ? ovoAvatarRules() : (s.avatarRules || {});
    var customOffset = (s.inChatAvatarPosition === 'custom' && s.inChatAvatarCustomOffset !== undefined)
        ? s.inChatAvatarCustomOffset
        : null;

    var idIndex = {};
    for (var i = 0; i < messages.length; i++) {
        idIndex[String(messages[i].id)] = i;
    }

    Array.prototype.forEach.call(wraps, function (w) {
        var av = w.querySelector('.message-avatar');
        if (!av) return;
        if (!inChat) { av.style.display = 'none'; return; }
        av.style.display = '';
        av.style.marginTop = (customOffset === null ? '' : customOffset + 'px');

        var idx = idIndex[String(w.dataset.id)];
        if (idx === undefined) { av.classList.remove('hidden'); return; }
        var msg = messages[idx];
        var hide = (typeof ovoAvatarShouldHide === 'function')
            ? ovoAvatarShouldHide(msg, messages[idx - 1], messages[idx + 1])
            : false;
        av.classList.toggle('hidden', !!hide);

        /* 形状也在这里兜底同步（长按 / 面板切换形状时不用整段重建） */
        var side = msg.sender === 'user' ? 'me' : 'partner';
        var shape = (side === 'me' ? (s.myAvatarShape || 'circle') : (s.partnerAvatarShape || 'circle'));
        if (shape && shape !== 'none') {
            ['circle', 'square', 'pentagon', 'heart'].forEach(function (sh) {
                if (sh !== shape) av.classList.remove('shape-' + sh);
            });
            av.classList.add('shape-' + shape);
        }
    });
}
window.syncMessageAvatars = syncMessageAvatars;
window.ovoScheduleRender = scheduleMessageRender;

const addMessage = (message) => {
    if (!(message.timestamp instanceof Date)) message.timestamp = new Date(message.timestamp);
    
    const container = DOMElements.chatContainer;
    const wasEmpty = messages.length === 0;

    const prevMsg = messages.length > 0 ? messages[messages.length - 1] : null;
    messages.push(message);

    /* v143：对方消息写入后按设置概率安排一次撤回，必须在发送后 2 分钟内触发。
       具体计时和撤回状态由 js/features/partner-recall.js 接管。 */
    try {
        if (typeof window.ovoSchedulePartnerRecall === 'function') {
            window.ovoSchedulePartnerRecall(message);
        }
    } catch (e) { }

    /* v103：先同步进日记（同步落 AppStore 内存 + IDB），再走 500ms 防抖的完整保存 */
    try { _ovoJournalTail(); } catch (e) {}
    
    if (wasEmpty) {
        DOMElements.emptyState.style.display = 'none';
    }

    // --- Update previous message if needed ---
    const existingWrappers = container.querySelectorAll('.message-wrapper');
    const lastWrapper = existingWrappers.length > 0 ? existingWrappers[existingWrappers.length - 1] : null;
    if (lastWrapper && prevMsg) {
        const currentTs = new Date(message.timestamp).getTime();
        const prevTs = new Date(prevMsg.timestamp).getTime();

        if (message.sender === prevMsg.sender && message.type === 'normal' && prevMsg.type === 'normal' && (currentTs - prevTs < 60000)) {
            const metaEl = lastWrapper.querySelector('.message-meta');
            if (metaEl) metaEl.style.display = 'none';
            const avatarEl = lastWrapper.querySelector('.message-avatar');
            if (avatarEl) avatarEl.style.marginBottom = '';
        }
    }
    
    // --- Append new message ---
    let lastSenderRef = { current: null };
    if (prevMsg) {
        const prevGroupMember = (prevMsg.sender !== 'user' && typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(prevMsg.id) : null;
        lastSenderRef.current = prevGroupMember ? ('group_' + prevGroupMember.name) : prevMsg.sender;
    }
    
    const newMsgFragment = createMessageFragment(message, prevMsg, null, lastSenderRef);
    
    const spacer = container.querySelector('div[style*="flex: 1"]');
    if (spacer && spacer === container.lastElementChild) {
        spacer.before(newMsgFragment);
    } else {
        container.appendChild(newMsgFragment);
    }

    /* v134：增量追加后重新收口时间戳范围，避免“仅最后一条”留下两条 */
    try { ovoRetainTimestampTarget(); } catch (e) { }

    requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
    });

    throttledSaveData();

    // 如果是对方发送的消息，且 Home 界面正在显示，触发通知横幅
    if (message.sender && message.sender !== 'user' && message.sender !== 'system' && message.type !== 'system' && message.type !== 'call-event') {
        const homeContainer = document.getElementById('home-container');
        if (homeContainer && homeContainer.style.display !== 'none') {
            if (typeof window.showHomeNotification === 'function') {
                // 获取对方头像：优先从 DOM 获取，其次从 settings/profileData 获取
                const partnerAvatarImg = document.querySelector('.partner-avatar img');
                let avatarSrc = partnerAvatarImg ? partnerAvatarImg.src : '';
                if (!avatarSrc && window.settings && window.settings.partnerAvatar) {
                    avatarSrc = window.settings.partnerAvatar;
                }
                if (!avatarSrc && window.profileData && window.profileData.partner) {
                    avatarSrc = window.profileData.partner.avatar || '';
                }
                window.showHomeNotification({
                    sender: message.sender,
                    text: message.image ? '[图片]' : (message.text || ''),
                    avatar: avatarSrc
                });
            }
        }
    }
};

        /* v98：通话记录里的「我 / 梦角」跟着昵称走。
           来源优先级：聊天页标题上的名字（用户改备注就改这里）→ settings 里的名字。 */
        window.__ovoNames = function () {
            var me = (typeof settings !== 'undefined' && settings.myName) ? String(settings.myName).trim() : '';
            var ta = (typeof settings !== 'undefined' && settings.partnerName) ? String(settings.partnerName).trim() : '';
            var pEl = document.getElementById('partner-name');
            if (pEl) {
                var t = (pEl.textContent || '').trim();
                if (t) ta = t;
            }
            return { me: me || '我', ta: ta || '梦角' };
        };
        window.__ovoFillNames = function (s) {
            if (!s) return '';
            var n = window.__ovoNames();
            return String(s)
                .replace(/\{me\}/g, n.me)
                .replace(/\{ta\}/g, n.ta);
        };

        window._addCallEvent = (icon, label, detail) => {
            var tpl = /\{me\}|\{ta\}/.test(String(label || '')) ? String(label) : null;
            addMessage({
                id: Date.now() + Math.random(),
                sender: 'system',
                text: tpl ? window.__ovoFillNames(tpl) + (detail ? ' · ' + detail : '') : (label + (detail ? ' · ' + detail : '')),
                timestamp: new Date(),
                status: 'received',
                type: 'call-event',
                callIcon: icon || 'fa-video',
                callDetail: detail || null,
                callTpl: tpl,
                favorited: false,
                note: null,
            });
        };

        /* 给问卷等新模块用的钩子 */
        window.__ovoAddMessage = addMessage;
        window.ovoGetMessages = function () { return messages; };
        window.__ovoRender = function (keep) { renderMessages(!!keep); };
        window.__ovoSave = function () { try { throttledSaveData(); } catch (e) {} };

        /* v98：2 分钟内编辑已发送的消息 */
        window.openMessageEditModal = function (msgId) {
            let msg = null;
            try {
                msg = (typeof messages !== 'undefined' ? messages : []).filter(function (m) { return String(m.id) === String(msgId); })[0] || null;
            } catch (e) { msg = null; }
            if (!msg || msg.sender !== 'user') return;

            let mask = document.getElementById('msg-edit-mask');
            if (!mask) {
                mask = document.createElement('div');
                mask.id = 'msg-edit-mask';
                mask.className = 'msg-edit-mask';
                mask.innerHTML = '<div class="msg-edit-card" role="dialog" aria-modal="true">' +
                    '<div class="msg-edit-head"><span class="msg-edit-title">编辑消息</span>' +
                    '<button type="button" class="msg-edit-close" aria-label="关闭">✕</button></div>' +
                    '<textarea class="msg-edit-area" maxlength="2000" placeholder="想改成什么"></textarea>' +
                    '<div class="msg-edit-tip">发送后 2 分钟内可修改</div>' +
                    '<div class="msg-edit-actions"><button type="button" class="msg-edit-cancel">取消</button>' +
                    '<button type="button" class="msg-edit-save">保存</button></div></div>';
                document.body.appendChild(mask);
                mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
                mask.querySelector('.msg-edit-close').onclick = close;
                mask.querySelector('.msg-edit-cancel').onclick = close;
            }
            const area = mask.querySelector('.msg-edit-area');
            const saveBtn = mask.querySelector('.msg-edit-save');
            area.value = msg.text || '';
            function close() { mask.classList.remove('show'); mask.style.display = 'none'; }
            function refresh() { saveBtn.disabled = !area.value.trim(); }
            area.oninput = refresh;
            refresh();
            saveBtn.onclick = function () {
                const v = area.value.trim();
                if (!v) return;
                const target = (typeof messages !== 'undefined' ? messages : []).filter(function (m) { return String(m.id) === String(msgId); })[0];
                if (!target) { close(); return; }
                target.text = v;
                target.edited = true;
                target.editedAt = Date.now();
                try { throttledSaveData(); } catch (e) { }
                try { renderMessages(true); } catch (e) { }
                close();
                try { showNotification('消息已修改', 'success', 1500); } catch (e) { }
            };
            mask.style.display = 'flex';
            requestAnimationFrame(function () { mask.classList.add('show'); });
            setTimeout(function () { try { area.focus(); area.setSelectionRange(area.value.length, area.value.length); } catch (e) { } }, 60);
        };

        function optimizeImage(file, maxWidth = 800, quality = 0.7) {
            return new Promise((resolve, reject) => {
                if (file.size < 300 * 1024) {
                    const reader = new FileReader();
                    reader.onload = e => resolve(e.target.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                    return;
                }
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    let {
                        width,
                        height
                    } = img;
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                    canvas.width = width;
                    canvas.height = height;
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                    URL.revokeObjectURL(img.src);
                };
                img.onerror = () => {
                    const reader = new FileReader();
                    reader.onload = e => resolve(e.target.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                    URL.revokeObjectURL(img.src);
                };
                img.src = URL.createObjectURL(file);
            });
        }

        /* v95：引用预览移进输入框内部，做成一条干净的浅灰条（图五样式）：
           上面引用文字 + 右侧黑色圆形 ×，下面是原本的输入行 */
        window.updateReplyPreview = function() {
            const container = DOMElements.replyPreviewContainer;
            if (!container) return;
            const inputArea = document.querySelector('.input-area');
            if (!currentReplyTo) {
                container.innerHTML = '';
                container.style.display = 'none';
                if (inputArea) inputArea.classList.remove('reply-on');
                return;
            }
            const previewText = currentReplyTo.text ? String(currentReplyTo.text).replace(/\s+/g, ' ') : (currentReplyTo.image ? '图片' : '消息');
            const previewName = String(
                currentReplyTo.senderName
                || (currentReplyTo.sender === 'user'
                    ? (settings.myName || '我')
                    : (settings.partnerName || '对方'))
            ).trim() || '对方';
            const previewLine = previewName + '：' + previewText;
            container.style.display = 'block';
            container.innerHTML = '';
            const bar = document.createElement('div');
            bar.className = 'rp-bar';
            const txt = document.createElement('span');
            txt.className = 'rp-text';
            txt.textContent = previewLine;
            txt.title = previewLine;
            const x = document.createElement('button');
            x.type = 'button';
            x.className = 'rp-x';
            x.setAttribute('aria-label', '取消引用');
            x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
            x.addEventListener('click', function(ev) {
                ev.preventDefault();
                ev.stopPropagation();
                currentReplyTo = null;
                window.updateReplyPreview();
            });
            bar.appendChild(txt);
            bar.appendChild(x);
            container.appendChild(bar);
            if (inputArea) inputArea.classList.add('reply-on');
        };
        function updateReplyPreview() { window.updateReplyPreview(); }

        // ── 对方拍一拍核心逻辑（提取为独立函数，供随机触发和测试指令共用）──
        window._triggerPartnerPoke = function() {
            let pokeAction = null;

            const groups = window.customPokeGroups || [];
            const allPokes = (typeof customPokes !== 'undefined' ? customPokes : []) || [];

            const enabledGroups = groups.filter(function(g) {
                return !g.disabled && Array.isArray(g.items) && g.items.length > 0;
            });

            const groupedItems = new Set();
            enabledGroups.forEach(function(g) { g.items.forEach(function(t) { groupedItems.add(t); }); });

            const ungroupedPokes = allPokes.filter(function(t) { return !groupedItems.has(t); });

            if (enabledGroups.length > 0) {
                const pickedGroup = enabledGroups[Math.floor(Math.random() * enabledGroups.length)];
                const groupPool = pickedGroup.items.filter(function(t) { return allPokes.includes(t); });
                if (groupPool.length > 0) {
                    pokeAction = groupPool[Math.floor(Math.random() * groupPool.length)];
                }
            }

            if (!pokeAction && ungroupedPokes.length > 0) {
                pokeAction = ungroupedPokes[Math.floor(Math.random() * ungroupedPokes.length)];
            }
            if (!pokeAction && allPokes.length > 0) {
                pokeAction = allPokes[Math.floor(Math.random() * allPokes.length)];
            }
            if (!pokeAction && CONSTANTS.POKE_ACTIONS && CONSTANTS.POKE_ACTIONS.length > 0) {
                pokeAction = getRandomItem(CONSTANTS.POKE_ACTIONS);
            }
            if (!pokeAction) {
                if (typeof showNotification === 'function') showNotification('拍一拍库为空，请先添加内容', 'warning', 2500);
                return;
            }

            if (typeof window._sanitizePokeTextForDisplay === 'function') {
                pokeAction = window._sanitizePokeTextForDisplay(pokeAction);
            }
            const pokeText = (typeof window._formatPartnerPokeText === 'function')
                ? window._formatPartnerPokeText(`${settings.partnerName} ${pokeAction}`)
                : `${settings.partnerName} ${pokeAction}`;

            addMessage({ id: Date.now(), text: pokeText, timestamp: new Date(), type: 'system' });
            if (typeof playSound === 'function') playSound('partner_poke');
        };

        function sendMessage(textOverride = null, type = 'normal') {
            const text = textOverride || DOMElements.messageInput.value.trim();
            const imageFiles = Array.from(DOMElements.imageInput.files || []);
            const imageFile = imageFiles[0];
            if (!text && !imageFile && type === 'normal') return;

            // ── 斜杠指令拦截 ──
            if (text && text.startsWith('/') && type === 'normal') {
                const cmd = text.replace(/\s+/g, '').toLowerCase();
                if (cmd === '/测试拍一拍' || cmd === '/testpoke') {
                    DOMElements.messageInput.value = '';
                    DOMElements.messageInput.style.height = '36px';
                    DOMElements.messageInput.style.overflow = 'hidden';
                    if (typeof window._triggerPartnerPoke === 'function') window._triggerPartnerPoke();
                    if (typeof showNotification === 'function') showNotification('✦ 强制触发对方拍一拍', 'info', 1800);
                    return;
                }
                if (cmd === '/测试状态更新' || cmd === '/teststatus') {
                    DOMElements.messageInput.value = '';
                    DOMElements.messageInput.style.height = '36px';
                    DOMElements.messageInput.style.overflow = 'hidden';
                    if (typeof window._triggerStatusChange === 'function') window._triggerStatusChange();
                    if (typeof showNotification === 'function') showNotification('✦ 强制触发状态更新', 'info', 1800);
                    return;
                }
            }

            DOMElements.messageInput.value = '';
            DOMElements.messageInput.style.height = '36px';
            DOMElements.messageInput.style.overflow = 'hidden';
            if (imageFile && imageFiles.some(f => f.size > MAX_IMAGE_SIZE)) {
                showNotification('图片大小不能超过5MB', 'error'); DOMElements.imageInput.value = ''; return;
            }

            const createMessage = (imgSrc = null, imageList = null) => {
                const images = Array.isArray(imageList) ? imageList.filter(Boolean) : (imgSrc ? [imgSrc] : []);
                const messageData = {
                    id: Date.now(),
                    sender: 'user',
                    text: text || '',
                    timestamp: new Date(),
                    image: imgSrc || images[0] || null,
                    images: images,
                    status: 'sent',
                    favorited: false,
                    note: null,
                    replyTo: currentReplyTo,
                    type: type
                };
                if (type === 'system') messageData.sender = null;

                addMessage(messageData);
                if (type !== 'system') playSound('send');
                currentReplyTo = null;
                updateReplyPreview();

                /* v128：消息已经落到本机；如果开了「云端代答」，让 Cloudflare 排一条延迟回复。
                   本机稍后真的回复时，simulateReply 会发 cancel 把它撤掉；本机被视频打断则由它补上。 */
                if (type !== 'system' && window.CloudPush && typeof window.CloudPush.scheduleReply === 'function') {
                    try { window.CloudPush.scheduleReply(); } catch (e) {}
                }

                /* v127：等我说完再回复 —— 每条新消息都重置静默倒计时 */
                if (type !== 'system' && settings && settings.waitUntilDoneEnabled && typeof window._scheduleIdleReply === 'function') {
                    if (typeof window._stopPartnerReply === 'function') window._stopPartnerReply();
                    window._scheduleIdleReply();
                }

                // TA的手机：实时收藏用户发送的消息
                if (text && (type === 'normal' || type === 'share')) {
                    const doCollect = () => {
                        if (typeof window.TaPhoneApp === 'object' && typeof window.TaPhoneApp.tryCollectChat === 'function') {
                            window.TaPhoneApp.tryCollectChat(text, Date.now(), messageData);
                        }
                    };
                    if (typeof window.TaPhoneApp === 'object') {
                        doCollect();
                    } else {
                        // 动态加载 ta-phone.js 后再收藏
                        const script = document.createElement('script');
                        script.src = (window.basePath || '') + 'js/ta-phone.js';
                        script.onload = () => {
                            if (typeof window.TaPhoneApp === 'object' && typeof window.TaPhoneApp.init === 'function') {
                                window.TaPhoneApp.init();
                            }
                            doCollect();
                        };
                        document.head.appendChild(script);
                    }
                }

                // 火花：记录用户发送消息
                if (type === 'normal' && typeof window.SparkApp === 'object' && typeof window.SparkApp.recordChat === 'function') {
                    window.SparkApp.recordChat();
                }

    // 发送后不再自动触发「对方正在输入」：改为双击聊天区手动触发/停止（见 _triggerPartnerReply / _stopPartnerReply）
};

            if (imageFiles.length) {
                showNotification(imageFiles.length > 1 ? `正在优化 ${imageFiles.length} 张图片...` : '正在优化图片...', 'info', 1500);
                Promise.all(imageFiles.map(file => optimizeImage(file)))
                    .then(urls => createMessage(urls[0], urls))
                    .catch(() => showNotification('图片处理失败', 'error'));
            } else {
                createMessage();
            }
            DOMElements.imageInput.value = '';

            // 发送后恢复到底部栏的输入前状态
            if (typeof window._collapseStateBeforeInput !== 'undefined' && typeof window._applyCollapseState === 'function') {
                const isCurrentlyCollapsed = document.body.classList.contains('bottom-collapse-mode');
                if (isCurrentlyCollapsed !== window._collapseStateBeforeInput) {
                    window._applyCollapseState(window._collapseStateBeforeInput);
                }
                delete window._collapseStateBeforeInput;
            }
        }

        function toggleBatchMode() {
            isBatchMode = !isBatchMode;
            DOMElements.batchBtn.classList.toggle('active', isBatchMode);
            DOMElements.batchBtn.title = isBatchMode ? "退出批量模式": "批量发送模式";
            DOMElements.batchPreview.style.display = isBatchMode ? 'flex': 'none';
            const placeholder = "메시지를 보내주세요";
            DOMElements.messageInput.placeholder = isBatchMode ? "此刻，想说的有很多很多...": (placeholder.length > 20 ? placeholder.substring(0, 20) + "...": placeholder);
            if (isBatchMode) {
                batchMessages = []; updateBatchPreview();
            }
        }

        function addToBatch(imageOverride = null) {
            const text = DOMElements.messageInput.value.trim();
            if (!text && !imageOverride) return;
            batchMessages.push({
                id: Date.now() + batchMessages.length, text: text || '', image: imageOverride || null
            });
            DOMElements.messageInput.value = '';
            DOMElements.messageInput.style.height = '36px';
            DOMElements.messageInput.style.overflow = 'hidden';
            updateBatchPreview();
        }

        function updateBatchPreview() {
            const previewContainer = DOMElements.batchPreview;
            let listHTML = '';
            if (batchMessages.length > 0) {
                listHTML = batchMessages.map((msg, index) => {
                    const preview = msg.image
                        ? `<img src="${msg.image}" style="height:36px;width:36px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:6px;">`
                        : '';
                    const label = msg.text
                        ? `<span class="batch-preview-text">${msg.text}</span>`
                        : `<span class="batch-preview-text" style="color:var(--text-secondary);font-style:italic;">图片</span>`;
                    return `<div class="batch-preview-item" data-index="${index}">${preview}${label}<button class="batch-preview-edit" title="编辑"><i class="fas fa-pencil-alt"></i></button><button class="batch-preview-remove"><i class="fas fa-times"></i></button></div>`;
                }).join('');
            } else {
                listHTML = '<div style="text-align: center; color: var(--text-secondary); font-size: 14px; padding: 10px;">つ♡⊂</div>';
            }

            previewContainer.innerHTML = `
        <div class="batch-preview-title">我有很多的话想说…！</div>
        <div class="batch-actions-top" style="display:flex;gap:6px;padding:4px 10px 0;"><label style="flex:1;display:flex;align-items:center;justify-content:center;gap:5px;padding:5px 8px;background:var(--secondary-bg);border:1px solid var(--border-color);border-radius:8px;cursor:pointer;font-size:12px;color:var(--text-secondary);"><i class="fas fa-image"></i>添加图片<input type="file" accept="image/*" style="display:none;" id="batch-image-input"></label></div>
        <div class="batch-preview-list">${listHTML}</div>
        <div class="batch-actions">
        <button class="batch-action-btn batch-cancel-btn">取消</button>
        <button class="batch-action-btn batch-send-btn" ${batchMessages.length === 0 ? 'disabled': ''}>发送全部 (${batchMessages.length})</button>
        </div>`;

            const batchImgInput = document.getElementById('batch-image-input');
            if (batchImgInput) {
                batchImgInput.addEventListener('change', async (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    if (file.size > MAX_IMAGE_SIZE) { showNotification('图片超过5MB限制', 'warning'); return; }
                    try {
                        const base64 = await optimizeImage(file, 600, 0.8);
                        addToBatch(base64);
                    } catch(err) { showNotification('图片处理失败', 'error'); }
                    e.target.value = '';
                });
            }
        }

        function sendBatchMessages() {
            if (batchMessages.length === 0) return;
            showNotification(`正在发送 ${batchMessages.length} 条消息...`, 'info', 2000);
            batchMessages.forEach((msg, index) => {
                setTimeout(() => {
                    addMessage({
                        id: Date.now() + index, sender: 'user', text: msg.text || '', image: msg.image || null, timestamp: new Date(), status: 'sent', favorited: false, type: 'normal'
                    });
                    playSound('send');
                }, index * 300);
            });
            const delayRange = settings.replyDelayMax - settings.replyDelayMin;
            const randomDelay = window._replyPacingMode() === 'step'
                ? 0
                : settings.replyDelayMin + Math.random() * delayRange;
            setTimeout(simulateReply, batchMessages.length * 300 + randomDelay);
            isBatchMode = false; batchMessages = [];
            DOMElements.batchBtn.classList.remove('active'); DOMElements.batchPreview.style.display = 'none';
            const placeholder = "메시지를 보내주세요";
            DOMElements.messageInput.placeholder = placeholder.length > 20 ? placeholder.substring(0, 20) + "...": placeholder;
        }

        /* v138：回复状态统一走顶栏昵称，不再用独立的「正在输入」气泡。
           一个回复轮次 = 一个 epoch；结束只复位一次，避免残留 active 卡住下一轮。 */
        window._clearIdleReplyTimer = function() {
            if (window._idleReplyTimer) {
                clearTimeout(window._idleReplyTimer);
                window._idleReplyTimer = null;
            }
        };

        window._ovoSetPartnerTyping = function(on) {
            const el = document.getElementById('c2-name');
            if (!el) return;
            if (on) {
                /* v142：已经处于输入态时不要反复重建 DOM，让三点动画连续跑 */
                if (window.__ovoPartnerTypingOn && el.classList.contains('is-typing')) return;
                window.__ovoPartnerTypingBase = (el.textContent || '').trim();
                window.__ovoPartnerTypingOn = true;
                el.classList.add('is-typing');
                /* v142：顶栏不是静态省略号，三点用 CSS 做呼吸动画，更像真人正在敲字 */
                el.innerHTML = '对方正在输入中<span class="ovo-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
            } else {
                window.__ovoPartnerTypingOn = false;
                el.classList.remove('is-typing');
                if (window.__ovoPartnerTypingBase) {
                    const nm = (typeof settings !== 'undefined' && settings && settings.partnerName)
                        ? String(settings.partnerName).trim()
                        : '';
                    el.textContent = nm || window.__ovoPartnerTypingBase;
                } else {
                    el.textContent = (el.textContent || '').replace('对方正在输入中', '').trim();
                }
                window.__ovoPartnerTypingBase = '';
            }
        };

        window._endPartnerReplyRound = function(epoch, delayMs) {
            const finish = function() {
                if (epoch != null && window._partnerReplyEpoch !== epoch) return;
                window._partnerReplyActive = false;
                window._partnerReplyStarting = false;
                if (window._partnerReplyEndTimer) {
                    clearTimeout(window._partnerReplyEndTimer);
                    window._partnerReplyEndTimer = null;
                }
                if (window._partnerReplySafetyTimer) {
                    clearTimeout(window._partnerReplySafetyTimer);
                    window._partnerReplySafetyTimer = null;
                }
                window._ovoSetPartnerTyping(false);
            };
            if (window._partnerReplyEndTimer) {
                clearTimeout(window._partnerReplyEndTimer);
                window._partnerReplyEndTimer = null;
            }
            if (delayMs && delayMs > 0) {
                window._partnerReplyEndTimer = setTimeout(finish, delayMs);
            } else {
                finish();
            }
        };

        /* v140：两种回复节奏
           burst = 整轮只等一次，第一条接上后其余快速连发；
           step  = 每条回复都按设定区间单独等待。
           旧存档没有 replyPacingMode 时按 burst 走，保持 v139 的手感。 */
        window._replyPacingMode = function() {
            return (settings && settings.replyPacingMode === 'step') ? 'step' : 'burst';
        };
        window._replyPacingDelay = function() {
            const min = Math.max(1000, Number(settings && settings.replyDelayMin) || 3000);
            const max = Math.max(min, Number(settings && settings.replyDelayMax) || 7000);
            return min + Math.random() * (max - min);
        };

        window.simulateReply = function() {
            /* v138：同一时间只允许一轮回复；手动触发时由 _triggerPartnerReply 放入站令牌 */
            if (window._partnerReplyActive && !window._partnerReplyStarting) return;
            window._partnerReplyStarting = false;
            /* v127：回复会话令牌；双击阻断时令牌失效，后续定时器不再补发消息 */
            const __replyEpoch = (window._partnerReplyEpoch || 0) + 1;
            window._partnerReplyEpoch = __replyEpoch;
            window._partnerReplyActive = true;
            /* v128：本机开始回复了，就把刚才排队等着的 Cloudflare 云端代答取消，避免同一条说出两遍 */
            try {
                if (window.CloudPush && typeof window.CloudPush.cancelPendingReply === 'function') {
                    window.CloudPush.cancelPendingReply();
                }
            } catch (e) {}
            /* v97：概率类设置的统一读取（0-100，缺省用原先写死的值） */
            function pctSetting(key, fb) {
                var v = Number(settings[key]);
                if (!isFinite(v) || v < 0) return fb;
                return Math.max(0, Math.min(100, v));
            }
            function pickCount() {
                var a = Number(settings.replyCountMin), b = Number(settings.replyCountMax);
                if (!isFinite(a) || a < 1) a = 1;
                if (!isFinite(b) || b < 1) b = 3;
                a = Math.round(a); b = Math.round(b);
                if (b < a) b = a;
                return a + Math.floor(Math.random() * (b - a + 1));
            }
            function showTypingIndicator() {
                window._ovoSetPartnerTyping(true);
            }

            let changed = false;
            messages.forEach(msg => {
                if (msg.sender === 'user' && msg.status !== 'read') {
                    msg.status = 'read'; changed = true;
                }
            });
            if (changed) {
                _updateReadReceiptsDOM(); throttledSaveData();
            }

if (partnerPersonas && partnerPersonas.length > 0 && Math.random() < 0.3) {
                const currentPool = [
                    ...partnerPersonas
                ];
                if(currentPool.length > 0) {
                     const nextPersona = currentPool[Math.floor(Math.random() * currentPool.length)];
                     
                     settings.partnerName = nextPersona.name;
                     DOMElements.partner.name.textContent = nextPersona.name;
                     
                     if (nextPersona.avatar) {
                         updateAvatar(DOMElements.partner.avatar, nextPersona.avatar);
                         localforage.setItem(getStorageKey('partnerAvatar'), nextPersona.avatar);
                     }
                     throttledSaveData();
                }
            }
            if (Math.random() < 0.03) {
                // ── 对方拍一拍：调用提取的通用函数（同时供 /测试拍一拍 指令使用）──
                if (typeof window._triggerPartnerPoke === 'function') window._triggerPartnerPoke();
                window._endPartnerReplyRound(__replyEpoch, 0);
                return;
            }

            /* v128：统一分配器只在功能开启时接管；关闭时 _cardMode = legacy，完全走原来的逻辑 */
            const _cardMode = (window.CardVariation && typeof window.CardVariation.pickMode === 'function')
                ? window.CardVariation.pickMode()
                : 'legacy';

            // 拼字卡模式：按设定概率随机抽取字卡合并发送
            if (_cardMode === 'pinyin' ||
                (_cardMode === 'legacy' && settings.pinyinCardEnabled && Math.random() * 100 < pctSetting('pinyinCardChance', 30))) {
                const allCards = [];
                // 收集字卡库中的字卡
                if (window._customReplies && window._customReplies.length > 0) {
                    allCards.push(...window._customReplies.map(r => String(r || '').trim()).filter(Boolean));
                }
                // 收集颜文字
                if (window._kaomojiLibrary && window._kaomojiLibrary.length > 0) {
                    allCards.push(...window._kaomojiLibrary.map(k => String(k || '').trim()).filter(Boolean));
                }
                // 收集emoji
                if (window._customEmojis && window._customEmojis.length > 0) {
                    allCards.push(...window._customEmojis.map(e => String(e || '').trim()).filter(Boolean));
                }
                if (allCards.length >= 2) {
                    showTypingIndicator();
                    const minCount = Math.max(2, settings.pinyinCardMin || 2);
                    const maxCount = Math.max(minCount, settings.pinyinCardMax || 3);
                    const cardCount = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
                    const shuffled = allCards.sort(() => Math.random() - 0.5);
                    const picked = shuffled.slice(0, Math.min(cardCount, shuffled.length));
                    const mergedText = picked.join('，');
                    /* v139：外层已经等过一次起始延迟时，这里只留一点点打字时间；
                       v140 分段模式则每条都按设定的等待单独计时。 */
                    const delay = window._replyPacingMode() === 'step'
                        ? window._replyPacingDelay()
                        : 900 + Math.random() * 700;
                    setTimeout(() => {
                        if (window._partnerReplyEpoch !== __replyEpoch) return;
                        addMessage({
                            id: Date.now(),
                            sender: settings.partnerName || '对方',
                            text: mergedText,
                            timestamp: new Date(),
                            status: 'received',
                            favorited: false,
                            note: null,
                            type: 'normal'
                        });
                        playSound('message');
                        if (typeof window._sendPartnerNotification === 'function') {
                            window._sendPartnerNotification(settings.partnerName || '对方', mergedText);
                        }
                        window._endPartnerReplyRound(__replyEpoch, 120);
                    }, delay);
                    return;
                }
            }

            const replyCount = pickCount();
            /* v138：兜底——即使某条回复的定时器因令牌变化没有执行，这一轮也一定会退出 */
            if (window._partnerReplySafetyTimer) {
                clearTimeout(window._partnerReplySafetyTimer);
                window._partnerReplySafetyTimer = null;
            }
            /* v139：连续模式下延迟只在“开始回复”这一层等一次。
               v140：分段模式下每条都按设定区间计时，所以兜底要跟着放大，
               否则 30–45s × 多条会被 15s 兜底提前截断。 */
            const _pacing = window._replyPacingMode();
            const _replyGapBase = 900;
            const _roundSafetyMs = _pacing === 'step'
                ? Math.max(15000, replyCount * Math.max(1000, Number(settings.replyDelayMax) || 7000) + 12000)
                : Math.max(15000, Math.min(30000, 15000 + replyCount * 2200));
            window._partnerReplySafetyTimer = setTimeout(function() {
                if (window._partnerReplyEpoch !== __replyEpoch) return;
                window._endPartnerReplyRound(__replyEpoch, 0);
            }, _roundSafetyMs);

            if (!customReplies || customReplies.length === 0) {
                showNotification('回复库为空，请先到「自定义回复」中添加内容', 'info', 3500);
                window._endPartnerReplyRound(__replyEpoch, 0);
                return;
            }
            const disabledItemsOnce = (() => {
                try {
                    const raw = AppStore.getItem('disabledReplyItems');
                    return raw ? new Set(JSON.parse(raw)) : new Set();
                } catch (e) { return new Set(); }
            })();
            const disabledGroupItemsOnce = new Set();
            (window.customReplyGroups || []).forEach(g => {
                if (g.disabled && Array.isArray(g.items)) g.items.forEach(item => disabledGroupItemsOnce.add(item));
            });
            const replyPoolOnce = customReplies
                .filter(r => !disabledItemsOnce.has(r) && !disabledGroupItemsOnce.has(r))
                .map(r => String(r || '').trim())
                .filter(Boolean);
            if (!replyPoolOnce.length) {
                showNotification('回复库可用内容为空（可能被分组禁用或屏蔽），请到「自定义回复」中调整', 'info', 4000);
                window._endPartnerReplyRound(__replyEpoch, 0);
                return;
            }

            // 确认有可用回复后再展示“正在输入中”，避免空转
            showTypingIndicator();
            let delay = 0;
            const recentUserMsgs = settings.replyEnabled
                ? messages.filter(m => m.sender === 'user' && m.text).slice(-10)
                : [];
            for (let i = 0; i < replyCount; i++) {
                if (_pacing === 'step') {
                    /* 每条回复都从「上一条之后」重新等一个完整区间 */
                    delay += window._replyPacingDelay();
                } else {
                    /* 第 1 条只等约 1s（外层已完成起始延迟）；
                       之后每条只隔 1.5–2s，让追问快速跟上。 */
                    delay += i === 0
                        ? _replyGapBase + Math.random() * 500
                        : 1500 + Math.random() * 600;
                }
                setTimeout(() => {
                    if (window._partnerReplyEpoch !== __replyEpoch) return;
                    try {
                    const replyPool = replyPoolOnce;
                    // 被屏蔽或无效项直接换下一个，尽量保证每次都产出可用回复
                    let replyText = '';
                    for (let t = 0; t < 6; t++) {
                        const picked = replyPool[Math.floor(Math.random() * replyPool.length)];
                        if (picked && String(picked).trim()) {
                            replyText = String(picked).trim();
                            break;
                        }
                    }
                    if (!replyText && i === replyCount - 1) {
                        window._endPartnerReplyRound(__replyEpoch, 0);
                        return;
                    }

                    /* v128：变形卡——在现有字卡上切块借字，不改原卡，不新建词句库 */
                    if (_cardMode === 'variation' && window.CardVariation) {
                        var _cvText = window.CardVariation.generate({
                            pool: replyPool,
                            fallback: replyText,
                            kind: 'chat'
                        });
                        if (_cvText) replyText = _cvText;
                    }

                    let disabledStickerItems = new Set();
                    try {
                        const raw = AppStore.getItem('disabledStickerItems');
                        if (raw) disabledStickerItems = new Set(JSON.parse(raw));
                    } catch (e) {}
                    const enabledStickerPool = (stickerLibrary || []).filter(s => !disabledStickerItems.has(s));
                    let partnerStickerPool = enabledStickerPool;
                    const allowedStickerGroups = Array.isArray(settings.partnerStickerGroupIds)
                        ? settings.partnerStickerGroupIds.map(String) : [];
                    if (allowedStickerGroups.length) {
                        const stickerGroups = Array.isArray(window.customStickerGroups) ? window.customStickerGroups : [];
                        const groupedUrls = new Set();
                        stickerGroups.forEach(g => (g.items || []).forEach(u => groupedUrls.add(u)));
                        const allowedUrls = new Set();
                        let allowUngrouped = false;
                        allowedStickerGroups.forEach(gid => {
                            if (gid === '__ungrouped__') { allowUngrouped = true; return; }
                            const g = stickerGroups.find(x => String(x.id) === gid);
                            if (g) (g.items || []).forEach(u => allowedUrls.add(u));
                        });
                        partnerStickerPool = enabledStickerPool.filter(s =>
                            allowedUrls.has(s) || (allowUngrouped && !groupedUrls.has(s))
                        );
                    }
                    const stickerChance = typeof pctSetting === 'function'
                        ? pctSetting('partnerStickerChance', 20)
                        : (Number(settings.partnerStickerChance) || 0);
                    const shouldSendSticker = settings.partnerStickerEnabled !== false
                        && partnerStickerPool.length > 0
                        && Math.random() * 100 < stickerChance;

                    let finalText = replyText;
                    let separateEmoji = null;
                    let separateKaomoji = null;
                    
                    // Emoji 混入逻辑（概率可调）
                    if (customEmojis && customEmojis.length > 0 && Math.random() * 100 < pctSetting('emojiMixChance', 20)) {
                        const emoji = customEmojis[Math.floor(Math.random() * customEmojis.length)];
                        if (settings.emojiMixEnabled !== false) {
                            finalText = Math.random() < 0.5
                                ? emoji + ' ' + finalText
                                : finalText + ' ' + emoji;
                        } else {
                            separateEmoji = emoji;
                        }
                    }
                    
                    // 颜文字混入逻辑（概率可调）
                    if (kaomojiLibrary && kaomojiLibrary.length > 0 && Math.random() * 100 < pctSetting('kaomojiMixChance', 25)) {
                        const kaomoji = kaomojiLibrary[Math.floor(Math.random() * kaomojiLibrary.length)];
                        if (settings.kaomojiMixEnabled !== false) {
                            finalText = Math.random() < 0.5
                                ? kaomoji + ' ' + finalText
                                : finalText + ' ' + kaomoji;
                        } else {
                            separateKaomoji = kaomoji;
                        }
                    }

                    addMessage({
                        id: Date.now() + i,
                        sender: settings.partnerName || '对方',
                        text: finalText,
                        timestamp: new Date(),
                        status: 'received',
                        favorited: false,
                        note: null,
                        replyTo: (i === 0 && recentUserMsgs.length > 0 && Math.random() < 0.3)
                            ? (function(){
                                const m = recentUserMsgs[Math.floor(Math.random() * recentUserMsgs.length)];
                                return {
                                    id: m.id,
                                    text: m.text,
                                    image: m.image || null,
                                    sender: m.sender,
                                    senderName: settings.myName || '我'
                                };
                              })()
                            : null,
                        type: 'normal'
                    });
                    if (typeof window._sendPartnerNotification === 'function') {
                        window._sendPartnerNotification(settings.partnerName || '对方', finalText);
                    }
                    playSound('message');

                    if (shouldSendSticker) {
                        const randomSticker = partnerStickerPool[Math.floor(Math.random() * partnerStickerPool.length)];
                        setTimeout(() => {
                            if (window._partnerReplyEpoch !== __replyEpoch) return;
                            addMessage({
                                id: Date.now() + i + 2000,
                                sender: settings.partnerName || '对方',
                                text: '',
                                timestamp: new Date(),
                                image: randomSticker,
                                status: 'received',
                                favorited: false,
                                note: null,
                                type: 'normal'
                            });
                            playSound('message');
                            if (typeof window._sendPartnerNotification === 'function') {
                                window._sendPartnerNotification(settings.partnerName || '对方', '[表情]');
                            }
                        }, 400 + Math.random() * 600);
                    }

                    if (separateEmoji) {
                        setTimeout(() => {
                            if (window._partnerReplyEpoch !== __replyEpoch) return;
                            addMessage({
                                id: Date.now() + i + 1000,
                                sender: settings.partnerName || '对方',
                                text: separateEmoji,
                                timestamp: new Date(),
                                status: 'received',
                                favorited: false,
                                note: null,
                                type: 'normal'
                            });
                            playSound('message');
                        }, 300 + Math.random() * 400);
                    }

                    if (separateKaomoji) {
                        setTimeout(() => {
                            if (window._partnerReplyEpoch !== __replyEpoch) return;
                            addMessage({
                                id: Date.now() + i + 1200,
                                sender: settings.partnerName || '对方',
                                text: separateKaomoji,
                                timestamp: new Date(),
                                status: 'received',
                                favorited: false,
                                note: null,
                                type: 'normal'
                            });
                            playSound('message');
                        }, 350 + Math.random() * 400);
                    }

                    // 语音回复逻辑：约 15% 概率发送语音
                    const voicePool = (typeof customVoices !== 'undefined' && Array.isArray(customVoices)) ? customVoices : [];
                    const shouldSendVoice = voicePool.length > 0 && Math.random() < 0.15;
                    if (shouldSendVoice) {
                        const randomVoice = voicePool[Math.floor(Math.random() * voicePool.length)];
                        setTimeout(() => {
                            if (window._partnerReplyEpoch !== __replyEpoch) return;
                            const voiceMsg = {
                                id: Date.now() + i + 3000,
                                sender: settings.partnerName || '对方',
                                text: '',
                                timestamp: new Date(),
                                type: 'voice',
                                voiceUrl: randomVoice.audioUrl,
                                voiceText: randomVoice.text,
                                voiceDuration: 0,
                                status: 'received',
                                favorited: false,
                                note: null,
                                replyTo: null
                            };
                            if (randomVoice.audioUrl) {
                                try {
                                    const tmpA = new Audio(randomVoice.audioUrl);
                                    tmpA.addEventListener('loadedmetadata', () => {
                                        if (window._partnerReplyEpoch !== __replyEpoch) return;
                                        voiceMsg.voiceDuration = Math.round(tmpA.duration) || 0;
                                        addMessage(voiceMsg);
                                        playSound('message');
                                    });
                                    tmpA.addEventListener('canplaythrough', () => {
                                        if (window._partnerReplyEpoch !== __replyEpoch) return;
                                        voiceMsg.voiceDuration = Math.round(tmpA.duration) || 0;
                                        addMessage(voiceMsg);
                                        playSound('message');
                                    });
                                    tmpA.addEventListener('error', () => { if (window._partnerReplyEpoch !== __replyEpoch) return; addMessage(voiceMsg); playSound('message'); });
                                    setTimeout(() => { if (window._partnerReplyEpoch !== __replyEpoch) return; addMessage(voiceMsg); playSound('message'); }, 2000);
                                } catch(e) { addMessage(voiceMsg); playSound('message'); }
                            } else {
                                addMessage(voiceMsg);
                                playSound('message');
                            }
                        }, 500 + Math.random() * 800);
                    }

                    if (i === replyCount - 1) {
                        /* v138：这一轮最后一条已发出；给表情/语音等尾随消息留一点时间，然后立即收尾 */
                        window._endPartnerReplyRound(__replyEpoch, 1500);
                        // 系统随机发红包（在回复完成后触发）
                        if (typeof window.trySystemRedPacket === 'function') {
                            setTimeout(function() { window.trySystemRedPacket(); }, 800 + Math.random() * 1200);
                        }
                        // 系统随机收取待领取红包
                        if (typeof window.tryCollectPendingRedPacket === 'function') {
                            setTimeout(function() { window.tryCollectPendingRedPacket(); }, 1200 + Math.random() * 1500);
                        }
                        // 检查24小时过期红包
                        if (typeof window.checkRedPacketExpiry === 'function') {
                            setTimeout(function() { window.checkRedPacketExpiry(); }, 500);
                        }
                    }
                    } catch (e) {
                        console.error('[simulateReply] 渲染/回填出错:', e);
                        window._endPartnerReplyRound(__replyEpoch, 0);
                    }
                }, delay);
            }
        }

        // ── v127：等我说完 X 秒再自动回复；期间再来消息就重新计时 ──
        window._scheduleIdleReply = function() {
            if (!settings || !settings.waitUntilDoneEnabled) return;
            if (window._idleReplyTimer) {
                clearTimeout(window._idleReplyTimer);
                window._idleReplyTimer = null;
            }
            const sec = Math.max(1, Math.min(60, Number(settings.waitUntilDoneSeconds) || 5));
            window._idleReplyTimer = setTimeout(function() {
                window._idleReplyTimer = null;
                if (window._pendingReplyTimer || window._pendingReplyReadTimer || window._partnerReplyActive) return;
                if (typeof window._triggerPartnerReply === 'function') window._triggerPartnerReply(true);
            }, sec * 1000);
        };

        // ── 双击聊天区：触发 / 停止一轮对方回复 ──
        window._triggerPartnerReply = function(fromIdle) {
            if (window._pendingReplyTimer || window._pendingReplyReadTimer || window._partnerReplyActive) return;
            /* 手动触发时取消「等我说完」的静默计时，保证这一次只走一轮 */
            window._clearIdleReplyTimer();
            window._partnerReplyActive = true;
            const replyEpoch = (window._partnerReplyEpoch || 0) + 1;
            window._partnerReplyEpoch = replyEpoch;
            const delayRange = settings.replyDelayMax - settings.replyDelayMin;
            /* v140：分段模式把等待完全交给 simulateReply 的每条计时，
               这里不再叠加一次，避免第一条被等两遍。 */
            const randomDelay = window._replyPacingMode() === 'step'
                ? 0
                : settings.replyDelayMin + Math.random() * delayRange;
            const chance = Math.max(0, Math.min(1, Number(settings.readNoReplyChance) || 0));
            const shouldIgnore = settings.allowReadNoReply && (Math.random() < chance);

            const readDelay = fromIdle ? 1 : (1500 + Math.random() * 2500);
            window._pendingReplyReadTimer = setTimeout(() => {
                window._pendingReplyReadTimer = null;
                if (window._partnerReplyEpoch !== replyEpoch || window._partnerReplyActive === false) return;
                let changed = false;
                messages.forEach(msg => {
                    if (msg.sender === 'user' && msg.status !== 'read') {
                        msg.status = 'read';
                        changed = true;
                    }
                });
                if (changed) { _updateReadReceiptsDOM(); throttledSaveData(); }
                if (shouldIgnore) window._endPartnerReplyRound(replyEpoch, 0);
            }, readDelay);

            if (!shouldIgnore) {
                window._ovoSetPartnerTyping(true);
                if (DOMElements.chatContainer) DOMElements.chatContainer.scrollTop = DOMElements.chatContainer.scrollHeight;
                window._pendingReplyTimer = setTimeout(() => {
                    window._pendingReplyTimer = null;
                    if (window._partnerReplyEpoch !== replyEpoch || window._partnerReplyActive === false) return;
                    window._partnerReplyStarting = true;
                    simulateReply();
                }, randomDelay);
            }
        };

        window._stopPartnerReply = function() {
            window._partnerReplyActive = false;
            window._partnerReplyStarting = false;
            window._partnerReplyEpoch = (window._partnerReplyEpoch || 0) + 1;
            window._clearIdleReplyTimer();
            if (window._pendingReplyReadTimer) {
                clearTimeout(window._pendingReplyReadTimer);
                window._pendingReplyReadTimer = null;
            }
            if (window._pendingReplyTimer) {
                clearTimeout(window._pendingReplyTimer);
                window._pendingReplyTimer = null;
            }
            if (window._partnerReplyEndTimer) {
                clearTimeout(window._partnerReplyEndTimer);
                window._partnerReplyEndTimer = null;
            }
            if (window._partnerReplySafetyTimer) {
                clearTimeout(window._partnerReplySafetyTimer);
                window._partnerReplySafetyTimer = null;
            }
            window._ovoSetPartnerTyping(false);
        };

        (function bindChatDoubleTap() {
            const area = DOMElements.chatContainer;
            if (!area) return;
            let lastTap = 0, lastX = -1, lastY = -1;
            const skipSel = 'button, a, input, textarea, [contenteditable="true"], .message-meta-actions, .msg-actions, .bubble-actions, .input-area-wrapper, .chat-header, .header, .sv-card, .red-packet-card, .message-image';
            area.addEventListener('click', function(e) {
                const t = e.target;
                if (t && t.closest && t.closest(skipSel)) return;
                const x = (typeof e.clientX === 'number') ? e.clientX : -1;
                const y = (typeof e.clientY === 'number') ? e.clientY : -1;
                const now = Date.now();
                const near = (Math.abs(x - lastX) < 32 && Math.abs(y - lastY) < 32);
                if (now - lastTap < 340 && near) {
                    lastTap = 0;
                    /* v138：只有真正「已触发/正在回复」时才中断；
                       「等我说完」的静默倒计时中双击，视为手动催回复，先取消倒计时再触发一轮 */
                    const typingVisible = !!window.__ovoPartnerTypingOn;
                    const activeReply = !!window._pendingReplyTimer || !!window._pendingReplyReadTimer
                        || !!window._partnerReplyActive || typingVisible;
                    if (activeReply) {
                        window._stopPartnerReply();
                        return;
                    }
                    if (window._idleReplyTimer) window._clearIdleReplyTimer();
                    /* 刚发完消息的 600ms 内也不触发，防止发送动画被抢 */
                    let justSent = false;
                    try {
                        for (let i = 0; i < messages.length; i++) {
                            const m = messages[i];
                            if (!m || m.sender !== 'user') continue;
                            const at = m.timestamp ? new Date(m.timestamp).getTime() : 0;
                            if (at && now - at < 600) justSent = true;
                            break;
                        }
                    } catch (err) { }
                    if (justSent) return;
                    window._triggerPartnerReply();
                } else {
                    lastTap = now; lastX = x; lastY = y;
                }
            });
        })();

        /* 发送键与多发键已隐藏：回车直接发送（Shift+Enter 换行）
           兼容「回车键发送」开关处于关闭状态的情况 */
        (function bindEnterToSend() {
            const input = DOMElements.messageInput || document.getElementById('message-input');
            if (!input || input.__ovoEnterSend) return;
            input.__ovoEnterSend = true;
            let lastAt = 0;
            input.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
                const now = Date.now();
                if (now - lastAt < 250) return;
                lastAt = now;
                setTimeout(function () {
                    if (!input.value.trim()) return;      // 已有监听发出去的话这里就是空
                    if (typeof sendMessage === 'function') sendMessage();
                }, 0);
            });
        })();

function showModal(modalElement, focusElement = null) {
            if (modalElement._hideTimeout) {
                clearTimeout(modalElement._hideTimeout);
                modalElement._hideTimeout = null;
            }
            // 确保弹窗在 body 末尾（DOM 顺序影响同 z-index 的堆叠）
            if (modalElement.parentElement !== document.body) {
                document.body.appendChild(modalElement);
            }
            // 强制弹窗在最顶层
            modalElement.style.zIndex = '99999999';
            modalElement.style.display = 'flex';
            modalElement.classList.add('is-open');
            /* 锁住背景页，避免弹窗打开时聊天内容随手指漂移 */
            document.body.classList.add('modal-open');
            const header = document.querySelector('.header');
            if (header) header.style.visibility = '';
            const inputArea = document.querySelector('.input-area-wrapper');
            if (inputArea) inputArea.style.visibility = '';
            requestAnimationFrame(() => {
                const content = modalElement.querySelector('.modal-content');
                if (content) {
                    content.style.opacity = '1';
                    content.style.transform = 'translateY(0) scale(1)';
                }
                if (focusElement) {
                    setTimeout(() => focusElement.focus(), 100);
                }
            });
        }

        function hideModal(modalElement) {
            const content = modalElement.querySelector('.modal-content');
            if (content) {
                content.style.opacity = '0';
                content.style.transform = 'translateY(20px) scale(0.95)';
            }
            if (modalElement._hideTimeout) clearTimeout(modalElement._hideTimeout);
            modalElement._hideTimeout = setTimeout(() => {
                modalElement.style.display = 'none';
                modalElement.style.zIndex = '';
                modalElement.classList.remove('is-open');
                // 恢复 header 和 input-area
                const header = document.querySelector('.header');
                if (header) header.style.visibility = '';
                const inputArea = document.querySelector('.input-area-wrapper');
                if (inputArea) inputArea.style.visibility = '';
                const stillOpen = document.querySelector('.modal.is-open');
                if (!stillOpen) document.body.classList.remove('modal-open');
            }, 300);
        }

        // 挂载到 window 供主页等模块调用
        window.showModal = showModal;
        window.hideModal = hideModal;

        // 面板型模态框 → 独立页面：注入统一「返回」键（聊天消息小弹窗不加）
        (function injectPageBackButtons() {
            /* 统一顶栏由 js/features/page-mode.js 接管：这里不再插入「← 返回」文字按钮 */
            var pageIds = [];
            var _legacyPageIds = [
                'settings-modal', 'appearance-modal', 'chat-modal', 'advanced-modal',
                'data-modal', 'stats-modal', 'session-modal', 'custom-replies-modal',
                'theme-editor-modal', 'diary-modal', 'mood-modal', 'accounting-modal',
                'moyu-modal', 'call-records-modal', 'group-chat-modal',
                'group-member-edit-modal', 'envelope-modal'
            ];
            pageIds.forEach(function (id) {
                var modal = document.getElementById(id);
                if (!modal) return;
                var content = modal.querySelector('.modal-content');
                if (!content || content.querySelector('[data-page-back]')) return;
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.setAttribute('data-page-back', '1');
                btn.setAttribute('aria-label', '返回');
                btn.innerHTML = '&larr;&nbsp;返回';
                btn.style.cssText = 'align-self:flex-start;display:inline-flex;align-items:center;gap:6px;background:none;border:none;color:var(--text-secondary);font-size:13px;letter-spacing:.5px;padding:2px 0;margin:0 0 10px;cursor:pointer;';
                btn.addEventListener('click', function () { hideModal(modal); });
                content.prepend(btn);
            });
        })();

        function viewImage(src) {
            const modal = document.createElement('div');
            modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.92);display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s ease;touch-action:pinch-zoom;';
            modal.innerHTML = `
                <div style="position:relative;max-width:95vw;max-height:92vh;display:flex;align-items:center;justify-content:center;">
                    <img src="${src}" style="max-width:95vw;max-height:88vh;object-fit:contain;display:block;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,0.6);" draggable="false">
                    <button onclick="this.closest('[style*=fixed]').remove()" style="position:fixed;top:16px;right:16px;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,0.15);border:1.5px solid rgba(255,255,255,0.3);color:#fff;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);z-index:10;line-height:1;">×</button>
                    <a href="${src}" download style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:10px 24px;background:rgba(255,255,255,0.15);border:1.5px solid rgba(255,255,255,0.3);border-radius:20px;color:#fff;font-size:13px;text-decoration:none;backdrop-filter:blur(8px);display:flex;align-items:center;gap:6px;"><i class="fas fa-download"></i> 保存图片</a>
                </div>`;
            modal.addEventListener('click', (e) => {
                if (e.target === modal || e.target.tagName === 'IMG') modal.remove();
            });
            document.body.appendChild(modal);
        }

        function viewImageGallery(images, start) {
            images = (images || []).filter(Boolean);
            if (!images.length) return;
            let idx = Math.max(0, Math.min(images.length - 1, Number(start) || 0));
            const modal = document.createElement('div');
            modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.94);display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s ease;touch-action:pan-y;';
            modal.innerHTML = `
                <div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;">
                    <img id="vig-image" style="max-width:94vw;max-height:84vh;object-fit:contain;display:block;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,0.6);user-select:none;" draggable="false">
                    <button id="vig-close" aria-label="关闭" style="position:fixed;top:16px;right:16px;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,0.15);border:1.5px solid rgba(255,255,255,0.3);color:#fff;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);z-index:10;line-height:1;">×</button>
                    <div id="vig-counter" style="position:fixed;top:20px;left:50%;transform:translateX(-50%);padding:5px 12px;border-radius:999px;background:rgba(255,255,255,0.13);color:rgba(255,255,255,0.88);font-size:12px;letter-spacing:.5px;backdrop-filter:blur(8px);"></div>
                    <button id="vig-prev" aria-label="上一张" style="position:fixed;left:10px;top:50%;transform:translateY(-50%);width:38px;height:52px;border:0;border-radius:12px;background:rgba(255,255,255,0.10);color:rgba(255,255,255,0.8);font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);">‹</button>
                    <button id="vig-next" aria-label="下一张" style="position:fixed;right:10px;top:50%;transform:translateY(-50%);width:38px;height:52px;border:0;border-radius:12px;background:rgba(255,255,255,0.10);color:rgba(255,255,255,0.8);font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);">›</button>
                    <a id="vig-download" download style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:10px 24px;background:rgba(255,255,255,0.15);border:1.5px solid rgba(255,255,255,0.3);border-radius:20px;color:#fff;font-size:13px;text-decoration:none;backdrop-filter:blur(8px);display:flex;align-items:center;gap:6px;"><i class="fas fa-download"></i> 保存图片</a>
                </div>`;
            document.body.appendChild(modal);
            const img = modal.querySelector('#vig-image');
            const counter = modal.querySelector('#vig-counter');
            const prev = modal.querySelector('#vig-prev');
            const next = modal.querySelector('#vig-next');
            const download = modal.querySelector('#vig-download');

            function update() {
                img.src = images[idx];
                download.href = images[idx];
                counter.textContent = (idx + 1) + ' / ' + images.length;
                prev.style.opacity = idx === 0 ? '0.25' : '1';
                next.style.opacity = idx === images.length - 1 ? '0.25' : '1';
            }
            function go(step) {
                const nextIdx = Math.max(0, Math.min(images.length - 1, idx + step));
                if (nextIdx === idx) return;
                idx = nextIdx;
                update();
            }
            function close() {
                document.removeEventListener('keydown', onKey);
                modal.remove();
            }
            function onKey(e) {
                if (e.key === 'Escape') close();
                if (e.key === 'ArrowLeft') go(-1);
                if (e.key === 'ArrowRight') go(1);
            }
            prev.addEventListener('click', function (e) { e.stopPropagation(); go(-1); });
            next.addEventListener('click', function (e) { e.stopPropagation(); go(1); });
            modal.querySelector('#vig-close').addEventListener('click', function (e) { e.stopPropagation(); close(); });
            modal.addEventListener('click', function (e) {
                if (e.target === modal) close();
            });
            let touchX = 0, touchY = 0;
            modal.addEventListener('touchstart', function (e) {
                if (e.touches.length !== 1) return;
                touchX = e.touches[0].clientX;
                touchY = e.touches[0].clientY;
            }, { passive: true });
            modal.addEventListener('touchend', function (e) {
                if (e.changedTouches.length !== 1) return;
                const dx = e.changedTouches[0].clientX - touchX;
                const dy = e.changedTouches[0].clientY - touchY;
                if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
            }, { passive: true });
            modal.addEventListener('wheel', function (e) {
                if (Math.abs(e.deltaX) < 24 && Math.abs(e.deltaY) < 24) return;
                e.preventDefault();
                go((e.deltaX || e.deltaY) > 0 ? 1 : -1);
            }, { passive: false });
            document.addEventListener('keydown', onKey);
            update();
        }

        function exportChatHistory() {
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.55);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s ease;';
            overlay.innerHTML = `
                <div style="background:var(--secondary-bg);border-radius:20px;padding:24px;width:88%;max-width:360px;box-shadow:0 20px 60px rgba(0,0,0,0.4);animation:modalContentSlideIn 0.3s ease forwards;">
                    <div style="font-size:15px;font-weight:700;color:var(--text-primary);margin-bottom:6px;display:flex;align-items:center;gap:8px;">
                        <i class="fas fa-file-export" style="color:var(--accent-color);font-size:14px;"></i>选择导出内容
                    </div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-bottom:16px;">勾选需要导出的数据模块</div>
                    <div style="display:flex;flex-direction:column;gap:9px;margin-bottom:20px;">
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);transition:border-color 0.2s;">
                            <input type="checkbox" id="_exp_msgs" checked style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="fas fa-comments" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>聊天记录 <span style="font-size:11px;color:var(--text-secondary);">(${messages.length} 条)</span></span>
                        </label>
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);transition:border-color 0.2s;">
                            <input type="checkbox" id="_exp_settings" checked style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="fas fa-sliders-h" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>外观与聊天设置</span>
                        </label>
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);transition:border-color 0.2s;">
                            <input type="checkbox" id="_exp_replies" style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="fas fa-reply" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>字卡回复库</span>
                        </label>
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);transition:border-color 0.2s;">
                            <input type="checkbox" id="_exp_envelope" style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="fas fa-envelope" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>信封投递</span>
                        </label>
                        <label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);transition:border-color 0.2s;">
                            <input type="checkbox" id="_exp_themes" style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="fas fa-palette" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>自定义主题配色</span>
                        </label>
                    </div>
                    <div style="display:flex;gap:10px;">
                        <button id="_exp_cancel" style="flex:1;padding:11px;border:1px solid var(--border-color);border-radius:12px;background:none;color:var(--text-secondary);font-size:13px;cursor:pointer;font-family:var(--font-family);">取消</button>
                        <button id="_exp_confirm" style="flex:2;padding:11px;border:none;border-radius:12px;background:var(--accent-color);color:#fff;font-size:13px;font-weight:600;cursor:pointer;font-family:var(--font-family);display:flex;align-items:center;justify-content:center;gap:7px;">
                            <i class="fas fa-download"></i>确认导出
                        </button>
                    </div>
                </div>`;
            document.body.appendChild(overlay);

            function closeDialog() { overlay.remove(); }
            overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
            const _expCancelBtn = document.getElementById('_exp_cancel');
            const _expConfirmBtn = document.getElementById('_exp_confirm');
            if (_expCancelBtn) _expCancelBtn.onclick = closeDialog;

            if (_expConfirmBtn) _expConfirmBtn.onclick = function() {
                const inclMsgs     = !!document.getElementById('_exp_msgs')?.checked;
                const inclSettings = !!document.getElementById('_exp_settings')?.checked;
                const inclReplies  = !!document.getElementById('_exp_replies')?.checked;
                const inclEnvelope = !!document.getElementById('_exp_envelope')?.checked;
                const inclThemes   = !!document.getElementById('_exp_themes')?.checked;

                if (!inclMsgs && !inclSettings && !inclReplies && !inclEnvelope && !inclThemes) {
                    showNotification('请至少选择一项导出内容', 'error');
                    return;
                }
                closeDialog();

                try {
                    let dgCustomData = null, dgStatusPool = null, customWeatherMap = {};
                    if (inclSettings) {
                        try { dgCustomData = JSON.parse(AppStore.getItem('dg_custom_data') || 'null'); } catch(e2) {}
                        try { dgStatusPool = JSON.parse(AppStore.getItem('dg_status_pool') || 'null'); } catch(e2) {}
                        try {
                            Object.keys(AppStore).forEach(kk => {
                                if (kk && kk.startsWith('customWeather_')) {
                                    customWeatherMap[kk] = AppStore.getItem(kk);
                                }
                            });
                        } catch(e2) {}
                    }

                    const exportObj = {
                        version: '3.1',
                        appName: 'ChatApp',
                        exportDate: new Date().toISOString(),
                        exportModules: []
                    };
                    if (inclMsgs)     {
                        // 永远省略图片字段，只导出文字等基础信息，减小体积
                        exportObj.messages = messages.map(m => {
                            const { image, ...rest } = m;
                            return rest;
                        });
                        exportObj.exportModules.push('messages');
                    }
                    if (inclSettings) {
                        exportObj.settings = settings;
                        exportObj.exportModules.push('settings');
                        exportObj.dgCustomData = dgCustomData;
                        exportObj.dgStatusPool = dgStatusPool;
                        exportObj.customWeatherMap = customWeatherMap;
                    }
                    if (inclReplies)  {
                        exportObj.customReplies = customReplies;
                        if (customEmojis && customEmojis.length > 0) exportObj.customEmojis = customEmojis;
                        exportObj.exportModules.push('customReplies');
                    }
                    if (inclEnvelope) {
                        exportObj.envelopeData = typeof envelopeData !== 'undefined' ? envelopeData : null;
                        exportObj.exportModules.push('envelopeData');
                    }
                    if (inclThemes)   {
                        exportObj.customThemes = customThemes;
                        // stickerLibrary 体积较大，这里不再随聊天备份导出
                        exportObj.exportModules.push('themes');
                    }

                    const dataStr = JSON.stringify(exportObj, null, 2);
                    const parts = exportObj.exportModules.join('+');
                    const fileName = `chat-export-${parts}-${new Date().toISOString().slice(0,10)}.json`;

                    if (navigator.share && /Mobile|Android|iPhone|iPad/.test(navigator.userAgent)) {
                        const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
                        const file = new File([blob], fileName, { type: 'application/json' });
                        if (navigator.canShare && navigator.canShare({ files: [file] })) {
                            navigator.share({ files: [file], title: 'Love 数据导出', text: `导出日期：${new Date().toLocaleDateString()}` })
                                .catch(() => fallbackExport(dataStr, fileName));
                            return;
                        }
                    }
                    fallbackExport(dataStr, fileName);
                } catch (error) {
                    console.error('导出失败:', error);
                    showNotification('导出失败，请重试', 'error');
                }
            };
        }

        function fallbackExport(dataStr, fileName) {
            fileName = fileName || `chat-backup-${SESSION_ID}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
            const dataBlob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(dataBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            showNotification('导出成功', 'success');
        }

        function importChatHistory(file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    let rawText = e.target.result;
                    if (rawText.charCodeAt(0) === 0xFEFF) rawText = rawText.slice(1);
                    let importedData = JSON.parse(rawText);

                    // 兼容全量备份格式（type:'full' 或含 indexedDB/localforage 字段）
                    // 将其转换为 importChatHistory 能识别的标准字段
                    if (importedData && typeof importedData === 'object' &&
                        (importedData.type === 'full' || importedData.indexedDB || importedData.localforage) &&
                        !importedData.messages && !importedData.settings) {

                        const idb = importedData.indexedDB || importedData.localforage || {};
                        const ls  = importedData.AppStore || {};
                        const allKv = Object.assign({}, idb, ls);

                        // 找到 sessionId（取第一个带 _chatMessages 的键前缀）
                        let detectedSid = null;
                        const appPfx = importedData.appPrefix || 'CHAT_APP_V3_';
                        for (const k of Object.keys(allKv)) {
                            if (k.indexOf('_chatMessages') !== -1 && k.startsWith(appPfx)) {
                                const after = k.slice(appPfx.length);
                                const u = after.indexOf('_');
                                if (u > 0) { detectedSid = after.slice(0, u); break; }
                            }
                        }

                        const pfxSid = detectedSid ? (appPfx + detectedSid + '_') : null;
                        const getVal = (suffix) => {
                            if (pfxSid) {
                                const v = allKv[pfxSid + suffix];
                                if (v !== undefined && v !== null) return v;
                            }
                            // 无前缀回退
                            return allKv[suffix] !== undefined ? allKv[suffix] : null;
                        };
                        const parseVal = (v) => {
                            if (v === null || v === undefined) return null;
                            if (typeof v !== 'string') return v;
                            try { return JSON.parse(v); } catch(e2) { return v; }
                        };

                        const converted = {
                            version: importedData.version || '3.1',
                            appName:  importedData.appName || 'ChatApp',
                            exportDate: importedData.exportDate || importedData.timestamp || new Date().toISOString(),
                            exportModules: []
                        };

                        const msgs = parseVal(getVal('chatMessages'));
                        if (Array.isArray(msgs)) { converted.messages = msgs; converted.exportModules.push('messages'); }

                        const chatSettings = parseVal(getVal('chatSettings'));
                        if (chatSettings && typeof chatSettings === 'object') {
                            converted.settings = chatSettings;
                            converted.exportModules.push('settings');
                        }
                        // 额外的 AppStore 设置字段
                        const dgCustomData = parseVal(ls['dg_custom_data'] !== undefined ? ls['dg_custom_data'] : null);
                        if (dgCustomData) converted.dgCustomData = dgCustomData;
                        const dgStatusPool = parseVal(ls['dg_status_pool'] !== undefined ? ls['dg_status_pool'] : null);
                        if (dgStatusPool) converted.dgStatusPool = dgStatusPool;
                        const customWeatherMap = {};
                        for (const wk of Object.keys(ls)) {
                            if (wk && wk.startsWith('customWeather_')) customWeatherMap[wk] = ls[wk];
                        }
                        if (Object.keys(customWeatherMap).length) converted.customWeatherMap = customWeatherMap;

                        const replies = parseVal(getVal('customReplies'));
                        if (Array.isArray(replies)) { converted.customReplies = replies; converted.exportModules.push('customReplies'); }

                        const emojis = parseVal(getVal('customEmojis'));
                        if (Array.isArray(emojis)) converted.customEmojis = emojis;

                        const envelope = parseVal(getVal('envelopeData'));
                        if (envelope && (Array.isArray(envelope.outbox) || Array.isArray(envelope.inbox) || Array.isArray(envelope.spacetime))) {
                            converted.envelopeData = envelope;
                            converted.exportModules.push('envelopeData');
                        }

                        const themes = parseVal(allKv[appPfx + 'customThemes'] !== undefined ? allKv[appPfx + 'customThemes'] : (ls[appPfx + 'customThemes'] || null));
                        if (themes) { converted.customThemes = themes; converted.exportModules.push('themes'); }

                        importedData = converted;
                    }

                    const hasMessages  = importedData.messages && Array.isArray(importedData.messages);
                    const hasSettings  = !!importedData.settings;
                    const hasReplies   = importedData.customReplies && Array.isArray(importedData.customReplies);
                    const hasEnvelope  = importedData.envelopeData && (Array.isArray(importedData.envelopeData.outbox) || Array.isArray(importedData.envelopeData.inbox) || Array.isArray(importedData.envelopeData.spacetime));
                    const hasThemes    = !!importedData.customThemes || !!importedData.stickerLibrary;

                    if (!hasMessages && !hasSettings && !hasReplies && !hasEnvelope && !hasThemes) {
                        throw new Error('无效的聊天记录文件（未检测到可识别的数据模块）');
                    }

                    const overlay = document.createElement('div');
                    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.55);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;animation:fadeIn 0.2s ease;';

                    const makeRow = (id, icon, label, sublabel, available, checked) => {
                        if (!available) return '';
                        return `<label style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:10px 12px;border:1px solid var(--border-color);border-radius:12px;background:var(--primary-bg);font-size:13px;color:var(--text-primary);">
                            <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} style="accent-color:var(--accent-color);width:15px;height:15px;">
                            <i class="${icon}" style="color:var(--accent-color);width:16px;text-align:center;"></i>
                            <span>${label}${sublabel ? `<span style="font-size:11px;color:var(--text-secondary);margin-left:4px;">${sublabel}</span>` : ''}</span>
                        </label>`;
                    };

                    overlay.innerHTML = `
                        <div style="background:var(--secondary-bg);border-radius:20px;padding:24px;width:88%;max-width:360px;box-shadow:0 20px 60px rgba(0,0,0,0.4);animation:modalContentSlideIn 0.3s ease forwards;">
                            <div style="font-size:15px;font-weight:700;color:var(--text-primary);margin-bottom:6px;display:flex;align-items:center;gap:8px;">
                                <i class="fas fa-file-import" style="color:var(--accent-color);font-size:14px;"></i>选择导入内容
                            </div>
                            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:16px;">文件中检测到以下数据，选择要导入的模块</div>
                            <div style="display:flex;flex-direction:column;gap:9px;margin-bottom:20px;">
                                ${makeRow('_imp_msgs', 'fas fa-comments', '聊天记录', hasMessages ? `(${importedData.messages.length} 条)` : '', hasMessages, true)}
                                ${makeRow('_imp_settings', 'fas fa-sliders-h', '外观与聊天设置', '', hasSettings, true)}
                                ${makeRow('_imp_replies', 'fas fa-reply', '字卡回复库', '', hasReplies, false)}
                                ${makeRow('_imp_envelope', 'fas fa-envelope', '信封投递', '', hasEnvelope, false)}
                                ${makeRow('_imp_themes', 'fas fa-palette', '自定义主题配色', '', hasThemes, false)}
                            </div>
                            <div style="display:flex;gap:10px;">
                                <button id="_imp_cancel" style="flex:1;padding:11px;border:1px solid var(--border-color);border-radius:12px;background:none;color:var(--text-secondary);font-size:13px;cursor:pointer;font-family:var(--font-family);">取消</button>
                                <button id="_imp_confirm" style="flex:2;padding:11px;border:none;border-radius:12px;background:var(--accent-color);color:#fff;font-size:13px;font-weight:600;cursor:pointer;font-family:var(--font-family);display:flex;align-items:center;justify-content:center;gap:7px;">
                                    <i class="fas fa-upload"></i>确认导入
                                </button>
                            </div>
                        </div>`;
                    document.body.appendChild(overlay);

                    function closeDialog() { overlay.remove(); }
                    overlay.addEventListener('click', ev => { if (ev.target === overlay) closeDialog(); });
                    const _impCancelBtn = document.getElementById('_imp_cancel');
                    const _impConfirmBtn = document.getElementById('_imp_confirm');
                    if (_impCancelBtn) _impCancelBtn.onclick = closeDialog;

                    if (_impConfirmBtn) _impConfirmBtn.onclick = function() {
                        const doMsgs     = hasMessages  && !!document.getElementById('_imp_msgs')?.checked;
                        const doSettings = hasSettings  && !!document.getElementById('_imp_settings')?.checked;
                        const doReplies  = hasReplies   && !!document.getElementById('_imp_replies')?.checked;
                        const doEnvelope = hasEnvelope  && !!document.getElementById('_imp_envelope')?.checked;
                        const doThemes   = hasThemes    && !!document.getElementById('_imp_themes')?.checked;

                        if (!doMsgs && !doSettings && !doReplies && !doEnvelope && !doThemes) {
                            showNotification('请至少选择一项导入内容', 'error');
                            return;
                        }

                        if (doMsgs && messages.length > 0 && !confirm('导入将覆盖当前会话的聊天记录，确定继续吗？')) return;
                        closeDialog();

                        if (doMsgs) {
                            messages = importedData.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp) }));
                        }
                        if (doSettings) {
                            if (importedData.settings) {
                                Object.assign(settings, importedData.settings);
                                try {
                                    if (settings.customFontUrl) applyCustomFont(settings.customFontUrl);
                                    if (settings.customBubbleCss) applyCustomBubbleCss(settings.customBubbleCss);
                                    if (settings.customChatUiCss && window.applyCustomChatUiCss) { try { window.applyCustomChatUiCss(settings.customChatUiCss); } catch (e) {} }
                                    if (settings.customGlobalCss) applyGlobalThemeCss(settings.customGlobalCss);
                                } catch(e2) { console.warn('导入后样式应用失败', e2); }
                            }
                            if (importedData.dgCustomData) { try { AppStore.setItem('dg_custom_data', JSON.stringify(importedData.dgCustomData)); } catch(e2) {} }
                            if (importedData.dgStatusPool) { try { AppStore.setItem('dg_status_pool', JSON.stringify(importedData.dgStatusPool)); } catch(e2) {} }
                            if (importedData.customWeatherMap) { try { Object.keys(importedData.customWeatherMap).forEach(wk => AppStore.setItem(wk, importedData.customWeatherMap[wk])); } catch(e2) {} }
                        }
                        if (doReplies  && importedData.customReplies)  customReplies  = importedData.customReplies;
                        if (doReplies  && importedData.customEmojis && Array.isArray(importedData.customEmojis)) customEmojis = importedData.customEmojis;
                        if (doEnvelope && importedData.envelopeData) {
                            if (typeof envelopeData !== 'undefined') {
                                if (importedData.envelopeData.outbox) envelopeData.outbox = importedData.envelopeData.outbox;
                                if (importedData.envelopeData.inbox) envelopeData.inbox = importedData.envelopeData.inbox;
                                if (importedData.envelopeData.spacetime) envelopeData.spacetime = importedData.envelopeData.spacetime;
                                if (typeof saveEnvelopeData === 'function') saveEnvelopeData();
                            }
                        }
                        if (doThemes   && importedData.customThemes)    customThemes   = importedData.customThemes;
                        if (doThemes   && importedData.stickerLibrary)  stickerLibrary = importedData.stickerLibrary;

                        saveData();
                        if (doMsgs && typeof renderMessages === 'function') renderMessages();
                        if (typeof applySettings === 'function') applySettings();
                        updateUI();
                        const count = doMsgs ? `${messages.length} 条消息` : '所选数据';
                        showNotification(`成功导入${count}`, 'success');
                    };
                } catch (error) {
                    console.error('导入失败:', error);
                    showNotification('文件格式错误或已损坏', 'error');
                }
            };
            reader.onerror = () => showNotification('文件读取失败', 'error');
            reader.readAsText(file);
        }

        // ── 对方状态更新核心逻辑（提取为独立函数，供定时触发和 /测试状态更新 指令共用）──
        window._triggerStatusChange = function() {
            let newStatus = null;

            const groups = window.customStatusGroups || [];
            const allStatuses = (typeof customStatuses !== 'undefined' ? customStatuses : []) || [];

            // 只保留「启用」且「有内容」的分组，内容必须也在 allStatuses 里存在
            const enabledGroups = groups.filter(function(g) {
                return !g.disabled && Array.isArray(g.items) && g.items.length > 0;
            });

            // 收集所有在分组内的状态文本
            const groupedItems = new Set();
            enabledGroups.forEach(function(g) { g.items.forEach(function(t) { groupedItems.add(t); }); });

            // 未分组的状态
            const ungroupedStatuses = allStatuses.filter(function(t) { return !groupedItems.has(t); });

            if (enabledGroups.length > 0) {
                // 有启用分组时：随机选一个分组 → 从该分组随机选一条状态
                const pickedGroup = enabledGroups[Math.floor(Math.random() * enabledGroups.length)];
                const groupPool = pickedGroup.items.filter(function(t) { return allStatuses.includes(t); });
                if (groupPool.length > 0) {
                    newStatus = groupPool[Math.floor(Math.random() * groupPool.length)];
                }
            }

            // 分组里没找到内容时，退回到：未分组状态 → 全部 customStatuses → 内置 PARTNER_STATUSES
            if (!newStatus && ungroupedStatuses.length > 0) {
                newStatus = ungroupedStatuses[Math.floor(Math.random() * ungroupedStatuses.length)];
            }
            if (!newStatus && allStatuses.length > 0) {
                newStatus = allStatuses[Math.floor(Math.random() * allStatuses.length)];
            }
            if (!newStatus && CONSTANTS.PARTNER_STATUSES && CONSTANTS.PARTNER_STATUSES.length > 0) {
                newStatus = getRandomItem(CONSTANTS.PARTNER_STATUSES);
            }
            if (!newStatus) {
                if (typeof showNotification === 'function') showNotification('状态库为空，请先添加内容', 'warning', 2500);
                return;
            }

            settings.partnerStatus = newStatus;
            settings.lastStatusChange = Date.now();
            settings.nextStatusChange = 1 + Math.random() * 7;
            DOMElements.partner.status.textContent = newStatus;
            throttledSaveData();
        };

        const checkStatusChange = () => {
            if ((Date.now() - settings.lastStatusChange) / 36e5 >= settings.nextStatusChange) {
                window._triggerStatusChange();
            }
        };



        function getStorageKey(baseKey) {
            if (!SESSION_ID) {
                console.error('[getStorageKey] SESSION_ID 尚未初始化，拒绝生成存储键:', baseKey);
                throw new Error('SESSION_ID 未初始化，存储操作已中止');
            }
            return `${APP_PREFIX}${SESSION_ID}_${baseKey}`;
        }

        async function migrateData() {
            const isMigrated = await localforage.getItem(APP_PREFIX + 'MIGRATION_V2_DONE');
            if (isMigrated) return;

            try {
                const keys = Object.keys(AppStore);
                for (const key of keys) {
                    if (key.startsWith(APP_PREFIX)) {
                        try {
                            const val = AppStore.getItem(key);
                            if (val) {
                                let dataToStore = val;
                                try {
                                    if (val.startsWith('{') || val.startsWith('[')) {
                                        dataToStore = JSON.parse(val);
                                    }
                                } catch (e) {
                                    console.warn(`迁移期间解析数据失败: ${key}，将作为原始字符串存储。`, e);
                                }
                                await localforage.setItem(key, dataToStore);
                            }
                        } catch (e) {
                            console.error(`迁移键值 ${key} 时发生错误，已跳过。`, e);
                        }
                    }
                }
                
                await localforage.setItem(APP_PREFIX + 'MIGRATION_V2_DONE', 'true');
            } catch (e) {
                console.error("数据迁移过程中发生严重错误:", e);
                showNotification('数据迁移失败，部分旧数据可能丢失', 'error');
            }
        }

window.initializeSession = async function() {
    await migrateData();

    const sessionsData = await localforage.getItem(`${APP_PREFIX}sessionList`);
    sessionList = sessionsData || [];
    window.sessionList = sessionList; // 暴露到 window，供其他模块使用

    const hash = window.location.hash.substring(1);
    if (hash && sessionList.some(s => s.id === hash)) {
        SESSION_ID = hash;
        window.SESSION_ID = SESSION_ID;
    } else if (sessionList.length > 0) {
        const lastId = await localforage.getItem(`${APP_PREFIX}lastSessionId`);
        SESSION_ID = lastId && sessionList.some(s => s.id === lastId) ? lastId : sessionList[0].id;
        window.SESSION_ID = SESSION_ID;
    } else {
        SESSION_ID = await createNewSession(false);
        window.SESSION_ID = SESSION_ID;
    }

    await localforage.setItem(`${APP_PREFIX}lastSessionId`, SESSION_ID);
}

document.addEventListener('DOMContentLoaded', function() {
    const chatArea = document.querySelector('.main-chat-area');
    const historyLoader = document.getElementById('history-loader');
    
    if (chatArea && historyLoader && typeof IntersectionObserver !== 'undefined') {
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && messages.length > displayedMessageCount) {
                loadMoreHistory();
            }
        }, {
            root: chatArea,
            rootMargin: '200px 0px 0px 0px',
            threshold: 0.01
        });
        observer.observe(historyLoader);
    }
});
