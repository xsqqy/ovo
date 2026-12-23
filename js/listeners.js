function setupEventListeners() {
    try {
        initCoreListeners();
        initModalListeners();
        initChatActionListeners();
        initHeaderAndSettingsListeners();
        initDataManagementListeners();
        initNewFeatureListeners();
        setupTutorialListeners();
        initMoodListeners();
        initDecisionModule(); 
        initThemeEditor(); 
        initThemeSchemes();
        if (typeof window.initMoyu === 'function') window.initMoyu();
        
        initComboMenu(); 
        
    } catch (e) {
        console.error("事件绑定过程中发生错误:", e);
    }
}

function initChatActionListeners() {
            DOMElements.chatContainer.addEventListener('click', (e) => {

                if (isBatchFavoriteMode) {
                    const wrapper = e.target.closest('.message-wrapper');
                    if (wrapper && !e.target.closest('.message-meta-actions')) {
                        const messageId = Number(wrapper.dataset.id);
                        const index = selectedMessages.indexOf(messageId);

                        if (index > -1) {
                            selectedMessages.splice(index, 1);
                            wrapper.classList.remove('selected');
                        } else {
                            selectedMessages.push(messageId);
                            wrapper.classList.add('selected');
                        }

                        const confirmBtn = document.getElementById('confirm-batch-favorite');
                        if (confirmBtn) {
                            confirmBtn.textContent = `确认收藏 (${selectedMessages.length})`;
                        }
                        return;
                    }
                }

                const favoriteBtn = e.target.closest('.favorite-action-btn'); 
                if (favoriteBtn) {
                    const wrapper = e.target.closest('.message-wrapper');
                    const messageId = Number(wrapper.dataset.id);
                    const message = messages.find(m => m.id === messageId);
                    
                    if (message) {
                        message.favorited = !message.favorited;
                        
                        showNotification(message.favorited ? '已收藏': '已取消收藏', 'success', 1500);
                        playSound('favorite');
                        
                        throttledSaveData();
                        
                        renderMessages(true);
                    }
                    return;
                }

                const target = e.target.closest('.meta-action-btn');
                if (!target) return;
                
                const wrapper = e.target.closest('.message-wrapper');
                if (!wrapper) return; 
                
                const messageId = Number(wrapper.dataset.id);
                const message = messages.find(m => m.id === messageId);
                if (!message) return;

if (target.classList.contains('delete-btn')) {
    if (confirm('确定要删除这条消息吗？')) {
        const index = messages.findIndex(m => m.id === messageId);
        if (index > -1) {
            const savedScrollTop = DOMElements.chatContainer.scrollTop;
            messages.splice(index, 1); 
            throttledSaveData(); 
            renderMessages(true);
            requestAnimationFrame(() => {
                DOMElements.chatContainer.scrollTop = savedScrollTop;
            });
            showNotification('消息已删除', 'success');
        }
    }
    return;
}
                if (target.classList.contains('recall-btn')) {
                    // v98：2 分钟内可撤回，超时不可撤回
                    if (message.timestamp) {
                        var elapsed = Date.now() - new Date(message.timestamp).getTime();
                        if (elapsed > 2 * 60 * 1000) {
                            showNotification('超过2分钟，无法撤回', 'info', 2000);
                            return;
                        }
                    }
                    // 撤回：将消息内容放入输入框，然后删除消息
                    if (message.text) {
                        DOMElements.messageInput.value = message.text;
                        DOMElements.messageInput.focus();
                    }
                    var idx = messages.findIndex(m => m.id === messageId);
                    if (idx > -1) {
                        var savedScrollTop = DOMElements.chatContainer.scrollTop;
                        messages.splice(idx, 1);
                        throttledSaveData();
                        renderMessages(true);
                        requestAnimationFrame(() => {
                            DOMElements.chatContainer.scrollTop = savedScrollTop;
                        });
                        showNotification('消息已撤回', 'success');
                    }
                    return;
                }
                if (target.classList.contains('edit-btn')) {
                    /* v98：2 分钟内可编辑，超时不可编辑 */
                    if (message.timestamp) {
                        var eElapsed = Date.now() - new Date(message.timestamp).getTime();
                        if (eElapsed > 2 * 60 * 1000) {
                            showNotification('超过2分钟，无法编辑', 'info', 2000);
                            return;
                        }
                    }
                    if (typeof window.openMessageEditModal === 'function') window.openMessageEditModal(messageId);
                    return;
                }
                if (target.classList.contains('mention-btn')) {                    // @对方：在输入框插入 @昵称
                    // 群聊模式下使用群成员角色名
                    var grpMem = (typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(messageId) : null;
                    var mentionName = grpMem ? (grpMem.name || '对方').trim() : (settings.partnerName || '对方').trim();
                    var mentionInput = DOMElements.messageInput;
                    if (mentionInput) {
                        var mStart = mentionInput.selectionStart;
                        var mEnd = mentionInput.selectionEnd;
                        var mBefore = mentionInput.value.substring(0, mStart);
                        var mAfter = mentionInput.value.substring(mEnd);
                        mentionInput.value = mBefore + '@' + mentionName + ' ' + mAfter;
                        mentionInput.focus();
                        var mNewPos = mStart + mentionName.length + 2;
                        mentionInput.setSelectionRange(mNewPos, mNewPos);
                        mentionInput.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    return;
                }
                if (target.classList.contains('reply-btn')) {
                    var quotedMember = (typeof getGroupMemberForMessage === 'function') ? getGroupMemberForMessage(message.id) : null;
                    var quotedSenderName = message.sender === 'user'
                        ? ((typeof settings !== 'undefined' && settings.myName) ? settings.myName : '我')
                        : ((quotedMember && quotedMember.name) ? quotedMember.name : ((typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '对方'));
                    currentReplyTo = {
                        id: message.id,
                        sender: message.sender,
                        senderName: quotedSenderName,
                        text: message.text,
                        image: message.image || null,
                        type: message.type || 'normal'
                    };
                    updateReplyPreview();
                    DOMElements.messageInput.focus();
                    const targetMessageElement = DOMElements.chatContainer.querySelector(`[data-id="${message.id}"]`);
                    if (targetMessageElement) targetMessageElement.scrollIntoView({
                        behavior: 'smooth', block: 'center'
                    });
                    return;
                } 
                throttledSaveData();
            });

            DOMElements.batchPreview.addEventListener('click', (e) => {
                const removeBtn = e.target.closest('.batch-preview-remove');
                if (removeBtn) {
                    const index = removeBtn.closest('.batch-preview-item').dataset.index;
                    batchMessages.splice(index, 1); updateBatchPreview();
                    return;
                }
                const editBtn = e.target.closest('.batch-preview-edit');
                if (editBtn) {
                    const item = editBtn.closest('.batch-preview-item');
                    const index = parseInt(item.dataset.index);
                    const msg = batchMessages[index];
                    if (!msg || msg.image) return;
                    const newText = prompt('编辑内容：', msg.text);
                    if (newText !== null) {
                        batchMessages[index].text = newText.trim();
                        updateBatchPreview();
                    }
                    return;
                }
                const sendBtn = e.target.closest('.batch-send-btn');
                if (sendBtn && !sendBtn.disabled) sendBatchMessages();
                if (e.target.matches('.batch-cancel-btn')) {
                    isBatchMode = false; DOMElements.batchBtn.classList.remove('active');
                    DOMElements.batchPreview.style.display = 'none';
                    DOMElements.messageInput.placeholder = '메시지를 보내주세요';
                    batchMessages = [];
                }
            });
        }

        function initModalListeners() {
            const modals = document.querySelectorAll('.modal');
            modals.forEach(modal => {
                const cancelBtns = modal.querySelectorAll('.modal-buttons .modal-btn-secondary');
                cancelBtns.forEach(cancelBtn => {
                    if (!cancelBtn.getAttribute('onclick') && !cancelBtn.dataset.noAutoClose) {
                        cancelBtn.addEventListener('click', () => hideModal(modal));
                    }
                });
            });

            const closeChatBtn = document.getElementById('close-chat');
            if (closeChatBtn) {
                closeChatBtn.addEventListener('click', () => {
                    hideModal(DOMElements.chatModal.modal);
                });
            }

            const closeDataBtn = document.getElementById('close-data');
            if (closeDataBtn) {
                closeDataBtn.addEventListener('click', () => {
                    hideModal(DOMElements.dataModal.modal);
                });
            }

            DOMElements.editModal.input.addEventListener('input', () => {
                DOMElements.editModal.save.disabled = !DOMElements.editModal.input.value.trim();
            });
            DOMElements.pokeModal.save.addEventListener('click', () => {
                let pokeText = DOMElements.pokeModal.input.value.trim() || `${settings.myName} 拍了拍 ${settings.partnerName}`;
                if (typeof window._sanitizePokeTextForDisplay === 'function') {
                    pokeText = window._sanitizePokeTextForDisplay(pokeText);
                }
                const pokeSaveChecked = document.getElementById('poke-save-to-library');
                const shouldSaveToLibrary = pokeSaveChecked ? !!pokeSaveChecked.checked : false;
                addMessage({
                    id: Date.now(), text: _formatPokeText(pokeText), timestamp: new Date(), type: 'system'
                });
                if (typeof playSound === 'function') playSound('poke');

                if (shouldSaveToLibrary) {
                    try {
                        // 保存到表情快捷栏独立的 myPokes 库，不再同步到氛围感拍一拍
                        if (!Array.isArray(myPokes)) myPokes = [];
                        const exists = myPokes.some(r => String(r) === String(pokeText));
                        if (!exists) {
                            myPokes.unshift(pokeText);
                            if (typeof throttledSaveData === 'function') throttledSaveData();
                            if (typeof showNotification === 'function') showNotification('✓ 已保存到快捷栏', 'success');
                        } else {
                            if (typeof showNotification === 'function') showNotification('该拍一拍已存在', 'info');
                        }
                    } catch (e) {
                        console.warn('拍一拍保存到快捷栏失败:', e);
                        if (typeof showNotification === 'function') showNotification('保存失败', 'error');
                    }
                }
                hideModal(DOMElements.pokeModal.modal);
                DOMElements.pokeModal.input.value = '';
                const delayRange = settings.replyDelayMax - settings.replyDelayMin;
                const randomDelay = settings.replyDelayMin + Math.random() * delayRange;
                setTimeout(simulateReply, randomDelay);
            });


            DOMElements.cancelCoinResult.addEventListener('click', () => {
                DOMElements.coinTossOverlay.classList.remove('visible', 'finished');
                lastCoinResult = null;
            });


            DOMElements.sendCoinResult.addEventListener('click', () => {
                if (lastCoinResult) {
                    sendMessage(`🎲 抛硬币结果：${lastCoinResult}`, 'normal');
                    DOMElements.coinTossOverlay.classList.remove('visible', 'finished');
                    lastCoinResult = null;
                }
            });


            const retryBtn = document.getElementById('retry-coin-toss');

            if (retryBtn) {
                retryBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();

                    startCoinFlipAnimation();
                });
            }
        }


        function initHeaderAndSettingsListeners() {

            const openNameModal = (isPartner) => {
                const modal = DOMElements.editModal;
                showModal(modal.modal, modal.input);
                modal.title.textContent = `修改${isPartner ? (settings.partnerName || '对方'): '我'}的昵称`;
                modal.input.value = isPartner ? settings.partnerName: settings.myName;
                modal.save.disabled = !modal.input.value.trim();
                modal.save.onclick = () => {
                    const newName = modal.input.value.trim();
                    if (newName) {
                        isPartner ? settings.partnerName = newName: settings.myName = newName;
                        throttledSaveData();
                        updateUI();
                        showNotification('昵称已更新', 'success');

                        // 同步更新 Home 界面的昵称显示
                        if (typeof window.updateHomeNicknames === 'function') {
                            window.updateHomeNicknames();
                        }
                    }
                    hideModal(modal.modal);
                };
            };

            const openAvatarModal = (isPartner) => {
                const modal = DOMElements.avatarModal;

                modal.modal.querySelector('.modal-content').innerHTML = `
            <div class="modal-title"><i class="fas fa-portrait"></i><span>上传${isPartner ? '对方': '我'}的头像</span></div>
            <div style="margin-bottom: 16px;">
            <div style="display: flex; gap: 10px; margin-bottom: 10px;">
            <button class="modal-btn modal-btn-secondary" id="upload-file-btn" style="flex: 1;">选择文件</button>
            <button class="modal-btn modal-btn-secondary" id="paste-url-btn" style="flex: 1;">粘贴URL</button>
            </div>
            <input type="file" class="modal-input" id="avatar-file-input" accept="image/*" style="display: none;">
            <input type="text" class="modal-input" id="avatar-url-input" placeholder="输入图片URL地址" style="display: none;">
            <div id="avatar-preview" style="text-align: center; margin-top: 10px; display: none;">
            <img id="preview-image" style="max-width: 100px; max-height: 100px; border-radius: 50%; border: 2px solid var(--border-color);">
            </div>
            </div>
            <div class="modal-buttons">
            <button class="modal-btn modal-btn-secondary" id="cancel-avatar">取消</button>
            <button class="modal-btn modal-btn-primary" id="save-avatar" disabled>保存</button>
            </div>
            `;

                showModal(modal.modal);

                const fileInput = document.getElementById('avatar-file-input');
                const urlInput = document.getElementById('avatar-url-input');
                const uploadBtn = document.getElementById('upload-file-btn');
                const pasteUrlBtn = document.getElementById('paste-url-btn');
                const previewDiv = document.getElementById('avatar-preview');
                const previewImg = document.getElementById('preview-image');
                const saveBtn = document.getElementById('save-avatar');
                const cancelBtn = document.getElementById('cancel-avatar');

                let currentAvatarData = null;


                uploadBtn.addEventListener('click', () => {
                    fileInput.click();
                    urlInput.style.display = 'none';
                    uploadBtn.classList.add('active');
                    pasteUrlBtn.classList.remove('active');
                });


                pasteUrlBtn.addEventListener('click', () => {
                    urlInput.style.display = 'block';
                    fileInput.style.display = 'none';
                    pasteUrlBtn.classList.add('active');
                    uploadBtn.classList.remove('active');
                    urlInput.focus();
                });


fileInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        if (file.size > MAX_AVATAR_SIZE) {
            showNotification('头像图片不能超过2MB', 'error');
            return;
        }

        showNotification('正在裁剪处理...', 'info', 1000);
        
        cropImageToSquare(file, 300).then(base64Data => {
            currentAvatarData = base64Data;
            previewImg.src = currentAvatarData;
            previewDiv.style.display = 'block';
            saveBtn.disabled = false;
        }).catch(err => {
            console.error(err);
            showNotification('图片处理失败', 'error');
        });
    }
});


                urlInput.addEventListener('input',
                    function() {
                        const url = urlInput.value.trim();
                        if (url) {

                            if (/^(https?:\/\/.*\.(?:png|jpg|jpeg|gif|webp))$/i.test(url)) {
                                previewImg.src = url;
                                previewDiv.style.display = 'block';
                                currentAvatarData = url;
                                saveBtn.disabled = false;


                                const img = new Image();
                                img.onload = function() {

                                    previewImg.src = url;
                                };
                                img.onerror = function() {
                                    showNotification('图片URL无效或无法访问', 'error');
                                    saveBtn.disabled = true;
                                };
                                img.src = url;
                            } else {
                                saveBtn.disabled = true;
                            }
                        } else {
                            saveBtn.disabled = true;
                            previewDiv.style.display = 'none';
                        }
                    });


                saveBtn.addEventListener('click',
                    () => {
                        if (currentAvatarData) {
                            updateAvatar(isPartner ? DOMElements.partner.avatar: DOMElements.me.avatar, currentAvatarData);
                            throttledSaveData();
                            showNotification('头像已更新', 'success');
                            hideModal(modal.modal);

                            // 同步更新 Home 界面的头像（仅在头像绑定开启时）
                            if (typeof window._getAvatarSyncEnabled === 'function' && window._getAvatarSyncEnabled() && typeof window.updateHomeAvatar === 'function') {
                                window.updateHomeAvatar(isPartner ? 'partner' : 'me', currentAvatarData);
                            }
                        }
                    });


                cancelBtn.addEventListener('click',
                    () => {
                        hideModal(modal.modal);
                    });
            };

            DOMElements.partner.name.addEventListener('click', () => openNameModal(true));
            DOMElements.me.name.addEventListener('click', () => openNameModal(false));
            DOMElements.partner.avatar.addEventListener('click', () => openAvatarModal(true));
            DOMElements.me.avatar.addEventListener('click', () => openAvatarModal(false));

            DOMElements.me.statusContainer.addEventListener('click', () => {
                const statusTextElement = DOMElements.me.statusText; const statusContainer = DOMElements.me.statusContainer;
                if (statusContainer.querySelector('input')) return;
                const input = document.createElement('input'); input.type = 'text'; input.id = 'my-status-input'; input.value = statusTextElement.textContent;
                const saveStatus = () => {
                    const newStatus = input.value.trim();
                    if (newStatus) {
                        settings.myStatus = newStatus; showNotification('状态已更新', 'success');
                    } else {
                        settings.myStatus = "在线";
                    }
                    statusTextElement.textContent = settings.myStatus;
                    statusContainer.innerHTML = '';
                    statusContainer.appendChild(statusTextElement);
                    throttledSaveData();
                };
                input.addEventListener('blur', saveStatus);
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') input.blur();
                });
                statusContainer.innerHTML = ''; statusContainer.appendChild(input); input.focus();
            });

            DOMElements.themeToggle.addEventListener('click', () => {
                settings.isDarkMode = !settings.isDarkMode; throttledSaveData(); updateUI(); showNotification(`已切换到${settings.isDarkMode ? '夜': '昼'}模式`,
                    'success');
            });
            DOMElements.settingsModal.settingsBtn.addEventListener('click', () => {
                showModal(DOMElements.settingsModal.modal);
            });
            // 群聊设置按钮已合并到会话管理中


window.setReadReceiptStyle = function(style) {
    settings.readReceiptStyle = style;
    throttledSaveData();
    const iconBtn = document.getElementById('rr-style-icon');
    const textBtn = document.getElementById('rr-style-text');
    if (iconBtn) { iconBtn.className = style === 'icon' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary'; iconBtn.style.cssText = 'padding:5px 12px;font-size:12px;'; }
    if (textBtn) { textBtn.className = style === 'text' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary'; textBtn.style.cssText = 'padding:5px 12px;font-size:12px;'; }
    renderMessages();
    showNotification('已读回执样式已更新', 'success');
};

/* v93：聊天设置的「状态同步」抽成独立函数。
   以前只有「设置 → 聊天设置」这一条路会同步；从首页底栏点「聊天设置」直接开弹窗，
   开关停在 HTML 初始值、回复速度显示 NaNs、滑块 min 被写成 undefined。 */
window.syncChatSettingsUI = function() {
    if (!settings || typeof settings !== 'object') return;
    const toggleSyncMap = {
        '#pinyin-card-toggle': { prop: 'pinyinCardEnabled', name: '拼字卡' },
        '#reply-toggle': { prop: 'replyEnabled', name: '引用回复' },
        '#sound-toggle': { prop: 'soundEnabled', name: '音效' },
        '#read-receipts-toggle': { prop: 'readReceiptsEnabled', name: '已读回执' },
        '#read-no-reply-toggle': { prop: 'allowReadNoReply', name: '已读不回' },
        '#emoji-mix-toggle': { prop: 'emojiMixEnabled', name: '表情消息' },
        '#kaomoji-mix-toggle': { prop: 'kaomojiMixEnabled', name: '颜文字混入' },
        '#enter-key-send-toggle': { prop: 'enterKeySendEnabled', name: '回车键发送' }
    };
    for (const [selector, { prop }] of Object.entries(toggleSyncMap)) {
        const el = document.querySelector(selector);
        const val = (prop === 'emojiMixEnabled' || prop === 'kaomojiMixEnabled') ? (settings[prop] !== false) : !!settings[prop];
        if (el) el.classList.toggle('active', val);
    }
    /* v143：对方撤回概率回填 */
    const recallChance = Math.max(0, Math.min(100, Number(settings.partnerRecallChance) || 0));
    const recallSlider = document.getElementById('partner-recall-chance');
    const recallValue = document.getElementById('partner-recall-chance-value');
    if (recallSlider) recallSlider.value = recallChance;
    if (recallValue) recallValue.textContent = Math.round(recallChance) + '%';
    const svSlider = document.getElementById('sound-volume-slider');
    const svVal = document.getElementById('sound-volume-value');
    if (svSlider) { svSlider.value = Math.round((settings.soundVolume || 0.15) * 100); if (svVal) svVal.textContent = svSlider.value + '%'; }
    const legacyCustom = (settings.customSoundUrl || '').trim();

    const setSelect = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || 'tone_low';
    };
    const setInput = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
    };
    // 音频自定义值显示：base64 数据只显示友好文字
    const setSoundUrlInput = (id, val) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (val && val.startsWith('data:audio')) {
            el.value = '[本地文件（已上传）]';
        } else {
            el.value = val || '';
        }
    };

    setSelect('sound-my-send-preset', settings.mySendSoundPreset || 'tone_low');
    setSoundUrlInput('sound-my-send-custom-url', (settings.mySendCustomSoundUrl || '').trim() || legacyCustom);

    setSelect('sound-partner-message-preset', settings.partnerMessageSoundPreset || 'tone_low');
    setSoundUrlInput('sound-partner-message-custom-url', (settings.partnerMessageCustomSoundUrl || '').trim() || legacyCustom);

    setSelect('sound-my-poke-preset', settings.myPokeSoundPreset || 'tone_low');
    setSoundUrlInput('sound-my-poke-custom-url', (settings.myPokeCustomSoundUrl || '').trim() || legacyCustom);

    setSelect('sound-partner-poke-preset', settings.partnerPokeSoundPreset || 'tone_low');
    setSoundUrlInput('sound-partner-poke-custom-url', (settings.partnerPokeCustomSoundUrl || '').trim() || legacyCustom);
    document.querySelectorAll('.time-fmt-opt').forEach(opt => {
        opt.classList.toggle('active', opt.dataset.fmt === (settings.timeFormat || 'HH:mm'));
    });
    const autoToggle = document.getElementById('auto-send-toggle');
    if (autoToggle) autoToggle.classList.toggle('active', !!settings.autoSendEnabled);
    updateAutoSendUI();
    updateDelayUI();
    try { if (window.__paintReplyPacing) window.__paintReplyPacing(); } catch (e) {}
    const immToggle = document.getElementById('immersive-toggle');
    if (immToggle) immToggle.classList.toggle('active', document.body.classList.contains('immersive-mode'));
    // 同步信封相关开关
    const envAutoToggle = document.getElementById('envelope-auto-send-toggle');
    if (envAutoToggle) envAutoToggle.classList.toggle('active', !!settings.envelopeAutoSendEnabled);
    const envCustomToggle = document.getElementById('envelope-custom-rule-toggle');
    if (envCustomToggle) envCustomToggle.classList.toggle('active', !!settings.envelopeCustomRuleEnabled);
    if (typeof updateEnvelopeSettingsUI === 'function') updateEnvelopeSettingsUI();
    // 同步摸鱼显示详情开关
    const moyuDetailToggle = document.getElementById('moyu-show-detail-toggle');
    if (moyuDetailToggle) moyuDetailToggle.classList.toggle('active', !!settings.moyuShowDetail);
    // 同步底部栏收纳开关
    const collapseToggle = document.getElementById('bottom-collapse-cs-toggle');
    if (collapseToggle) collapseToggle.classList.toggle('active', !!settings.bottomCollapseMode);
    // 同步摸鱼自动生成开关
    const moyuAutoToggle = document.getElementById('moyu-auto-generate-toggle');
    if (moyuAutoToggle) moyuAutoToggle.classList.toggle('active', !!settings.moyuAutoGenerateEnabled);
    if (typeof updateMoyuAutoGenerateUI === 'function') updateMoyuAutoGenerateUI();
    const rrStyle = settings.readReceiptStyle || 'icon';
    const rrIconBtn = document.getElementById('rr-style-icon');
    const rrTextBtn = document.getElementById('rr-style-text');
    if (rrIconBtn) { rrIconBtn.className = rrStyle === 'icon' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary'; rrIconBtn.style.cssText = 'padding:5px 12px;font-size:12px;'; }
    if (rrTextBtn) { rrTextBtn.className = rrStyle === 'text' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary'; rrTextBtn.style.cssText = 'padding:5px 12px;font-size:12px;'; }
    if (typeof updatePinyinCardUI === 'function') { try { updatePinyinCardUI(); } catch (e) {} }
    /* v95：分侧气泡大小滑块回填 */
    try { if (window.OvoBubbleStyle && window.OvoBubbleStyle.paintSideSize) window.OvoBubbleStyle.paintSideSize(); } catch (e) {}
    /* v97：回复条数 / 各功能概率滑块回填 */
    try { if (window.__ovoPaintReplyCount) window.__ovoPaintReplyCount(); } catch (e) {}
    try { if (window.__ovoPaintChances) window.__ovoPaintChances(); } catch (e) {}
};

/* 打开聊天设置页：无论从设置里进还是从首页底栏进，都先同步一遍 UI */
window.openChatSettingsPage = function(fromSettings) {
    if (fromSettings) hideModal(DOMElements.settingsModal.modal);
    window.syncChatSettingsUI();
    showModal(DOMElements.chatModal.modal);
    try { if (typeof setupAvatarFrameSettings === 'function') setupAvatarFrameSettings(); } catch (e) {}
};
const _chatSettingsEl = document.getElementById('chat-settings');
if (_chatSettingsEl) _chatSettingsEl.addEventListener('click', () => window.openChatSettingsPage(true));
            const _advancedEl = document.getElementById('advanced-settings');
            if (_advancedEl) _advancedEl.addEventListener('click', () => {
                hideModal(DOMElements.settingsModal.modal);
                showModal(DOMElements.advancedModal.modal);
            });

            const _dataSettingsEl = document.getElementById('data-settings');
            if (_dataSettingsEl) _dataSettingsEl.addEventListener('click', () => {
                hideModal(DOMElements.settingsModal.modal);
                showModal(DOMElements.dataModal.modal);
                (async function calcDmStorage() {
                    try {
                        let total = 0, msgsSize = 0, settingsSize = 0, mediaSize = 0;
                        const keys = await localforage.keys();
                        for (const k of keys) {
                            const raw = await localforage.getItem(k);
                            const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
                            const bytes = new Blob([str]).size;
                            total += bytes;
                            if (/messages|msgs/i.test(k)) msgsSize += bytes;
                            else if (/avatar|image|photo|bg|background|wallpaper/i.test(k)) mediaSize += bytes;
                            else settingsSize += bytes;
                        }
                        const fmt = b => b > 1048576 ? (b/1048576).toFixed(1)+'MB' : b > 1024 ? (b/1024).toFixed(0)+'KB' : b+'B';
                        const MAX = 5 * 1024 * 1024;
                        const pct = Math.min(100, Math.round(total / MAX * 100));
                        const barEl = document.getElementById('dm-storage-bar');
                        const totalEl = document.getElementById('dm-storage-total');
                        if (barEl) barEl.style.width = pct + '%';
                        if (totalEl) totalEl.textContent = fmt(total);
                        const msgsEl = document.getElementById('dm-stat-msgs');
                        const setEl = document.getElementById('dm-stat-settings');
                        const medEl = document.getElementById('dm-stat-media');
                        if (msgsEl) msgsEl.textContent = fmt(msgsSize);
                        if (setEl) setEl.textContent = fmt(settingsSize);
                        if (medEl) medEl.textContent = fmt(mediaSize);
                    } catch(e) {
                        const totalEl = document.getElementById('dm-storage-total');
                        if (totalEl) totalEl.textContent = '无法读取';
                    }
                })();
            });
            const exportChatBtnDm = document.getElementById('export-chat-btn');
            const importChatBtnDm = document.getElementById('import-chat-btn');
            if (exportChatBtnDm) {
                exportChatBtnDm.addEventListener('click', () => {
                    if (typeof exportChatHistory === 'function') exportChatHistory();
                    else showNotification('功能暂不可用', 'error');
                });
            }
            if (importChatBtnDm) {
                importChatBtnDm.addEventListener('click', () => {
                    const inp = document.createElement('input');
                    inp.type = 'file'; inp.accept = '.json';
                    inp.onchange = e => { if (e.target.files[0] && typeof importChatHistory === 'function') importChatHistory(e.target.files[0]); };
                    inp.click();
                });
            }


            document.querySelectorAll('.theme-color-btn').forEach(btn => {
                btn.addEventListener('click',
                    () => {
                        settings.colorTheme = btn.dataset.theme;
                        throttledSaveData();
                        updateUI();
                        showNotification(`主题颜色已切换`, 'success');
                    });
            });


            document.querySelectorAll('[data-bubble-style]').forEach(item => {
                item.addEventListener('click',
                    () => {
                        settings.bubbleStyle = item.dataset.bubbleStyle;
                        throttledSaveData();
                        updateUI();
                        showNotification(`气泡样式已切换为${getBubbleStyleName(settings.bubbleStyle)}`, 'success');
                    });
            });

            const fontUrlInput = document.getElementById('custom-font-url');
            const applyFontBtn = document.getElementById('apply-font-btn');
            
            if (fontUrlInput) fontUrlInput.value = settings.customFontUrl || "";

            if (applyFontBtn) {
                applyFontBtn.addEventListener('click', () => {
                    const url = fontUrlInput.value.trim();
                    settings.customFontUrl = url;
                    try { AppStore.removeItem('ovo_active_font_id'); AppStore.removeItem('ovo_active_font_name'); } catch (e) {}
                    showNotification('正在尝试加载字体...', 'info', 1000);
                    applyCustomFont(url).then(() => {
                        throttledSaveData();
                        if (typeof window.ovoRenderFontList === 'function') window.ovoRenderFontList();
                        if(url) showNotification('字体已应用', 'success');
                        else showNotification('已恢复默认字体', 'success');
                    });
                });
            }

            const followSystemBtn = document.getElementById('follow-system-font-btn');
            if (followSystemBtn) {
                followSystemBtn.addEventListener('click', () => {
                    if (typeof window.ovoFollowSystemFont === 'function') {
                        window.ovoFollowSystemFont();
                        return;
                    }
const systemFontStack = 'system-ui, -apple-system, sans-serif';
                    
                    
                    if (fontUrlInput) fontUrlInput.value = "";
                    
                    
                    settings.customFontUrl = "";
                    
                    
                    settings.messageFontFamily = systemFontStack;
                    
                    
                    document.documentElement.style.setProperty('--font-family', systemFontStack);
                    document.documentElement.style.setProperty('--message-font-family', systemFontStack);
                    document.documentElement.style.removeProperty('--app-font-stack');
                    
                    
                    throttledSaveData();
                    
                    
                    renderMessages(true);
                    
                    showNotification('已应用跟随系统字体', 'success');
                });
            }
            
            const cssTextarea = document.getElementById('custom-bubble-css');
            const applyCssBtn = document.getElementById('apply-css-btn');
            const resetCssBtn = document.getElementById('reset-css-btn');

            if (cssTextarea) cssTextarea.value = settings.customBubbleCss || "";

            function updateCssLivePreview() {
                const previewStyle = document.getElementById('css-live-preview-style');
                if (!previewStyle) return;
                const raw = (cssTextarea ? cssTextarea.value : '') || '';
                const scoped = raw.replace(/([^{}]+)\{/g, (match, selector) => {
                    const parts = selector.split(',').map(s => `#css-live-preview ${s.trim()}`);
                    return parts.join(', ') + ' {';
                });
                previewStyle.textContent = scoped;
            }

            if (cssTextarea) {
                cssTextarea.addEventListener('input', updateCssLivePreview);
                updateCssLivePreview();
            }

            if (applyCssBtn) {
                applyCssBtn.addEventListener('click', () => {
                    const css = cssTextarea.value;
                    settings.customBubbleCss = css;
                    applyCustomBubbleCss(css);
                    throttledSaveData();
                    showNotification('自定义样式已应用', 'success');
                });
            }

            if (resetCssBtn) {
                resetCssBtn.addEventListener('click', () => {
                    cssTextarea.value = "";
                    settings.customBubbleCss = "";
                    applyCustomBubbleCss("");
                    if (document.getElementById('css-live-preview-style')) document.getElementById('css-live-preview-style').textContent = '';
                    throttledSaveData();
                    showNotification('自定义样式已清除', 'success');
                });
            }

            const globalCssTextarea = document.getElementById('custom-global-css');
            const applyGlobalCssBtn = document.getElementById('apply-global-css-btn');
            const resetGlobalCssBtn = document.getElementById('reset-global-css-btn');
            const globalCssLiveToggle = document.getElementById('global-css-live-toggle');
            const globalCssStatus = document.getElementById('global-css-status');

            if (globalCssTextarea) {
                globalCssTextarea.value = settings.customGlobalCss || '';

                globalCssTextarea.addEventListener('input', () => {
                    if (globalCssLiveToggle && globalCssLiveToggle.checked) {
                        applyGlobalThemeCss(globalCssTextarea.value);
                        if (globalCssStatus) {
                            globalCssStatus.style.display = 'block';
                            globalCssStatus.textContent = '● 实时应用中';
                            globalCssStatus.style.color = 'var(--accent-color)';
                        }
                    }
                });
            }

            if (applyGlobalCssBtn) {
                applyGlobalCssBtn.addEventListener('click', () => {
                    const css = globalCssTextarea ? globalCssTextarea.value : '';
                    settings.customGlobalCss = css;
                    applyGlobalThemeCss(css);
                    throttledSaveData();
                    showNotification('全局主题 CSS 已应用', 'success');
                    if (globalCssStatus) {
                        globalCssStatus.style.display = 'block';
                        globalCssStatus.textContent = '✓ 已应用到全局';
                        globalCssStatus.style.color = '#51cf66';
                        setTimeout(() => { if (globalCssStatus) globalCssStatus.style.display = 'none'; }, 2000);
                    }
                });
            }

            if (resetGlobalCssBtn) {
                resetGlobalCssBtn.addEventListener('click', () => {
                    if (globalCssTextarea) globalCssTextarea.value = '';
                    settings.customGlobalCss = '';
                    applyGlobalThemeCss('');
                    throttledSaveData();
                    showNotification('全局主题 CSS 已清除', 'success');
                    if (globalCssStatus) globalCssStatus.style.display = 'none';
                });
            }

            const fontSizeSlider = document.getElementById('font-size-slider');
            const fontSizeValue = document.getElementById('font-size-value');

            /* v97：字体大小滑杆已从界面删除，这里做空值兜底，避免打断后面的绑定 */
            if (!settings.fontSize) settings.fontSize = 16;
            if (fontSizeSlider) {
                fontSizeSlider.value = settings.fontSize;
                fontSizeSlider.addEventListener('input', (e) => {
                    settings.fontSize = parseInt(e.target.value);
                    document.documentElement.style.setProperty('--font-size',
                        `${settings.fontSize}px`);
                    if (fontSizeValue) fontSizeValue.textContent = `${settings.fontSize}px`;
                });
                fontSizeSlider.addEventListener('change', throttledSaveData);
            }
            if (fontSizeValue) fontSizeValue.textContent = `${settings.fontSize}px`;

            const avatarToggle = document.getElementById('in-chat-avatar-toggle-2');
            const avatarSizeControl = document.getElementById('in-chat-avatar-size-control-2');
            const avatarPositionControl = document.getElementById('in-chat-avatar-position-control-2');
            const avatarPreview = document.getElementById('avatar-bubble-preview');
            const avatarSizeSlider = document.getElementById('in-chat-avatar-size-slider-2');
            const avatarSizeValue = document.getElementById('in-chat-avatar-size-value-2');

            if (!settings.inChatAvatarPosition) settings.inChatAvatarPosition = 'center';


            function updateBubblePreview() {
                const receivedBubble = document.getElementById('preview-bubble-received');
                const sentBubble = document.getElementById('preview-bubble-sent');
                if (!receivedBubble || !sentBubble) return;
                const style = settings.bubbleStyle || 'standard';
                const accentRgb = getComputedStyle(document.documentElement).getPropertyValue('--accent-color-rgb').trim() || '100,150,255';
                const styleMap = {
                    'standard':      { recv: '16px 16px 16px 4px',  sent: '16px 16px 4px 16px',  recvShadow: '0 2px 10px rgba(0,0,0,0.08)', sentShadow: `0 3px 12px rgba(${accentRgb},0.22)` },
                    'rounded':       { recv: '18px 18px 18px 6px',  sent: '18px 18px 6px 18px',  recvShadow: '0 2px 10px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.04)', sentShadow: `0 3px 12px rgba(${accentRgb},0.25), 0 1px 3px rgba(${accentRgb},0.1)` },
                    'rounded-large': { recv: '24px 24px 24px 4px',  sent: '24px 24px 4px 24px',  recvShadow: '0 4px 16px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.05)', sentShadow: `0 4px 16px rgba(${accentRgb},0.28), 0 2px 4px rgba(${accentRgb},0.12)` },
                    'square':        { recv: '4px 4px 4px 0',       sent: '4px 4px 0 4px',       recvShadow: '0 3px 10px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.04)', sentShadow: `0 3px 10px rgba(${accentRgb},0.2), 0 1px 2px rgba(${accentRgb},0.08)` }
                };
                const radii = styleMap[style] || styleMap['standard'];
                receivedBubble.style.borderRadius = radii.recv;
                receivedBubble.style.boxShadow = radii.recvShadow;
                sentBubble.style.borderRadius = radii.sent;
                sentBubble.style.boxShadow = radii.sentShadow;
                const recvBg = getComputedStyle(document.documentElement).getPropertyValue('--message-received-bg').trim();
                const recvText = getComputedStyle(document.documentElement).getPropertyValue('--message-received-text').trim();
                const sentBg = getComputedStyle(document.documentElement).getPropertyValue('--message-sent-bg').trim();
                const sentText = getComputedStyle(document.documentElement).getPropertyValue('--message-sent-text').trim();
                if (recvBg) receivedBubble.style.background = recvBg;
                if (recvText) receivedBubble.style.color = recvText;
                if (sentBg) sentBubble.style.background = sentBg;
                if (sentText) sentBubble.style.color = sentText;
                receivedBubble.style.fontFamily = settings.messageFontFamily || '';
                sentBubble.style.fontFamily = settings.messageFontFamily || '';
                receivedBubble.style.fontSize = (settings.fontSize || 16) + 'px';
                sentBubble.style.fontSize = (settings.fontSize || 16) + 'px';
                const customCss = (document.getElementById('custom-bubble-css') || {}).value || '';
                let previewStyle = document.getElementById('bubble-preview-custom-style');
                if (!previewStyle) {
                    previewStyle = document.createElement('style');
                    previewStyle.id = 'bubble-preview-custom-style';
                    document.head.appendChild(previewStyle);
                }
                previewStyle.textContent = customCss;
            }

            function updateAvatarSettingsUI() {
                const enabled = settings.inChatAvatarEnabled;
                const pill = document.getElementById('avatar-toggle-pill-2');
                const knob = document.getElementById('avatar-toggle-knob-2');
                const statusText = document.getElementById('avatar-toggle-status-2');
                if (pill) pill.style.background = enabled ? 'var(--accent-color)' : 'var(--border-color)';
                if (knob) knob.style.right = enabled ? '3px' : '23px';
                if (statusText) statusText.textContent = enabled ? '已开启 — 消息旁显示头像' : '已关闭';

                if (avatarSizeControl) avatarSizeControl.style.display = enabled ? 'flex' : 'none';
                if (avatarPositionControl) avatarPositionControl.style.display = enabled ? 'block' : 'none';
                if (avatarPreview) avatarPreview.style.display = enabled ? 'block' : 'none';

                if (avatarSizeSlider) avatarSizeSlider.value = settings.inChatAvatarSize;
                if (avatarSizeValue) avatarSizeValue.textContent = `${settings.inChatAvatarSize}px`;
                document.documentElement.style.setProperty('--in-chat-avatar-size', `${settings.inChatAvatarSize}px`);

                const pos = settings.inChatAvatarPosition || 'center';
                const alignMap = { 'top': 'flex-start', 'center': 'center', 'bottom': 'flex-end', 'custom': 'flex-start' };
                document.documentElement.style.setProperty('--avatar-align', alignMap[pos] || 'center');
                document.body.dataset.avatarPos = pos;
                document.querySelectorAll('.preview-msg-row').forEach(row => {
                    row.style.alignItems = alignMap[pos] || 'flex-start';
                });
                const topBtn = document.getElementById('avatar-pos-top-2');
                const centerBtn = document.getElementById('avatar-pos-center-2');
                const bottomBtn = document.getElementById('avatar-pos-bottom-2');
                const customBtn = document.getElementById('avatar-pos-custom-2');
                [topBtn, centerBtn, bottomBtn, customBtn].forEach(btn => {
                    if (!btn) return;
                    btn.className = btn.dataset.pos === pos ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary';
                    btn.style.flex = '1'; btn.style.fontSize = '12px'; btn.style.padding = '7px 0';
                });

                const customOffsetCtrl = document.getElementById('avatar-custom-offset-control');
                if (customOffsetCtrl) customOffsetCtrl.style.display = pos === 'custom' ? 'block' : 'none';
                if (pos === 'custom') {
                    const offset = settings.inChatAvatarCustomOffset || 0;
                    document.documentElement.style.setProperty('--avatar-custom-offset', offset + 'px');
                    const sl = document.getElementById('avatar-custom-offset-slider');
                    const vl = document.getElementById('avatar-custom-offset-value');
                    if (sl) sl.value = offset;
                    if (vl) vl.textContent = offset + 'px';
                    const previewPartner = document.getElementById('preview-partner-avatar');
                    if (previewPartner) previewPartner.style.marginTop = offset + 'px';
                    const previewMy = document.getElementById('preview-my-avatar');
                    if (previewMy) previewMy.style.marginTop = offset + 'px';
                } else {
                    document.documentElement.style.removeProperty('--avatar-custom-offset');
                    const previewPartner = document.getElementById('preview-partner-avatar');
                    if (previewPartner) previewPartner.style.marginTop = '';
                    const previewMy = document.getElementById('preview-my-avatar');
                    if (previewMy) previewMy.style.marginTop = '';
                }

                const alwaysPill = document.getElementById('always-avatar-pill');
                const alwaysKnob = document.getElementById('always-avatar-knob');
                const alwaysStatus = document.getElementById('always-avatar-status');
                const alwaysOn = !!settings.alwaysShowAvatar;
                if (alwaysPill) alwaysPill.style.background = alwaysOn ? 'var(--accent-color)' : 'var(--border-color)';
                if (alwaysKnob) alwaysKnob.style.right = alwaysOn ? '3px' : '23px';
                if (alwaysStatus) alwaysStatus.textContent = alwaysOn ? '已开启 — 每条消息都显示头像' : '已关闭 — 按首/末条规则显示';
                document.body.classList.toggle('always-show-avatar', alwaysOn);

                const namePill = document.getElementById('partner-name-chat-pill');
                const nameKnob = document.getElementById('partner-name-chat-knob');
                const nameStatus = document.getElementById('partner-name-chat-status');
                const nameOn = !!settings.showPartnerNameInChat;
                if (namePill) namePill.style.background = nameOn ? 'var(--accent-color)' : 'var(--border-color)';
                if (nameKnob) nameKnob.style.right = nameOn ? '3px' : '23px';
                if (nameStatus) nameStatus.textContent = nameOn ? '已开启 — 消息旁显示对方名字' : '已关闭';
                showPartnerNameInChat = nameOn;
                document.body.classList.toggle('show-partner-name', nameOn);

                updateAvatarPreview();
                /* 头像规则面板（气泡 & CSS → 头像位置）与这里共用同一份 avatarRules，顺手刷一下 */
                try {
                    if (window.OvoBubbleStyle && window.OvoBubbleStyle.sync) window.OvoBubbleStyle.sync();
                } catch (e) { }
            }
            window.__ovoSyncLegacyAvatarUI = updateAvatarSettingsUI;
            updateAvatarSettingsUI();

            if (avatarToggle) {
                avatarToggle.addEventListener('click', () => {
                    settings.inChatAvatarEnabled = !settings.inChatAvatarEnabled;
                    updateAvatarSettingsUI();
                    updateUI();
                    if (window.syncMessageAvatars) window.syncMessageAvatars();
                    throttledSaveData();
                });
            }

            if (avatarSizeSlider) {
                avatarSizeSlider.addEventListener('input', (e) => {
                    settings.inChatAvatarSize = parseInt(e.target.value, 10);
                    document.documentElement.style.setProperty('--in-chat-avatar-size', settings.inChatAvatarSize + 'px');
                    updateAvatarSettingsUI();
                });
                avatarSizeSlider.addEventListener('change', throttledSaveData);
            }

            ['avatar-pos-top-2','avatar-pos-center-2','avatar-pos-bottom-2','avatar-pos-custom-2'].forEach(btnId => {
                const btn = document.getElementById(btnId);
                if (btn) {
                    btn.addEventListener('click', () => {
                        settings.inChatAvatarPosition = btn.dataset.pos;
                        /* v91：位置以 avatarRules 为准，老面板改这里时同步写进两侧规则，否则会被新变量覆盖 */
                        try {
                            settings.avatarRules = settings.avatarRules || {};
                            ['partner', 'me'].forEach(side => {
                                settings.avatarRules[side] = settings.avatarRules[side] || { pos: 'center', first: false, last: false, mode: 'each' };
                                settings.avatarRules[side].pos = btn.dataset.pos;
                            });
                            if (window.OvoBubbleStyle && window.OvoBubbleStyle.apply) window.OvoBubbleStyle.apply();
                        } catch (e) { }
                        updateAvatarSettingsUI();
                        if (window.syncMessageAvatars) window.syncMessageAvatars();
                        throttledSaveData();
                    });
                }
            });

            const customOffsetSlider = document.getElementById('avatar-custom-offset-slider');
            const customOffsetValue = document.getElementById('avatar-custom-offset-value');
            if (customOffsetSlider) {
                customOffsetSlider.value = settings.inChatAvatarCustomOffset || 0;
                if (customOffsetValue) customOffsetValue.textContent = (settings.inChatAvatarCustomOffset || 0) + 'px';
                customOffsetSlider.addEventListener('input', () => {
                    const val = parseInt(customOffsetSlider.value, 10);
                    settings.inChatAvatarCustomOffset = val;
                    if (customOffsetValue) customOffsetValue.textContent = val + 'px';
                    document.documentElement.style.setProperty('--avatar-custom-offset', val + 'px');
                    document.querySelectorAll('.preview-msg-row').forEach(row => {
                        row.style.alignItems = 'flex-start';
                    });
                    const previewPartner = document.getElementById('preview-partner-avatar');
                    if (previewPartner) previewPartner.style.marginTop = val + 'px';
                    const previewMy = document.getElementById('preview-my-avatar');
                    if (previewMy) previewMy.style.marginTop = val + 'px';
                    if (window.syncMessageAvatars) window.syncMessageAvatars();
                });
                customOffsetSlider.addEventListener('change', throttledSaveData);
            }

            const alwaysAvatarToggle = document.getElementById('always-avatar-toggle');
            if (alwaysAvatarToggle) {
                alwaysAvatarToggle.addEventListener('click', () => {
                    settings.alwaysShowAvatar = !settings.alwaysShowAvatar;
                    if (settings.alwaysShowAvatar) {
                        /* v95：开启「每条消息都显示头像」= 两侧都取消首/末条限制 */
                        try {
                            const rr = window.ovoAvatarRules ? window.ovoAvatarRules() : (settings.avatarRules || {});
                            ['partner', 'me'].forEach(side => {
                                if (rr[side]) { rr[side].first = false; rr[side].last = false; rr[side].mode = 'each'; }
                            });
                        } catch (e) { }
                    }
                    updateAvatarSettingsUI();
                    if (window.syncMessageAvatars) window.syncMessageAvatars();
                    throttledSaveData();
                });
            }

            const partnerNameChatToggle = document.getElementById('partner-name-chat-toggle');
            if (partnerNameChatToggle) {
                partnerNameChatToggle.addEventListener('click', () => {
                    settings.showPartnerNameInChat = !settings.showPartnerNameInChat;
                    updateAvatarSettingsUI();
                    if (window.syncMessageAvatars) window.syncMessageAvatars();
                    throttledSaveData();
                });
            }

            function updateAvatarPreview(shape, cornerRadius) {
                const previewPartner = document.getElementById('preview-partner-avatar');
                const previewMy = document.getElementById('preview-my-avatar');
                if (!previewPartner || !previewMy) return;
                const sz = `${settings.inChatAvatarSize || 36}px`;
                previewPartner.style.width = sz;
                previewPartner.style.height = sz;
                previewMy.style.width = sz;
                previewMy.style.height = sz;
                const partnerImg = DOMElements.partner && DOMElements.partner.avatar ? DOMElements.partner.avatar.querySelector('img') : null;
                const myImg = DOMElements.me && DOMElements.me.avatar ? DOMElements.me.avatar.querySelector('img') : null;
                const currentShape = shape || settings.myAvatarShape || 'circle';
                
                function applyToPreviewEl(el, img, shp, cr) {
                    if (img && img.src) {
                        el.innerHTML = `<img src="${img.src}" style="width:100%;height:100%;object-fit:cover;">`;
                    }
                    if (shp === 'circle') {
                        el.style.borderRadius = '50%';
                    } else if (shp === 'square') {
                        el.style.borderRadius = (cr || 8) + 'px';
                    }
                }
                const cr = cornerRadius !== undefined ? cornerRadius : parseInt(getComputedStyle(document.documentElement).getPropertyValue('--avatar-corner-radius') || '8') || 8;
                applyToPreviewEl(previewPartner, partnerImg, currentShape, cr);
                applyToPreviewEl(previewMy, myImg, currentShape, cr);
                if (typeof updateBubblePreview === 'function') updateBubblePreview();
            }

            function updateAvatarShapeBtns() {
                const shape = settings.myAvatarShape || 'circle';
                document.querySelectorAll('.avatar-shape-btn-2').forEach(b => {
                    b.classList.toggle('modal-btn-primary', b.dataset.shape === shape);
                    b.classList.toggle('modal-btn-secondary', b.dataset.shape !== shape);
                });
                const radiusCtrl = document.getElementById('avatar-corner-radius-control-2');
                if (radiusCtrl) radiusCtrl.style.display = shape === 'square' ? '' : 'none';
                updateAvatarPreview(shape);
            }
            document.querySelectorAll('.avatar-shape-btn-2').forEach(btn => {
                btn.addEventListener('click', () => {
                    const shape = btn.dataset.shape;
                    settings.myAvatarShape = shape;
                    settings.partnerAvatarShape = shape;
                    applyAvatarShapeToDOM && applyAvatarShapeToDOM('my', shape);
                    applyAvatarShapeToDOM && applyAvatarShapeToDOM('partner', shape);
                    updateAvatarShapeBtns();
                    updateAvatarPreview(shape);
                    if (typeof updateUI === 'function') updateUI();
                    throttledSaveData();
                });
            });
            const cornerSlider = document.getElementById('avatar-corner-radius-slider-2');
            const cornerVal = document.getElementById('avatar-corner-radius-value-2');
            if (cornerSlider) {
                cornerSlider.value = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--avatar-corner-radius') || '8') || 8;
                if (cornerVal) cornerVal.textContent = cornerSlider.value + 'px';
                cornerSlider.addEventListener('input', () => {
                    const r = cornerSlider.value;
                    if (cornerVal) cornerVal.textContent = r + 'px';
                    document.documentElement.style.setProperty('--avatar-corner-radius', r + 'px');
                    updateAvatarPreview(settings.myAvatarShape || 'circle', parseInt(r));
                });
                cornerSlider.addEventListener('change', () => {
                    settings.avatarCornerRadius = cornerSlider.value;
                    throttledSaveData();
                });
            }
            updateAvatarShapeBtns();

            document.querySelectorAll('[data-bubble-style]').forEach(item => {
                item.addEventListener('click', () => {
                    setTimeout(updateBubblePreview, 100);
                });
            });
            
            const minDelaySlider = document.getElementById('reply-delay-min-slider');
            const minDelayValue = document.getElementById('reply-delay-min-value');
            const maxDelaySlider = document.getElementById('reply-delay-max-slider');
            const maxDelayValue = document.getElementById('reply-delay-max-value');

            window.switchCsTab = function switchCsTab(btn) {
                document.querySelectorAll('.cs-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.cs-panel').forEach(p => p.classList.remove('active'));
                btn.classList.add('active');
                const panel = document.getElementById(btn.dataset.panel);
                if (panel) panel.classList.add('active');
            };

            function updateDelayUI() {
                /* v93：settings 还没从 IndexedDB 读出来时（初始化阶段）不能把 undefined 塞进滑块，
                   否则 min="undefined"、文字显示 NaNs */
                const _min = Number(settings && settings.replyDelayMin);
                const _max = Number(settings && settings.replyDelayMax);
                const safeMin = isFinite(_min) && _min > 0 ? _min : 3000;
                const safeMax = isFinite(_max) && _max > 0 ? _max : 7000;
                minDelaySlider.min = 1000;
                minDelaySlider.value = safeMin;
                const minSec = safeMin / 1000;
                minDelayValue.textContent = minSec >= 60 ? `${(minSec/60).toFixed(1)}分钟` : `${minSec.toFixed(0)}s`;
                maxDelaySlider.min = safeMin;
                maxDelaySlider.value = Math.max(safeMax, safeMin);
                const maxSec = Math.max(safeMax, safeMin) / 1000;
                maxDelayValue.textContent = maxSec >= 60 ? `${(maxSec/60).toFixed(1)}分钟` : `${maxSec.toFixed(0)}s`;
            }
            updateDelayUI();

            /* v140：回复方式（连续 / 分段） */
            window.__paintReplyPacing = function() {
                const mode = settings && settings.replyPacingMode === 'step' ? 'step' : 'burst';
                const burstBtn = document.getElementById('reply-pace-burst');
                const stepBtn = document.getElementById('reply-pace-step');
                const hint = document.getElementById('reply-pace-hint');
                if (burstBtn) {
                    burstBtn.className = mode === 'burst' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary';
                    burstBtn.style.cssText = 'flex:1;padding:9px 10px;font-size:12px;';
                }
                if (stepBtn) {
                    stepBtn.className = mode === 'step' ? 'modal-btn modal-btn-primary' : 'modal-btn modal-btn-secondary';
                    stepBtn.style.cssText = 'flex:1;padding:9px 10px;font-size:12px;';
                }
                if (hint) {
                    hint.textContent = mode === 'step'
                        ? '每条回复都按设定区间单独等待'
                        : '整轮只等一次，之后快速连发';
                }
            };
            window.setReplyPacingMode = function(mode) {
                if (!settings) return;
                settings.replyPacingMode = mode === 'step' ? 'step' : 'burst';
                window.__paintReplyPacing();
                if (typeof throttledSaveData === 'function') throttledSaveData();
            };
            window.__paintReplyPacing();

            minDelaySlider.addEventListener('input', (e) => {
                settings.replyDelayMin = parseInt(e.target.value, 10);
                if (settings.replyDelayMin > settings.replyDelayMax) {
                    settings.replyDelayMax = settings.replyDelayMin;
                }
                updateDelayUI();
            });
            minDelaySlider.addEventListener('change', throttledSaveData);

            maxDelaySlider.addEventListener('input', (e) => {
                settings.replyDelayMax = parseInt(e.target.value, 10);
                 if (settings.replyDelayMax < settings.replyDelayMin) {
                    settings.replyDelayMin = settings.replyDelayMax;
                }
                updateDelayUI();
            });
            maxDelaySlider.addEventListener('change', throttledSaveData);

            /* v127：等我说完再回复 —— X 秒静默后才触发回复 */
            const waitDoneSlider = document.getElementById('wait-until-done-seconds-slider');
            const waitDoneValue = document.getElementById('wait-until-done-seconds-value');
            const waitDoneSettings = document.getElementById('wait-until-done-settings');
            function updateWaitUntilDoneUI() {
                const sec = Math.max(1, Math.min(60, Number(settings && settings.waitUntilDoneSeconds) || 5));
                if (waitDoneSlider) waitDoneSlider.value = sec;
                if (waitDoneValue) waitDoneValue.textContent = sec + 's';
                if (waitDoneSettings) waitDoneSettings.style.display = settings && settings.waitUntilDoneEnabled ? 'block' : 'none';
                const toggle = document.querySelector('#wait-until-done-toggle');
                if (toggle) toggle.classList.toggle('active', !!(settings && settings.waitUntilDoneEnabled));
            }
            updateWaitUntilDoneUI();
            if (waitDoneSlider) {
                waitDoneSlider.addEventListener('input', (e) => {
                    settings.waitUntilDoneSeconds = Math.max(1, Math.min(60, parseInt(e.target.value, 10) || 5));
                    if (waitDoneValue) waitDoneValue.textContent = settings.waitUntilDoneSeconds + 's';
                });
                waitDoneSlider.addEventListener('change', throttledSaveData);
            }

            const settingToggles = {
                '#reply-toggle': {
                    prop: 'replyEnabled', name: '引用回复'
                },
                '#sound-toggle': {
                    prop: 'soundEnabled', name: '音效'
                },
                '#read-receipts-toggle': {
                    prop: 'readReceiptsEnabled', name: '已读回执'
                },
                    '#read-no-reply-toggle': { prop: 'allowReadNoReply', name: '已读不回' },
                    '#emoji-mix-toggle': { prop: 'emojiMixEnabled', name: '表情混入消息' },
                    '#kaomoji-mix-toggle': { prop: 'kaomojiMixEnabled', name: '颜文字混入消息' },
                    '#enter-key-send-toggle': { prop: 'enterKeySendEnabled', name: '回车键发送' },
                    '#pinyin-card-toggle': { prop: 'pinyinCardEnabled', name: '拼字卡' },
                    '#wait-until-done-toggle': { prop: 'waitUntilDoneEnabled', name: '等我说完再回复' }
};

            // 以下开关已有独立的 click 处理器，只需在初始化时同步 UI 状态
            const _extraToggleSync = {
                '#auto-send-toggle': 'autoSendEnabled',
                '#moyu-auto-generate-toggle': 'moyuAutoGenerateEnabled',
                '#moyu-show-detail-toggle': 'moyuShowDetail',
                '#envelope-auto-send-toggle': 'envelopeAutoSendEnabled',
                '#envelope-custom-rule-toggle': 'envelopeCustomRuleEnabled',
                '#bottom-collapse-cs-toggle': 'bottomCollapseMode'
            };
            for (const [sel, prop] of Object.entries(_extraToggleSync)) {
                const el = document.querySelector(sel);
                if (el) el.classList.toggle('active', !!settings[prop]);
            }

            for (const [selector, {
                prop, name
            }] of Object.entries(settingToggles)) {
                const element = document.querySelector(selector);
                if (!element) continue;

                const _initVal = (prop === 'emojiMixEnabled' || prop === 'kaomojiMixEnabled') ? (settings[prop] !== false) : !!settings[prop];
                element.classList.toggle('active', _initVal);

                element.addEventListener('click', () => {
                    if ((prop === 'emojiMixEnabled' || prop === 'kaomojiMixEnabled') && settings[prop] === undefined) settings[prop] = true;
                    settings[prop] = !settings[prop];
                    throttledSaveData();
                    updateUI();
                    element.classList.toggle('active', !!settings[prop]);
                    /* v91：这些开关只影响行为，不需要重建聊天；updateUI 会处理真正需要重绘的项 */
                    showNotification(`${name}已${settings[prop] ? '开启': '关闭'}`, 'success');
                    // 拼字卡开关时展开/收起设置面板
                    if (prop === 'pinyinCardEnabled') updatePinyinCardUI();
                    if (prop === 'waitUntilDoneEnabled') updateWaitUntilDoneUI();
                });
            }

            /* v143：对方撤回概率滑块 */
            const partnerRecallSlider = document.getElementById('partner-recall-chance');
            const partnerRecallValue = document.getElementById('partner-recall-chance-value');
            function paintPartnerRecallChance() {
                const chance = Math.max(0, Math.min(100, Number(settings.partnerRecallChance) || 0));
                if (partnerRecallSlider) partnerRecallSlider.value = chance;
                if (partnerRecallValue) partnerRecallValue.textContent = Math.round(chance) + '%';
            }
            paintPartnerRecallChance();
            if (partnerRecallSlider) {
                partnerRecallSlider.addEventListener('input', (e) => {
                    settings.partnerRecallChance = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
                    if (partnerRecallValue) partnerRecallValue.textContent = settings.partnerRecallChance + '%';
                });
                partnerRecallSlider.addEventListener('change', throttledSaveData);
            }

            const soundVolSlider = document.getElementById('sound-volume-slider');
            const soundVolVal = document.getElementById('sound-volume-value');
            if (soundVolSlider) {
                soundVolSlider.value = Math.round((settings.soundVolume || 0.15) * 100);
                if (soundVolVal) soundVolVal.textContent = soundVolSlider.value + '%';
                soundVolSlider.addEventListener('input', (e) => {
                    settings.soundVolume = parseInt(e.target.value) / 100;
                    if (soundVolVal) soundVolVal.textContent = e.target.value + '%';
                });
                soundVolSlider.addEventListener('change', throttledSaveData);
            }

            const bindPresetSelect = (selectId, settingsKey) => {
                const el = document.getElementById(selectId);
                if (!el) return;
                el.value = settings[settingsKey] || 'tone_default';
                el.addEventListener('change', () => {
                    settings[settingsKey] = el.value || 'tone_default';
                    throttledSaveData();
                });
            };

            bindPresetSelect('sound-my-send-preset', 'mySendSoundPreset');
            bindPresetSelect('sound-partner-message-preset', 'partnerMessageSoundPreset');
            bindPresetSelect('sound-my-poke-preset', 'myPokeSoundPreset');
            bindPresetSelect('sound-partner-poke-preset', 'partnerPokeSoundPreset');

            const bindCustomUrlInput = (inputId, settingsKey) => {
                const el = document.getElementById(inputId);
                if (!el) return;
                el.addEventListener('change', () => {
                    const val = el.value.trim();
                    // 如果是本地文件占位文字，不覆盖 settings（保留 base64）
                    if (val === '[本地文件（已上传）]') return;
                    // 如果清空了，同时清除可能存在的 base64
                    settings[settingsKey] = val;
                    throttledSaveData();
                });
            };

            bindCustomUrlInput('sound-my-send-custom-url', 'mySendCustomSoundUrl');
            bindCustomUrlInput('sound-partner-message-custom-url', 'partnerMessageCustomSoundUrl');
            bindCustomUrlInput('sound-my-poke-custom-url', 'myPokeCustomSoundUrl');
            bindCustomUrlInput('sound-partner-poke-custom-url', 'partnerPokeCustomSoundUrl');

            // 本地音频文件上传
            const bindAudioUpload = (btnId, fileInputId, urlInputId, settingsKey, presetSelectId) => {
                const btn = document.getElementById(btnId);
                const fileInput = document.getElementById(fileInputId);
                const urlInput = document.getElementById(urlInputId);
                if (!btn || !fileInput) return;
                btn.addEventListener('click', () => fileInput.click());
                fileInput.addEventListener('change', () => {
                    const file = fileInput.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        const base64 = e.target.result;
                        settings[settingsKey] = base64;
                        if (urlInput) urlInput.value = '[本地文件: ' + file.name + ']';
                        // 将 preset 切换到 custom（如果当前是 mute 则保持，否则不强制切换）
                        const sel = document.getElementById(presetSelectId);
                        if (sel && sel.value === 'mute') {
                            // 保持 mute，用户可手动切换
                        }
                        throttledSaveData();
                    };
                    reader.readAsDataURL(file);
                    fileInput.value = ''; // 允许重复选同一文件
                });
            };

            bindAudioUpload('upload-sound-my-send-btn', 'upload-sound-my-send-file', 'sound-my-send-custom-url', 'mySendCustomSoundUrl', 'sound-my-send-preset');
            bindAudioUpload('upload-sound-partner-message-btn', 'upload-sound-partner-message-file', 'sound-partner-message-custom-url', 'partnerMessageCustomSoundUrl', 'sound-partner-message-preset');
            bindAudioUpload('upload-sound-my-poke-btn', 'upload-sound-my-poke-file', 'sound-my-poke-custom-url', 'myPokeCustomSoundUrl', 'sound-my-poke-preset');
            bindAudioUpload('upload-sound-partner-poke-btn', 'upload-sound-partner-poke-file', 'sound-partner-poke-custom-url', 'partnerPokeCustomSoundUrl', 'sound-partner-poke-preset');

            const btnMySend = document.getElementById('test-sound-my-send-btn');
            if (btnMySend) btnMySend.addEventListener('click', () => playSound('my_send'));

            const btnPartnerMsg = document.getElementById('test-sound-partner-message-btn');
            if (btnPartnerMsg) btnPartnerMsg.addEventListener('click', () => playSound('partner_message'));

            const btnMyPoke = document.getElementById('test-sound-my-poke-btn');
            if (btnMyPoke) btnMyPoke.addEventListener('click', () => playSound('my_poke'));

            const btnPartnerPoke = document.getElementById('test-sound-partner-poke-btn');
            if (btnPartnerPoke) btnPartnerPoke.addEventListener('click', () => playSound('partner_poke'));

            document.querySelectorAll('.time-fmt-opt').forEach(opt => {
                opt.classList.toggle('active', opt.dataset.fmt === (settings.timeFormat || 'HH:mm'));
                opt.addEventListener('click', () => {
                    document.querySelectorAll('.time-fmt-opt').forEach(o => o.classList.remove('active'));
                    opt.classList.add('active');
                    settings.timeFormat = opt.dataset.fmt;
                    throttledSaveData();
                    renderMessages(true);
                    showNotification('时间格式已更新', 'success');
                });
            });


            /* v93：外观设置页统一入口。首页底栏「外观设置」和「设置 → 外观设置」走同一套同步逻辑 */
            window.openAppearancePage = function(opts) {
                opts = opts || {};
                if (opts.fromSettings) hideModal(DOMElements.settingsModal.modal);
                window.hideAppearancePanel && window.hideAppearancePanel();
                try { renderBackgroundGallery(); } catch(e) { console.error('[appearance] renderBackgroundGallery出错:', e); }
                try { renderThemeSchemesList(); } catch(e) { console.error('[appearance] renderThemeSchemesList出错:', e); }
                
                const fontSizeSliderEl = document.getElementById('font-size-slider');
                const fontSizeValueEl = document.getElementById('font-size-value');
                if (fontSizeSliderEl) {
                    fontSizeSliderEl.value = settings.fontSize;
                    if (fontSizeValueEl) fontSizeValueEl.textContent = `${settings.fontSize}px`;
                }
                const fontUrlInputEl = document.getElementById('custom-font-url');
                if (fontUrlInputEl) fontUrlInputEl.value = settings.customFontUrl || '';
                const cssTextareaEl = document.getElementById('custom-bubble-css');
                if (cssTextareaEl) cssTextareaEl.value = settings.customBubbleCss || '';
                const globalCssTextareaEl = document.getElementById('custom-global-css');
                if (globalCssTextareaEl) globalCssTextareaEl.value = settings.customGlobalCss || '';
                
                document.querySelectorAll('[data-bubble-style]').forEach(item => {
                    item.classList.toggle('active', item.dataset.bubbleStyle === settings.bubbleStyle);
                });
                
                document.querySelectorAll('.theme-color-btn').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.theme === settings.colorTheme);
                });
                
                showModal(DOMElements.appearanceModal.modal);
                /* 回到外观首页：子页收起来、滚动回顶（避免上次停在某个子页/半截位置） */
                setTimeout(() => { 
                    const _ac = document.querySelector('#appearance-modal .modal-content');
                    if (_ac) _ac.scrollTop = 0;
                    updateAvatarSettingsUI && updateAvatarSettingsUI(); 
                    setupAppearancePanelFrameSettings && setupAppearancePanelFrameSettings();
                    // 更新主页绑定会话开关UI
                    if (typeof updateHomeSessionBindUI === 'function') updateHomeSessionBindUI();
                }, 100);
            };
            const _appearanceEl = document.getElementById('appearance-settings');
            if (_appearanceEl) _appearanceEl.addEventListener('click', () => window.openAppearancePage({ fromSettings: true }));
            DOMElements.appearanceModal.closeBtn.addEventListener('click', () => {
                    hideModal(DOMElements.appearanceModal.modal);
                });

            const bgInput = document.getElementById('bg-gallery-input');
            if (bgInput) {
                bgInput.addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    if (file.size > 10 * 1024 * 1024) {
                        showNotification('背景图片不能超过10MB', 'error');
                        return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                        showNotification('文件较大，正在处理中...', 'info', 2000);
                    }
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        const base64 = event.target.result;
                        savedBackgrounds.push({
                            id: `user-${Date.now()}`,
                            type: file.type === 'image/gif' ? 'gif' : 'image',
                            value: base64
                        });
                        saveBackgroundGallery();
                        renderBackgroundGallery();
                        window.applyBackground && window.applyBackground(base64);
                        localforage.setItem(getStorageKey('chatBackground'), base64);
                        showNotification('新背景已添加并应用', 'success');
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                });
            }

const autoSendToggle = document.getElementById('auto-send-toggle');
const autoSendControl = document.getElementById('auto-send-control');

/* v97：主动发送 = 区间随机 + 不发送概率 */
function autoSendMin() {
    var v = Number(settings.autoSendMinInterval);
    if (!isFinite(v) || v < 1) v = Number(settings.autoSendInterval) || 5;
    return Math.max(1, Math.round(v));
}
function autoSendMax() {
    var v = Number(settings.autoSendMaxInterval);
    if (!isFinite(v) || v < 1) v = autoSendMin();
    return Math.max(autoSendMin(), Math.round(v));
}
function paintAutoSendRow(sliderId, numId, value) {
    var s = document.getElementById(sliderId);
    if (s) s.value = Math.min(value, Number(s.max) || 720);
    var n = document.getElementById(numId);
    if (n) n.value = value;
}
/* 用函数声明（会提升），因为 syncChatSettingsUI 可能在下面的 const 初始化前就被调用 */
function updateAutoSendUI() {
    var toggle = document.getElementById('auto-send-toggle');
    var control = document.getElementById('auto-send-control');
    if (toggle) toggle.classList.toggle('active', !!settings.autoSendEnabled);
    if (control) control.style.display = settings.autoSendEnabled ? "flex" : "none";
    paintAutoSendRow('auto-send-min-slider', 'auto-send-min-num', autoSendMin());
    paintAutoSendRow('auto-send-max-slider', 'auto-send-max-num', autoSendMax());
    var skip = document.getElementById('auto-send-skip-slider');
    var skipVal = document.getElementById('auto-send-skip-value');
    var p = Math.max(0, Math.min(100, Number(settings.autoSendSkipChance) || 0));
    if (skip) skip.value = p;
    if (skipVal) skipVal.textContent = p + '%';
}

updateAutoSendUI();

if (autoSendToggle) {
    autoSendToggle.addEventListener('click', () => {
        settings.autoSendEnabled = !settings.autoSendEnabled;
        updateAutoSendUI();
        manageAutoSendTimer();
        throttledSaveData();
        showNotification(`主动发送已${settings.autoSendEnabled ? '开启' : '关闭'}`, 'success');
    });
}

(function bindAutoSendRange() {
    var minS = document.getElementById('auto-send-min-slider');
    var minN = document.getElementById('auto-send-min-num');
    var maxS = document.getElementById('auto-send-max-slider');
    var maxN = document.getElementById('auto-send-max-num');
    var skipS = document.getElementById('auto-send-skip-slider');

    function setMin(v) {
        v = Math.max(1, Math.round(Number(v) || 1));
        settings.autoSendMinInterval = v;
        if (autoSendMax() < v) settings.autoSendMaxInterval = v;
        paintAutoSendRow('auto-send-min-slider', 'auto-send-min-num', autoSendMin());
        paintAutoSendRow('auto-send-max-slider', 'auto-send-max-num', autoSendMax());
    }
    function setMax(v) {
        v = Math.max(autoSendMin(), Math.round(Number(v) || 1));
        settings.autoSendMaxInterval = v;
        paintAutoSendRow('auto-send-max-slider', 'auto-send-max-num', autoSendMax());
    }
    function commit() { manageAutoSendTimer(); throttledSaveData(); }

    if (minS) minS.addEventListener('input', function (e) { setMin(e.target.value); });
    if (minS) minS.addEventListener('change', commit);
    if (minN) minN.addEventListener('change', function () { setMin(minN.value); commit(); });
    if (maxS) maxS.addEventListener('input', function (e) { setMax(e.target.value); });
    if (maxS) maxS.addEventListener('change', commit);
    if (maxN) maxN.addEventListener('change', function () { setMax(maxN.value); commit(); });
    if (skipS) skipS.addEventListener('input', function (e) {
        var v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
        settings.autoSendSkipChance = v;
        var lab = document.getElementById('auto-send-skip-value');
        if (lab) lab.textContent = v + '%';
    });
    if (skipS) skipS.addEventListener('change', commit);
})();

/* v97：回复条数 */
(function bindReplyCount() {
    var minS = document.getElementById('reply-count-min-slider');
    var maxS = document.getElementById('reply-count-max-slider');
    var maxN = document.getElementById('reply-count-max-num');
    var minLab = document.getElementById('reply-count-min-value');

    function rcMin() {
        var v = Number(settings.replyCountMin);
        if (!isFinite(v) || v < 1) v = 1;
        return Math.max(1, Math.round(v));
    }
    function rcMax() {
        var v = Number(settings.replyCountMax);
        if (!isFinite(v) || v < 1) v = 3;
        return Math.max(rcMin(), Math.round(v));
    }
    function paint() {
        if (minS) minS.value = Math.min(rcMin(), Number(minS.max) || 30);
        if (minLab) minLab.textContent = rcMin() + ' 条';
        if (maxS) maxS.value = Math.min(rcMax(), Number(maxS.max) || 30);
        if (maxN) maxN.value = rcMax();
    }
    function setMin(v) {
        v = Math.max(1, Math.round(Number(v) || 1));
        settings.replyCountMin = v;
        if (rcMax() < v) settings.replyCountMax = v;
        paint();
    }
    function setMax(v) {
        v = Math.max(rcMin(), Math.round(Number(v) || rcMin()));
        settings.replyCountMax = v;
        paint();
    }
    if (minS) minS.addEventListener('input', function (e) { setMin(e.target.value); throttledSaveData(); });
    if (maxS) maxS.addEventListener('input', function (e) { setMax(e.target.value); throttledSaveData(); });
    if (maxN) maxN.addEventListener('change', function () { setMax(maxN.value); throttledSaveData(); });
    window.__ovoPaintReplyCount = paint;
    paint();
})();

/* v97：各功能概率（拼字卡 / 表情 / 颜文字 / 来电） */
(function bindChances() {
    var map = [
        ['pinyin-card-prob-slider', 'pinyin-card-prob-value', 'pinyinCardChance', 30],
        ['emoji-mix-prob-slider', 'emoji-mix-prob-value', 'emojiMixChance', 20],
        ['kaomoji-mix-prob-slider', 'kaomoji-mix-prob-value', 'kaomojiMixChance', 25],
        ['call-prob-slider', 'call-prob-value', 'callChance', 25]
    ];
    map.forEach(function (row) {
        var s = document.getElementById(row[0]);
        var lab = document.getElementById(row[1]);
        var key = row[2];
        var fb = row[3];
        var cur = Number(settings[key]);
        if (!isFinite(cur) || cur < 0) cur = fb;
        cur = Math.max(0, Math.min(100, cur));
        if (settings[key] === undefined || settings[key] === null) settings[key] = cur;
        if (s) s.value = cur;
        if (lab) lab.textContent = cur + '%';
        if (!s) return;
        s.addEventListener('input', function (e) {
            var v = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
            settings[key] = v;
            if (lab) lab.textContent = v + '%';
        });
        s.addEventListener('change', function () { throttledSaveData(); });
    });
    window.__ovoPaintChances = function () {
        map.forEach(function (row) {
            var s = document.getElementById(row[0]);
            var lab = document.getElementById(row[1]);
            var v = Number(settings[row[2]]);
            if (!isFinite(v)) v = row[3];
            if (s) s.value = Math.max(0, Math.min(100, v));
            if (lab) lab.textContent = Math.round(v) + '%';
        });
    };
})();

// 拼字卡设置
const pinyinCardSettings = document.getElementById('pinyin-card-settings');
const pinyinCardMinSlider = document.getElementById('pinyin-card-min-slider');
const pinyinCardMinValue = document.getElementById('pinyin-card-min-value');
const pinyinCardMaxSlider = document.getElementById('pinyin-card-max-slider');
const pinyinCardMaxValue = document.getElementById('pinyin-card-max-value');

const updatePinyinCardUI = () => {
    if (pinyinCardSettings) pinyinCardSettings.style.display = settings.pinyinCardEnabled ? 'block' : 'none';
    if (pinyinCardMinSlider) {
        const minVal = settings.pinyinCardMin || 2;
        pinyinCardMinSlider.value = minVal;
        pinyinCardMinValue.textContent = minVal + '句';
    }
    if (pinyinCardMaxSlider) {
        const maxVal = settings.pinyinCardMax || 3;
        pinyinCardMaxSlider.value = maxVal;
        pinyinCardMaxValue.textContent = maxVal + '句';
    }
};
updatePinyinCardUI();

if (pinyinCardMinSlider) {
    pinyinCardMinSlider.addEventListener('input', (e) => {
        let val = parseInt(e.target.value);
        if (val > (settings.pinyinCardMax || 3)) {
            val = settings.pinyinCardMax || 3;
            pinyinCardMinSlider.value = val;
        }
        settings.pinyinCardMin = val;
        pinyinCardMinValue.textContent = val + '句';
    });
    pinyinCardMinSlider.addEventListener('change', () => { throttledSaveData(); });
}

if (pinyinCardMaxSlider) {
    pinyinCardMaxSlider.addEventListener('input', (e) => {
        let val = parseInt(e.target.value);
        if (val < (settings.pinyinCardMin || 2)) {
            val = settings.pinyinCardMin || 2;
            pinyinCardMaxSlider.value = val;
        }
        settings.pinyinCardMax = val;
        pinyinCardMaxValue.textContent = val + '句';
    });
    pinyinCardMaxSlider.addEventListener('change', () => { throttledSaveData(); });
}

// 摸鱼自动生成设置
const moyuAutoGenerateToggle = document.getElementById('moyu-auto-generate-toggle');
const moyuAutoGenerateControl = document.getElementById('moyu-auto-generate-control');
const moyuAutoGenerateSlider = document.getElementById('moyu-auto-generate-slider');
const moyuAutoGenerateValue = document.getElementById('moyu-auto-generate-value');

const updateMoyuAutoGenerateUI = () => {
    if (moyuAutoGenerateToggle) {
        moyuAutoGenerateToggle.classList.toggle('active', !!settings.moyuAutoGenerateEnabled);
    }
    if (moyuAutoGenerateControl) {
        moyuAutoGenerateControl.style.display = settings.moyuAutoGenerateEnabled ? "flex" : "none";
    }
    const currentVal = settings.moyuAutoGenerateInterval || 60;
    if (moyuAutoGenerateSlider) {
        moyuAutoGenerateSlider.value = currentVal;
    }
    if (moyuAutoGenerateValue) {
        moyuAutoGenerateValue.textContent = `${currentVal}秒`;
    }
};

updateMoyuAutoGenerateUI();

if (moyuAutoGenerateToggle) {
    moyuAutoGenerateToggle.addEventListener('click', () => {
        settings.moyuAutoGenerateEnabled = !settings.moyuAutoGenerateEnabled;
        updateMoyuAutoGenerateUI();
        manageMoyuAutoGenerateTimer();
        throttledSaveData();
        showNotification(`摸鱼自动生成已${settings.moyuAutoGenerateEnabled ? '开启' : '关闭'}`, 'success');
    });
}

if (moyuAutoGenerateSlider) {
    moyuAutoGenerateSlider.value = settings.moyuAutoGenerateInterval || 60;
    moyuAutoGenerateSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.moyuAutoGenerateInterval = val;
        if (moyuAutoGenerateValue) {
            moyuAutoGenerateValue.textContent = `${val}秒`;
        }
    });
    moyuAutoGenerateSlider.addEventListener('change', () => {
        manageMoyuAutoGenerateTimer();
        throttledSaveData();
    });
}

// 摸鱼显示详情设置
const moyuShowDetailToggle = document.getElementById('moyu-show-detail-toggle');

const updateMoyuShowDetailUI = () => {
    if (moyuShowDetailToggle) {
        moyuShowDetailToggle.classList.toggle('active', !!settings.moyuShowDetail);
    }
};

updateMoyuShowDetailUI();

if (moyuShowDetailToggle) {
    moyuShowDetailToggle.addEventListener('click', () => {
        settings.moyuShowDetail = !settings.moyuShowDetail;
        updateMoyuShowDetailUI();
        throttledSaveData();
        showNotification(`显示具体信息已${settings.moyuShowDetail ? '开启' : '关闭'}`, 'success');
    });
}

// 信封投递设置
const envelopeAutoSendToggle = document.getElementById('envelope-auto-send-toggle');
const envelopeAutoSendSettings = document.getElementById('envelope-auto-send-settings');
const envelopeAutoSendMinValSlider = document.getElementById('envelope-auto-send-min-val-slider');
const envelopeAutoSendMinUnit = document.getElementById('envelope-auto-send-min-unit');
const envelopeAutoSendMinValDisplay = document.getElementById('envelope-auto-send-min-val-display');
const envelopeAutoSendMaxValSlider = document.getElementById('envelope-auto-send-max-val-slider');
const envelopeAutoSendMaxUnit = document.getElementById('envelope-auto-send-max-unit');
const envelopeAutoSendMaxValDisplay = document.getElementById('envelope-auto-send-max-val-display');
const envelopeCustomRuleToggle = document.getElementById('envelope-custom-rule-toggle');
const envelopeCustomRuleSettings = document.getElementById('envelope-custom-rule-settings');
const envelopeReplyMinValSlider = document.getElementById('envelope-reply-min-val-slider');
const envelopeReplyMinUnit = document.getElementById('envelope-reply-min-unit');
const envelopeReplyMinValDisplay = document.getElementById('envelope-reply-min-val-display');
const envelopeReplyMaxValSlider = document.getElementById('envelope-reply-max-val-slider');
const envelopeReplyMaxUnit = document.getElementById('envelope-reply-max-unit');
const envelopeReplyMaxValDisplay = document.getElementById('envelope-reply-max-val-display');
const envelopeReplyMinSentencesSlider = document.getElementById('envelope-reply-min-sentences-slider');
const envelopeReplyMinSentencesValue = document.getElementById('envelope-reply-min-sentences-value');
const envelopeReplyMaxSentencesSlider = document.getElementById('envelope-reply-max-sentences-slider');
const envelopeReplyMaxSentencesValue = document.getElementById('envelope-reply-max-sentences-value');

const unitLabelMap = { minutes: '分钟', hours: '小时', days: '天' };
const unitToMs = { minutes: 60 * 1000, hours: 60 * 60 * 1000, days: 24 * 60 * 60 * 1000 };

function getEnvelopeMinMs() {
    return (settings.envelopeReplyMinVal || 10) * (unitToMs[settings.envelopeReplyMinUnit] || unitToMs.hours);
}
function getEnvelopeMaxMs() {
    return (settings.envelopeReplyMaxVal || 24) * (unitToMs[settings.envelopeReplyMaxUnit] || unitToMs.hours);
}

const updateEnvelopeSettingsUI = () => {
    if (envelopeAutoSendToggle) {
        envelopeAutoSendToggle.classList.toggle('active', !!settings.envelopeAutoSendEnabled);
    }
    if (envelopeAutoSendSettings) {
        envelopeAutoSendSettings.style.display = settings.envelopeAutoSendEnabled ? 'block' : 'none';
    }
    if (envelopeCustomRuleToggle) {
        envelopeCustomRuleToggle.classList.toggle('active', !!settings.envelopeCustomRuleEnabled);
    }
    if (envelopeCustomRuleSettings) {
        envelopeCustomRuleSettings.style.display = settings.envelopeCustomRuleEnabled ? 'block' : 'none';
    }
    // 更新时空来信间隔滑块
    const autoMinV = settings.envelopeAutoSendMinVal || 1;
    const autoMaxV = settings.envelopeAutoSendMaxVal || 3;
    const autoMinU = settings.envelopeAutoSendMinUnit || 'hours';
    const autoMaxU = settings.envelopeAutoSendMaxUnit || 'hours';
    if (envelopeAutoSendMinValSlider) envelopeAutoSendMinValSlider.value = Math.min(autoMinV, 10);
    if (envelopeAutoSendMinUnit) envelopeAutoSendMinUnit.value = autoMinU;
    if (envelopeAutoSendMinValDisplay) envelopeAutoSendMinValDisplay.textContent = autoMinV + unitLabelMap[autoMinU];
    if (envelopeAutoSendMaxValSlider) envelopeAutoSendMaxValSlider.value = Math.min(autoMaxV, 10);
    if (envelopeAutoSendMaxUnit) envelopeAutoSendMaxUnit.value = autoMaxU;
    if (envelopeAutoSendMaxValDisplay) envelopeAutoSendMaxValDisplay.textContent = autoMaxV + unitLabelMap[autoMaxU];
    // 更新回信间隔滑块
    const minV = settings.envelopeReplyMinVal || 10;
    const maxV = settings.envelopeReplyMaxVal || 24;
    const minU = settings.envelopeReplyMinUnit || 'hours';
    const maxU = settings.envelopeReplyMaxUnit || 'hours';
    if (envelopeReplyMinValSlider) envelopeReplyMinValSlider.value = Math.min(minV, 10);
    if (envelopeReplyMinUnit) envelopeReplyMinUnit.value = minU;
    if (envelopeReplyMinValDisplay) envelopeReplyMinValDisplay.textContent = minV + unitLabelMap[minU];
    if (envelopeReplyMaxValSlider) envelopeReplyMaxValSlider.value = Math.min(maxV, 10);
    if (envelopeReplyMaxUnit) envelopeReplyMaxUnit.value = maxU;
    if (envelopeReplyMaxValDisplay) envelopeReplyMaxValDisplay.textContent = maxV + unitLabelMap[maxU];
    // 更新回信句数滑块
    const minS = settings.envelopeReplyMinSentences || 8;
    const maxS = settings.envelopeReplyMaxSentences || 12;
    if (envelopeReplyMinSentencesSlider) envelopeReplyMinSentencesSlider.value = minS;
    if (envelopeReplyMinSentencesValue) envelopeReplyMinSentencesValue.textContent = minS + '句';
    if (envelopeReplyMaxSentencesSlider) envelopeReplyMaxSentencesSlider.value = maxS;
    if (envelopeReplyMaxSentencesValue) envelopeReplyMaxSentencesValue.textContent = maxS + '句';
    // 更新提示文本中的梦角昵称
    const envelopeAutoSendHint = document.getElementById('envelope-auto-send-hint');
    if (envelopeAutoSendHint) {
        const pName = (typeof settings !== 'undefined' && settings.partnerName) ? settings.partnerName : '梦角';
        envelopeAutoSendHint.textContent = '开启后，' + pName + '会随机主动写信';
    }
};

updateEnvelopeSettingsUI();

if (envelopeAutoSendToggle) {
    envelopeAutoSendToggle.addEventListener('click', () => {
        settings.envelopeAutoSendEnabled = !settings.envelopeAutoSendEnabled;
        updateEnvelopeSettingsUI();
        throttledSaveData();
        if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer();
        showNotification(`主动写信已${settings.envelopeAutoSendEnabled ? '开启' : '关闭'}`, 'success');
    });
}

// 时空来信间隔 - 最少
if (envelopeAutoSendMinValSlider) {
    envelopeAutoSendMinValSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeAutoSendMinVal = val;
        if (envelopeAutoSendMinValDisplay) envelopeAutoSendMinValDisplay.textContent = val + unitLabelMap[settings.envelopeAutoSendMinUnit || 'hours'];
    });
    envelopeAutoSendMinValSlider.addEventListener('change', () => { throttledSaveData(); if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer(); });
}
if (envelopeAutoSendMinUnit) {
    envelopeAutoSendMinUnit.addEventListener('change', (e) => {
        settings.envelopeAutoSendMinUnit = e.target.value;
        if (envelopeAutoSendMinValDisplay) envelopeAutoSendMinValDisplay.textContent = (settings.envelopeAutoSendMinVal || 1) + unitLabelMap[settings.envelopeAutoSendMinUnit];
        throttledSaveData();
        if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer();
    });
}

// 时空来信间隔 - 最多
if (envelopeAutoSendMaxValSlider) {
    envelopeAutoSendMaxValSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeAutoSendMaxVal = val;
        if (envelopeAutoSendMaxValDisplay) envelopeAutoSendMaxValDisplay.textContent = val + unitLabelMap[settings.envelopeAutoSendMaxUnit || 'hours'];
    });
    envelopeAutoSendMaxValSlider.addEventListener('change', () => { throttledSaveData(); if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer(); });
}
if (envelopeAutoSendMaxUnit) {
    envelopeAutoSendMaxUnit.addEventListener('change', (e) => {
        settings.envelopeAutoSendMaxUnit = e.target.value;
        if (envelopeAutoSendMaxValDisplay) envelopeAutoSendMaxValDisplay.textContent = (settings.envelopeAutoSendMaxVal || 3) + unitLabelMap[settings.envelopeAutoSendMaxUnit];
        throttledSaveData();
        if (typeof manageEnvelopeAutoSendTimer === 'function') manageEnvelopeAutoSendTimer();
    });
}

if (envelopeCustomRuleToggle) {
    envelopeCustomRuleToggle.addEventListener('click', () => {
        settings.envelopeCustomRuleEnabled = !settings.envelopeCustomRuleEnabled;
        updateEnvelopeSettingsUI();
        throttledSaveData();
        showNotification(`自定义回信规律已${settings.envelopeCustomRuleEnabled ? '开启' : '关闭'}`, 'success');
    });
}

// 回信间隔 - 最少
if (envelopeReplyMinValSlider) {
    envelopeReplyMinValSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeReplyMinVal = val;
        if (envelopeReplyMinValDisplay) envelopeReplyMinValDisplay.textContent = val + unitLabelMap[settings.envelopeReplyMinUnit || 'hours'];
    });
    envelopeReplyMinValSlider.addEventListener('change', throttledSaveData);
}
if (envelopeReplyMinUnit) {
    envelopeReplyMinUnit.addEventListener('change', (e) => {
        settings.envelopeReplyMinUnit = e.target.value;
        if (envelopeReplyMinValDisplay) envelopeReplyMinValDisplay.textContent = (settings.envelopeReplyMinVal || 10) + unitLabelMap[settings.envelopeReplyMinUnit];
        throttledSaveData();
    });
}

// 回信间隔 - 最多
if (envelopeReplyMaxValSlider) {
    envelopeReplyMaxValSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeReplyMaxVal = val;
        if (envelopeReplyMaxValDisplay) envelopeReplyMaxValDisplay.textContent = val + unitLabelMap[settings.envelopeReplyMaxUnit || 'hours'];
    });
    envelopeReplyMaxValSlider.addEventListener('change', throttledSaveData);
}
if (envelopeReplyMaxUnit) {
    envelopeReplyMaxUnit.addEventListener('change', (e) => {
        settings.envelopeReplyMaxUnit = e.target.value;
        if (envelopeReplyMaxValDisplay) envelopeReplyMaxValDisplay.textContent = (settings.envelopeReplyMaxVal || 24) + unitLabelMap[settings.envelopeReplyMaxUnit];
        throttledSaveData();
    });
}

// 回信句数滑块
if (envelopeReplyMinSentencesSlider) {
    envelopeReplyMinSentencesSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeReplyMinSentences = val;
        if (envelopeReplyMinSentencesValue) envelopeReplyMinSentencesValue.textContent = val + '句';
        if (settings.envelopeReplyMaxSentences < val) {
            settings.envelopeReplyMaxSentences = val;
            if (envelopeReplyMaxSentencesSlider) envelopeReplyMaxSentencesSlider.value = val;
            if (envelopeReplyMaxSentencesValue) envelopeReplyMaxSentencesValue.textContent = val + '句';
        }
    });
    envelopeReplyMinSentencesSlider.addEventListener('change', throttledSaveData);
}

if (envelopeReplyMaxSentencesSlider) {
    envelopeReplyMaxSentencesSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        settings.envelopeReplyMaxSentences = val;
        if (envelopeReplyMaxSentencesValue) envelopeReplyMaxSentencesValue.textContent = val + '句';
        if (settings.envelopeReplyMinSentences > val) {
            settings.envelopeReplyMinSentences = val;
            if (envelopeReplyMinSentencesSlider) envelopeReplyMinSentencesSlider.value = val;
            if (envelopeReplyMinSentencesValue) envelopeReplyMinSentencesValue.textContent = val + '句';
        }
    });
    envelopeReplyMaxSentencesSlider.addEventListener('change', throttledSaveData);
}

            const resetBgBtn = document.getElementById('reset-default-bg');
            if (resetBgBtn) {
                resetBgBtn.addEventListener('click', () => {
                    window.removeBackground && window.removeBackground();
                    renderBackgroundGallery();
                    showNotification('已移除背景图', 'success');
                });
            }
        }



        function initNewFeatureListeners() {
            const flEntry = document.getElementById('fortune-lenormand-function');
            if (flEntry) {
                flEntry.addEventListener('click', () => {
                    hideModal(DOMElements.advancedModal.modal);
                    generateFortune();
                    switchFLTab('fortune');
                    showModal(document.getElementById('fortune-lenormand-modal'));
                });
            }

            const _closeLenormandEl = document.getElementById('close-lenormand');
            if (_closeLenormandEl) _closeLenormandEl.addEventListener('click', () => {
                hideModal(document.getElementById('fortune-lenormand-modal'));
            });
    const envelopeEntryBtn = document.getElementById('envelope-function');
    if (envelopeEntryBtn) {
        envelopeEntryBtn.addEventListener('click', async () => {
            hideModal(DOMElements.advancedModal.modal);
            await loadEnvelopeData();
            await checkEnvelopeStatus();
            currentEnvTab = 'outbox';
            document.getElementById('env-tab-outbox').classList.add('active');
            document.getElementById('env-tab-inbox').classList.remove('active');
            document.getElementById('env-tab-spacetime').classList.remove('active');
            document.getElementById('env-outbox-section').style.display = 'block';
            document.getElementById('env-inbox-section').style.display = 'none';
            document.getElementById('env-spacetime-section').style.display = 'none';
            document.getElementById('env-compose-form').style.display = 'none';
            document.getElementById('env-main-close-btn').style.display = 'flex';
            renderEnvelopeLists();
            showModal(document.getElementById('envelope-modal'));
        });
    }
    const moyuEntryBtn = document.getElementById('moyu-function');
    if (moyuEntryBtn) {
        moyuEntryBtn.addEventListener('click', () => {
            hideModal(DOMElements.advancedModal.modal);
            if (typeof window.openMoyuModal === 'function') {
                window.openMoyuModal();
            }
        });
    }

    const galleryBanner = document.getElementById('gallery-banner-entry');
    if (galleryBanner) {
        galleryBanner.addEventListener('click', () => {
            window.open('https://aielin17.github.io/-/', '_blank');
        });
        galleryBanner.addEventListener('mousedown', () => { galleryBanner.style.transform = 'scale(0.97)'; });
        galleryBanner.addEventListener('mouseup', () => { galleryBanner.style.transform = 'scale(1)'; });
        galleryBanner.addEventListener('mouseleave', () => { galleryBanner.style.transform = 'scale(1)'; });
    }
const _sendEnvEl = document.getElementById('send-envelope');
if (_sendEnvEl) _sendEnvEl.addEventListener('click', handleSendEnvelope);

const _cancelEnvEl = document.getElementById('cancel-envelope');
if (_cancelEnvEl) _cancelEnvEl.addEventListener('click', () => {
    hideModal(document.getElementById('envelope-modal'));
});

// 定时发送复选框事件监听
const _scheduleSendCheckbox = document.getElementById('env-schedule-send');
const _scheduleTimeContainer = document.getElementById('env-schedule-time-container');
const _scheduleTimeInput = document.getElementById('env-schedule-time');
if (_scheduleSendCheckbox && _scheduleTimeContainer) {
    _scheduleSendCheckbox.addEventListener('change', () => {
        _scheduleTimeContainer.style.display = _scheduleSendCheckbox.checked ? 'block' : 'none';
        if (_scheduleSendCheckbox.checked && _scheduleTimeInput) {
            // 设置默认时间为明天同一时间
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
            _scheduleTimeInput.value = tomorrow.toISOString().slice(0, 16);
        }
    });
}
            const closeFortune = document.getElementById('close-fortune');
            if (closeFortune) {
                closeFortune.addEventListener('click', () => {
                    hideModal(document.getElementById('fortune-lenormand-modal'));
                });
            }


            const _batchFavEl = document.getElementById('batch-favorite-function');
            if (_batchFavEl) _batchFavEl.addEventListener('click', () => {
                hideModal(DOMElements.favoritesModal.modal);
                toggleBatchFavoriteMode();
            });

            initReplyLibraryListeners();


            
            const _statsFuncEl = document.getElementById('stats-function');
            if (_statsFuncEl) _statsFuncEl.addEventListener('click', () => {
                hideModal(DOMElements.advancedModal.modal);
                /* 统计页是整页滚动，打开前把其它还开着的面板收掉，
                   避免有残留面板盖住底部、把内容切一半 */
                document.querySelectorAll('.modal.show').forEach(function (m) {
                    if (m.id === 'stats-modal') return;
                    try { m.style.display = 'none'; m.classList.remove('show'); } catch (e) {}
                });
                renderStatsContent();
                showModal(DOMElements.statsModal.modal);
                var _sc = DOMElements.statsModal.modal.querySelector('.modal-content');
                if (_sc) _sc.scrollTop = 0;
            });

            const coinFunctionBtn = document.getElementById('coin-function');
            if (coinFunctionBtn) {
                coinFunctionBtn.addEventListener('click', () => {
                    hideModal(DOMElements.advancedModal.modal);
                    handleCoinToss();
                });
            }
        }
        function getBubbleStyleName(style) {
            const names = {
                'standard': '标准',
                'rounded': '圆角',
                'rounded-large': '大圆角',
                'square': '方形'
            };
            return names[style] || '标准';
        }


        function initDataManagementListeners() {

            const _clearStorageEl = document.getElementById('clear-storage');
            if (_clearStorageEl) _clearStorageEl.addEventListener('click', clearAllAppData);
            const creditsBtn = document.getElementById('open-credits-btn');
            if (creditsBtn) {
                creditsBtn.addEventListener('click', () => {

                    hideModal(DOMElements.dataModal.modal);


                    const disclaimerModal = document.getElementById('disclaimer-modal');


                    if (disclaimerModal) {
                        showModal(disclaimerModal);
                    }
                });
            }

        }



        DOMElements.sessionModal.managerBtn.addEventListener('click', () => {
            renderSessionList(); showModal(DOMElements.sessionModal.modal);
        });
        // 会话管理中的群聊设置按钮
        const groupChatSettingsBtn = document.getElementById('open-group-chat-settings');
        if (groupChatSettingsBtn) {
            groupChatSettingsBtn.addEventListener('click', () => {
                hideModal(DOMElements.sessionModal.modal);
                showModal(document.getElementById('group-chat-modal'));
            });
        }
        DOMElements.sessionModal.createBtn.addEventListener('click', async () => {
            await createNewSession(false);
            renderSessionList();
            showNotification('新会话已创建', 'success');
        });

        DOMElements.sessionModal.list.addEventListener('click', (e) => {
            const item = e.target.closest('.session-item');
            if (!item) return;
            const sessionId = item.dataset.id;

            /* v103：点「当前对话」直接回到聊天页 */
            if (item.classList.contains('session-current')) {
                hideModal(DOMElements.sessionModal.modal);
                if (typeof window.hideHomePage === 'function') window.hideHomePage();
                return;
            }

            if (e.target.closest('.rename')) {
                const session = sessionList.find(s => s.id === sessionId);
                const newName = prompt('输入新的会话名称:', session.name);
                if (newName && newName.trim()) {
                    session.name = newName.trim();
                    localforage.setItem(`${APP_PREFIX}sessionList`, sessionList); 
                    renderSessionList();
                    showNotification('会话已重命名', 'success');
                }
            } else if (e.target.closest('.delete')) {
                if (sessionList.length <= 1) {
                    showNotification('无法删除最后一个会话', 'warning');
                    return;
                }
                if (confirm('确定要删除此会话及其所有聊天记录吗？此操作不可恢复')) {

                    const currentSessionId = SESSION_ID;

                    sessionList = sessionList.filter(s => s.id !== sessionId);
localforage.setItem(`${APP_PREFIX}sessionList`, sessionList);

// 同时清除 AppStore 和 localforage 中该会话的所有键
Object.keys(AppStore).forEach(key => {
    if (key.startsWith(`${APP_PREFIX}${sessionId}_`)) safeRemoveItem(key);
});
localforage.keys().then(keys => {
    keys.forEach(key => {
        if (key.startsWith(`${APP_PREFIX}${sessionId}_`)) {
            localforage.removeItem(key).catch(() => {});
        }
    });
}).catch(() => {});

if (sessionId === currentSessionId) {
    const newCurrentId = sessionList[0].id;
    localforage.setItem(`${APP_PREFIX}customThemes`, customThemes);
    window.location.hash = newCurrentId;
    if (window.ovoReload) window.ovoReload('', 'session-deleted');
    else window.location.reload();
} else {
    renderSessionList();
    showNotification('会话已删除', 'success');
}
                }
            } else {

                if (sessionId !== SESSION_ID) {
                    if (confirm('切换会话将刷新页面，确定要继续吗？')) {
                        window.location.hash = sessionId;
                        if (window.ovoReload) window.ovoReload('', 'switch-session');
                        else window.location.reload();
                    }
                }
            }
        });



        function initCoreListeners() {

            DOMElements.chatContainer.addEventListener('scroll', () => {
                const container = DOMElements.chatContainer;
                if (!container) return;
                if (container.scrollTop < 50 && !isLoadingHistory && messages.length > displayedMessageCount) {
                    if (typeof loadMoreHistory === 'function') loadMoreHistory();
                }
            }, { passive: true });

            DOMElements.sendBtn.addEventListener('click', () => isBatchMode ? addToBatch(): sendMessage());

            // 回车键发送功能
            DOMElements.messageInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
                    if (settings.enterKeySendEnabled) {
                        e.preventDefault();
                        if (isBatchMode) {
                            addToBatch();
                        } else {
                            sendMessage();
                        }
                    }
                }
            });
            // 输入框高度自适应（微信风格）
            let inputHeightRAF = null;
            DOMElements.messageInput.addEventListener('input', () => {
                if (inputHeightRAF) cancelAnimationFrame(inputHeightRAF);
                inputHeightRAF = requestAnimationFrame(() => {
                    const input = DOMElements.messageInput;
                    // 保存当前滚动位置
                    const scrollTop = input.scrollTop;
                    // 重置高度以测量实际内容高度
                    input.style.height = 'auto';
                    // 计算新高度（不超过最大值120px）
                    const newHeight = Math.min(input.scrollHeight, 120);
                    input.style.height = newHeight + 'px';
                    // 恢复滚动位置
                    input.scrollTop = scrollTop;
                    // 超过最大高度时允许滚动，否则隐藏滚动条
                    if (input.scrollHeight > 120) {
                        input.style.overflowY = 'auto';
                    } else {
                        input.style.overflow = 'hidden';
                    }
                    // 自动收纳：输入时自动收起底部栏（记录输入前状态）
                    const isCollapsed = document.body.classList.contains('bottom-collapse-mode');
                    if (typeof window._collapseStateBeforeInput === 'undefined') {
                        window._collapseStateBeforeInput = isCollapsed;
                    }
                    if (!isCollapsed && typeof window._toggleBottomCollapse === 'function') {
                        window._toggleBottomCollapse();
                    }
                });
            });


            DOMElements.attachmentBtn.addEventListener('click', () => {

                const modal = document.createElement('div');
                modal.className = 'modal image-upload-modal';
                modal.style.cssText = `
            display: flex !important;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.7);
            z-index: 9999;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(8px);
            opacity: 0;
            transition: opacity 0.3s ease;
            `;

                modal.innerHTML = `
            <div class="modal-content" style="
            z-index: 10000;
            position: relative;
            background-color: var(--secondary-bg);
            border-radius: var(--radius);
            padding: 24px;
            width: 90%;
            max-width: 400px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
            transform: translateY(20px);
            opacity: 0;
            transition: all 0.3s ease;
            ">
            <div class="modal-title"><i class="fas fa-image"></i><span>发送图片</span></div>
            <div style="margin-bottom: 16px;">
            <div style="display: flex; gap: 10px; margin-bottom: 10px;">
            <button class="modal-btn modal-btn-secondary upload-mode-btn active" id="upload-image-file-btn" style="flex: 1;">选择文件</button>
            <button class="modal-btn modal-btn-secondary upload-mode-btn" id="paste-image-url-btn" style="flex: 1;">粘贴URL</button>
            </div>
            <input type="file" class="modal-input" id="image-file-input" accept="image/*">
            <input type="text" class="modal-input" id="image-url-input" placeholder="输入图片URL地址" style="display: none;">
            <div id="image-preview" style="text-align: center; margin-top: 10px; display: none;">
            <img id="preview-chat-image" style="max-width: 200px; max-height: 200px; border-radius: 8px; border: 2px solid var(--border-color);">
            </div>
            </div>
            <div class="modal-buttons">
            <button class="modal-btn modal-btn-secondary" id="cancel-image">取消</button>
            <button class="modal-btn modal-btn-primary" id="send-image" disabled>发送</button>
            </div>
            </div>
            `;

                document.body.appendChild(modal);


                setTimeout(() => {
                    modal.style.opacity = '1';
                    const content = modal.querySelector('.modal-content');
                    content.style.opacity = '1';
                    content.style.transform = 'translateY(0)';
                }, 10);

                const fileInput = document.getElementById('image-file-input');
                const urlInput = document.getElementById('image-url-input');
                const uploadBtn = document.getElementById('upload-image-file-btn');
                const pasteUrlBtn = document.getElementById('paste-image-url-btn');
                const previewDiv = document.getElementById('image-preview');
                const previewImg = document.getElementById('preview-chat-image');
                const sendBtn = document.getElementById('send-image');
                const cancelBtn = document.getElementById('cancel-image');
                const uploadModeBtns = document.querySelectorAll('.upload-mode-btn');

                let currentImageData = null;


                function switchUploadMode(isFileMode) {
                    uploadModeBtns.forEach(btn => btn.classList.remove('active'));
                    if (isFileMode) {
                        uploadBtn.classList.add('active');
                        fileInput.style.display = 'block';
                        urlInput.style.display = 'none';
                    } else {
                        pasteUrlBtn.classList.add('active');
                        fileInput.style.display = 'none';
                        urlInput.style.display = 'block';
                        urlInput.focus();
                    }

                    previewDiv.style.display = 'none';
                    sendBtn.disabled = true;
                    currentImageData = null;
                }


                uploadBtn.addEventListener('click', () => switchUploadMode(true));


                pasteUrlBtn.addEventListener('click', () => switchUploadMode(false));


                fileInput.addEventListener('change', function(e) {
                    const file = e.target.files[0];
                    if (file) {
                        if (file.size > MAX_IMAGE_SIZE) {
                            showNotification('图片大小不能超过5MB', 'error');
                            return;
                        }
                        showNotification('正在优化图片...', 'info', 1500);
                        optimizeImage(file).then(optimizedData => {
                            currentImageData = optimizedData;
                            previewImg.src = currentImageData;
                            previewDiv.style.display = 'block';
                            sendBtn.disabled = false;
                        }).catch(() => {
                            showNotification('图片处理失败', 'error');
                        });
                    }
                });


                urlInput.addEventListener('input',
                    function() {
                        const url = urlInput.value.trim();
                        if (url) {

                            if (/^(https?:\/\/.*\.(?:png|jpg|jpeg|gif|webp|bmp))$/i.test(url)) {
                                previewImg.src = url;
                                previewDiv.style.display = 'block';
                                currentImageData = url;
                                sendBtn.disabled = false;


                                const img = new Image();
                                img.onload = function() {

                                    previewImg.src = url;
                                    showNotification('图片URL有效', 'success', 1000);
                                };
                                img.onerror = function() {
                                    showNotification('图片URL无效或无法访问', 'error');
                                    sendBtn.disabled = true;
                                    previewDiv.style.display = 'none';
                                };
                                img.src = url;
                            } else {
                                sendBtn.disabled = true;
                                previewDiv.style.display = 'none';
                            }
                        } else {
                            sendBtn.disabled = true;
                            previewDiv.style.display = 'none';
                        }
                    });


                sendBtn.addEventListener('click',
                    () => {
                        if (currentImageData) {

                            addMessage({
                                id: Date.now(),
                                sender: 'user',
                                text: '',
                                timestamp: new Date(),
                                image: currentImageData,
                                status: 'sent',
                                favorited: false,
                                note: null,
                                replyTo: currentReplyTo,
                                type: 'normal'
                            });
                            playSound('send');
                            currentReplyTo = null;
                            updateReplyPreview();
                            const delayRange = settings.replyDelayMax - settings.replyDelayMin;
                            const randomDelay = settings.replyDelayMin + Math.random() * delayRange;
                            setTimeout(simulateReply, randomDelay);


                            closeModal();
                        }
                    });


                cancelBtn.addEventListener('click',
                    closeModal);


                function closeModal() {
                    modal.style.opacity = '0';
                    const content = modal.querySelector('.modal-content');
                    content.style.opacity = '0';
                    content.style.transform = 'translateY(20px)';
                    setTimeout(() => {
                        if (modal.parentNode) {
                            modal.parentNode.removeChild(modal);
                        }
                    },
                        300);
                }


                modal.addEventListener('click',
                    (e) => {
                        if (e.target === modal) {
                            closeModal();
                        }
                    });


                modal.querySelector('.modal-content').addEventListener('click',
                    (e) => {
                        e.stopPropagation();
                    });


                const handleEscKey = (e) => {
                    if (e.key === 'Escape') {
                        closeModal();
                        document.removeEventListener('keydown', handleEscKey);
                    }
                };
                document.addEventListener('keydown', handleEscKey);


                modal.addEventListener('close', () => {
                    document.removeEventListener('keydown', handleEscKey);
                });
            });


            DOMElements.imageInput.addEventListener('change', () => {
                if (DOMElements.imageInput.files.length) {
                    if (isBatchMode) {
                        showNotification('批量模式不支持图片', 'warning');
                        DOMElements.imageInput.value = '';
                    } else {
                        sendMessage();
                    }
                }
            });

            DOMElements.continueBtn.addEventListener('click', simulateReply);
            DOMElements.batchBtn.addEventListener('click', toggleBatchMode);
        }



function _applyCollapseState(on) {
    document.body.classList.toggle('bottom-collapse-mode', on);
    const csToggle = document.getElementById('bottom-collapse-cs-toggle');
    if (csToggle) csToggle.classList.toggle('active', on);
    if (!on) {
        const panel = document.getElementById('collapsed-extras-panel');
        if (panel) panel.style.display = 'none';
        const expandBtn = document.getElementById('collapse-expand-btn');
        if (expandBtn) expandBtn.classList.remove('open');
    }
}

window._toggleBottomCollapse = function() {
    const isOn = !document.body.classList.contains('bottom-collapse-mode');
    if (typeof settings !== 'undefined') settings.bottomCollapseMode = isOn;
    _applyCollapseState(isOn);
    if (typeof throttledSaveData === 'function') throttledSaveData();
    if (typeof showNotification === 'function')
        showNotification(isOn ? '底部栏已收纳 — 点击 ⌃ 展开更多' : '已退出收纳模式', 'success', 2000);
};

window.toggleCollapsedExtras = function() {
    const panel = document.getElementById('collapsed-extras-panel');
    const btn = document.getElementById('collapse-expand-btn');
    if (!panel) return;
    const willOpen = panel.style.display === 'none' || panel.style.display === '';
    panel.style.display = willOpen ? 'block' : 'none';
    if (btn) btn.classList.toggle('open', willOpen);

    function wireExtra(extraId, primaryId) {
        const extra = document.getElementById(extraId);
        const primary = document.getElementById(primaryId);
        if (extra && primary && !extra._linked) {
            extra._linked = true;
            extra.addEventListener('click', (e) => {
                e.stopPropagation();
                primary.click();
                // 点击后自动收起收纳栏
                panel.style.display = 'none';
                if (btn) btn.classList.remove('open');
            });
        }
    }
    wireExtra('combo-btn-extra', 'combo-btn');
    wireExtra('batch-btn-extra', 'batch-btn');

    // 为相册按钮添加点击后自动收起
    const attachExtra = document.getElementById('attachment-btn-extra');
    if (attachExtra && !attachExtra._autoCollapse) {
        attachExtra._autoCollapse = true;
        attachExtra.addEventListener('click', () => {
            setTimeout(() => {
                panel.style.display = 'none';
                if (btn) btn.classList.remove('open');
            }, 50);
        });
    }
};

window.exitCollapseMode = function() {
    if (typeof settings !== 'undefined') settings.bottomCollapseMode = false;
    _applyCollapseState(false);
    if (typeof throttledSaveData === 'function') throttledSaveData();
    if (typeof showNotification === 'function') showNotification('已退出收纳模式', 'success', 2000);
};

(function initCollapseMode() {
    function tryApply() {
        if (typeof settings !== 'undefined') {
            if (settings.bottomCollapseMode) _applyCollapseState(true);
        } else {
            setTimeout(tryApply, 300);
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', tryApply);
    } else {
        setTimeout(tryApply, 400);
    }
})();
