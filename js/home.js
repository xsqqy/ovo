/**
 * 主页模块 - 同心账单
 * 负责主页的显示、自定义设置、功能导航等
 */

(function() {
    'use strict';

    // ========== 全局状态 ==========
    let currentAvatarTarget = 'me';
    let currentProfileTarget = 'me';
    let currentIconTarget = null;

    // ========== 主页绑定会话存储路由 ==========
    // 开关状态始终全局存储（不随会话变化）
    let homeSessionBindEnabled = AppStore.getItem('home_session_bind') === 'true';

    /**
     * 获取 Home 存储键名
     * 开启绑定会话时：键名带 SESSION_ID 前缀，按会话隔离
     * 关闭时：使用原始全局键名
     */
    function homeKey(key) {
        if (homeSessionBindEnabled && window.SESSION_ID) {
            return `home_${window.SESSION_ID}_${key}`;
        }
        return key;
    }

    /** 读取 Home 设置（自动路由） */
    function homeGetItem(key) {
        return AppStore.getItem(homeKey(key));
    }

    /** 写入 Home 设置（自动路由） */
    function homeSetItem(key, value) {
        AppStore.setItem(homeKey(key), value);
    }

    /** 读取大容量设置（优先 localforage，回退 AppStore） */
    async function homeGetLargeItem(key) {
        const k = homeKey(key);
        if (typeof localforage !== 'undefined') {
            const val = await localforage.getItem(k);
            if (val !== null) return val;
        }
        return AppStore.getItem(k);
    }

    /** 写入大容量设置（使用 localforage） */
    function homeSetLargeItem(key, value) {
        if (typeof localforage !== 'undefined') {
            return localforage.setItem(homeKey(key), value);
        }
        AppStore.setItem(homeKey(key), value);
        return Promise.resolve();
    }

    /** 删除 Home 设置（自动路由） */
    function homeRemoveItem(key) {
        AppStore.removeItem(homeKey(key));
    }

    /** 读取全局 Home 设置（不受开关影响） */
    function homeGetGlobal(key) {
        return AppStore.getItem(key);
    }

    /** 写入全局 Home 设置（不受开关影响） */
    function homeSetGlobal(key, value) {
        // 同时写入 AppStore 和 localforage，确保各模块都能读取
        try {
            AppStore.setItem(key, value);
        } catch(e) {}
        if (typeof localforage !== 'undefined') {
            localforage.setItem(key, value).catch(() => {});
        }
        // 派发事件，通知其他模块数据已更新
        window.dispatchEvent(new CustomEvent('homeGlobalUpdated', { detail: { key, value } }));
    }

    // 暴露到全局供其他模块（如朋友圈）使用
    window.homeGetGlobal = homeGetGlobal;
    window.homeSetGlobal = homeSetGlobal;
    window.homeGetItem = homeGetItem;

    /** 删除全局 Home 设置（不受开关影响） */
    function homeRemoveGlobal(key) {
        AppStore.removeItem(key);
    }

    /** 读取预设列表（使用 localforage，支持大容量） */
    function homeGetPresets(key) {
        if (typeof localforage !== 'undefined') {
            return localforage.getItem(key);
        }
        return Promise.resolve(JSON.parse(AppStore.getItem(key) || '[]'));
    }

    /** 保存预设列表（使用 localforage，支持大容量） */
    function homeSetPresets(key, value) {
        if (typeof localforage !== 'undefined') {
            return localforage.setItem(key, value);
        }
        AppStore.setItem(key, JSON.stringify(value));
        return Promise.resolve();
    }

    // ========== 预设配置 ==========
    const bgPresets = {
        default: 'linear-gradient(135deg, #f5f0f9 0%, #faf8fb 50%, #f8f6f9 100%)',
        sunset: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
        ocean: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
        lavender: 'linear-gradient(135deg, #e8d5f5 0%, #f5e6cc 100%)',
        forest: 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)',
        night: 'linear-gradient(135deg, #2c3e50 0%, #4ca1af 100%)'
    };

    const pageBgPresets = {        default: 'linear-gradient(135deg, #fafafa 0%, #f5f0f9 100%)',
        pink: 'linear-gradient(135deg, #fff5f5 0%, #ffe0e6 100%)',
        blue: 'linear-gradient(135deg, #f0f7ff 0%, #e0f0ff 100%)',
        green: 'linear-gradient(135deg, #f0fff4 0%, #e0f5e8 100%)',
        purple: 'linear-gradient(135deg, #f8f5ff 0%, #f0e8ff 100%)',
        warm: 'linear-gradient(135deg, #fff8f0 0%, #fff0e0 100%)'
    };

    const themePresets = {
        default: { title: '#3a3a3a', subtitle: '#8a8a8a', accent: '#b8a9c9', time: '#8a8a8a', iconColor: '#6b5b7b', iconBg: '#ffffff', iconBorder: '#f0f0f0' },
        sakura:  { title: '#5a3e3e', subtitle: '#c48b8b', accent: '#f8bbd0', time: '#8a8a8a', iconColor: '#8b5a5a', iconBg: '#fff5f5', iconBorder: '#fce4ec' },
        ocean:   { title: '#2c4a5a', subtitle: '#6a9fb5', accent: '#a8d8ea', time: '#8a8a8a', iconColor: '#4a7a9a', iconBg: '#f0f9ff', iconBorder: '#e0f0ff' },
        forest:  { title: '#2e4a2e', subtitle: '#6b9b6b', accent: '#a8d5a8', time: '#8a8a8a', iconColor: '#4a7a4a', iconBg: '#f0fff4', iconBorder: '#e0f5e8' },
        sunset:  { title: '#5a3a2a', subtitle: '#c48b5a', accent: '#ffd4a8', time: '#8a8a8a', iconColor: '#8a5a3a', iconBg: '#fff8f0', iconBorder: '#fff0e0' },
        night:   { title: '#e0e0e0', subtitle: '#a0a0a0', accent: '#78909c', time: '#8a8a8a', iconColor: '#a0a0b0', iconBg: '#2a2a3a', iconBorder: '#3a3a4a' }
    };

    const defaultAppIcons = {
        chat: '<i class="fas fa-comment-alt"></i>',
        mailbox: '<i class="fas fa-envelope"></i>',
        moyu: '<i class="fas fa-fish"></i>',
        'call-records': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="width:26px;height:26px;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
        diary: '<i class="fas fa-clipboard-list"></i>',
        fortune: '<i class="fas fa-star-and-crescent"></i>',
        mood: '<i class="fas fa-calendar-day"></i>',
        calendar: '<i class="fas fa-calendar-alt"></i>',
        decide: '<i class="fas fa-balance-scale"></i>',
        stats: '<i class="fas fa-chart-bar"></i>',
        accounting: '<i class="fas fa-coins"></i>',
        shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
        'gift-cabinet': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>',
        pet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3.1-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v1"/><path d="M16 14v1"/><path d="M12 14v1"/><path d="M12 18c1.5 0 2-1 2-1"/></svg>',
        'ta-phone': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2.5"/><line x1="10" y1="18" x2="14" y2="18"/></svg>',
        map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>'
    };

    const appNameDefaults = {
        shop: '商城', chat: '聊天', mailbox: '信封投递', moyu: '摸鱼小记', 'call-records': '通讯记录',
        diary: '朝夕心记', fortune: '运势占卜', mood: '心晴手帐', calendar: '日历', decide: '抉择',
        'gift-cabinet': '礼物柜', stats: '消息统计', accounting: '同心记账', pet: '萌宠屋',
        'ta-phone': 'TA的手机', map: 'Zmilk地图'
    };

    const defaultAppOrder = ['shop', 'chat', 'mailbox', 'moyu', 'call-records', 'diary', 'fortune', 'mood', 'calendar', 'decide', 'gift-cabinet', 'stats', 'accounting', 'pet', 'ta-phone', 'map'];
    let appOrder = [...defaultAppOrder];
    let isEditMode = false;

    let currentTheme = { ...themePresets.default };
    let customAppIcons = {};
    let profileData = {
        me: {
            name: '我',
            id: '@my_profile',
            avatar: 'assets/avatar-me.jpg',
            signature: '"今天也要好好生活"',
            startDate: '' // 留空则默认从会话开始第一天计算
        },
        partner: {
            name: '梦角',
            id: '@dream_partner',
            avatar: 'assets/avatar-partner.jpg',
            signature: '"和你在一起的每一天都很开心"',
            startDate: '' // 留空则默认从会话开始第一天计算
        }
    };

    /**
     * 计算在一起天数
     * @param {string} startDate - 自定义开始日期 (YYYY-MM-DD)
     * @returns {number} 在一起天数
     */
    function calculateTogetherDays(startDate) {
        let start;
        if (startDate) {
            start = new Date(startDate);
        } else {
            // 默认从会话开始第一天计算（从全局获取 sessionList）
            const sessions = typeof window.sessionList !== 'undefined' ? window.sessionList : 
                            (typeof sessionList !== 'undefined' ? sessionList : null);
            const firstSession = sessions && sessions.length > 0 
                ? sessions[sessions.length - 1] 
                : null;
            if (firstSession && firstSession.createdAt) {
                start = new Date(firstSession.createdAt);
            } else {
                start = new Date(); // 如果没有会话，从今天开始
            }
        }
        const today = new Date();
        const diffTime = today - start;
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        return Math.max(0, diffDays + 1); // 至少为1天
    }

    // ========== 时间更新 ==========
    function updateTime() {
        const timeEl = document.getElementById('home-time-display');
        const dateEl = document.getElementById('home-date-display');
        if (!timeEl || !dateEl) return;

        const now = new Date();
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        timeEl.textContent = `${hours}:${minutes}`;

        const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
        const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        dateEl.textContent = `${months[now.getMonth()]}${now.getDate()}日 ${days[now.getDay()]}`;
    }

    /* v139 性能：主屏时间只需要精确到分钟，改成“对齐到下一分钟”的单次定时器，
       不再每秒唤醒一次页面。 */
    let homeClockTimer = null;
    function startHomeClock() {
        updateTime();
        if (homeClockTimer) clearTimeout(homeClockTimer);
        const now = new Date();
        const rest = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds());
        homeClockTimer = setTimeout(() => {
            homeClockTimer = null;
            if (document.hidden) return;              // 后台彻底停摆，回前台再对齐
            updateTime();
            startHomeClock();
        }, Math.max(300, rest + 30));
    }
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) startHomeClock();
        else if (homeClockTimer) { clearTimeout(homeClockTimer); homeClockTimer = null; }
    });

    // ========== 主页显示/隐藏 ==========
    window.showHomePage = function() {
        const homeContainer = document.getElementById('home-container');
        const chatArea = document.querySelector('.main-chat-area');
        const header = document.querySelector('.header');
        const inputArea = document.querySelector('.input-area-wrapper');
        const pageBg = document.getElementById('home-page-bg');

        // 允许 body 滚动
        document.body.classList.add('home-active');
        document.body.classList.remove('boot-home');

        if (homeContainer) {
            homeContainer.classList.add('active');
            homeContainer.style.display = 'flex';
        }
        if (pageBg) pageBg.style.display = 'block';
        if (chatArea) chatArea.style.display = 'none';
        if (header) header.style.display = 'none';
        if (inputArea) inputArea.style.display = 'none';

        // 隐藏加载动画
        const welcomeAnimation = document.getElementById('welcome-animation');
        if (welcomeAnimation) welcomeAnimation.style.display = 'none';

        updateTime();
    };

    window.hideHomePage = function() {
        const homeContainer = document.getElementById('home-container');
        const chatArea = document.querySelector('.main-chat-area');
        const header = document.querySelector('.header');
        const inputArea = document.querySelector('.input-area-wrapper');
        const pageBg = document.getElementById('home-page-bg');

        // 恢复 body 不滚动
        document.body.classList.remove('home-active');

        if (homeContainer) {
            homeContainer.classList.remove('active');
            homeContainer.style.display = 'none';
        }
        if (pageBg) pageBg.style.display = 'none';
        if (chatArea) chatArea.style.display = '';
        if (header) header.style.display = '';
        if (inputArea) inputArea.style.display = '';
        /* v103：桌面期间聊天区不渲染，回到聊天时补一次，避免进来一片空白 */
        try { if (typeof renderMessages === 'function' && window.__ovoDataReady) renderMessages(); } catch (e) { }
    };

    // ========== 萌宠屋页面切换 ==========

    window.showPetPage = function() {
        const homeContainer = document.getElementById('home-container');
        const petContainer = document.getElementById('pet-container');
        const chatArea = document.querySelector('.main-chat-area');
        const header = document.querySelector('.header');
        const inputArea = document.querySelector('.input-area-wrapper');
        const storyScreen = document.getElementById('story-screen');
        const gameScreen = document.getElementById('game-screen');

        // 隐藏主页
        if (homeContainer) {
            homeContainer.classList.remove('active');
            homeContainer.style.display = 'none';
        }
        // 隐藏聊天区域
        if (chatArea) chatArea.style.display = 'none';
        if (header) header.style.display = 'none';
        if (inputArea) inputArea.style.display = 'none';

        // 允许 body 滚动
        document.body.classList.add('home-active');

        // 显示萌宠屋
        if (petContainer) {
            petContainer.style.display = 'block';
        }

        // 判断是否有存档（只要存档中有currentPet就跳过剧情）
        const savedDataRaw = AppStore.getItem('pixelPetGame');
        let hasValidSave = false;
        if (savedDataRaw) {
            try {
                const savedData = JSON.parse(savedDataRaw);
                hasValidSave = savedData && savedData.currentPet;
            } catch(e) {}
        }

        if (hasValidSave) {
            // 有存档，直接显示游戏界面（只在未显示时才切换，避免弹窗被重置）
            if (gameScreen && !gameScreen.classList.contains('active')) {
                if (storyScreen) storyScreen.classList.remove('active');
                gameScreen.classList.add('active');
            }
        } else {
            // 无存档，显示剧情界面
            if (gameScreen) gameScreen.classList.remove('active');
            if (storyScreen) storyScreen.classList.add('active');
            
            // 立即绑定故事框点击事件
            const storyBox = document.getElementById('story-box');
            const storyText = document.getElementById('story-text');
            if (storyBox && storyText && !window._storyBoxBound) {
                window._storyBoxBound = true;
                window._currentStoryIndex = 0;
                storyText.textContent = "在一个阳光明媚的下午，你和爱人走在回家的路上...";
                storyBox.addEventListener('click', function() {
                    const STORY_TEXTS = [
                        "在一个阳光明媚的下午，你和爱人走在回家的路上...",
                        "路过街角时，你听到一阵细微的叫声从草丛中传来",
                        "拨开枝叶，你发现了几只毛茸茸的小家伙正眨着眼睛看着你",
                        "它们看起来又饿又累，似乎是被遗弃在这里",
                        "你蹲下身，轻轻伸出手...",
                        "小家伙们犹豫了一下，然后慢慢靠近你",
                        "那一刻，你决定给它们一个温暖的家"
                    ];
                    window._currentStoryIndex++;
                    if (window._currentStoryIndex < STORY_TEXTS.length) {
                        storyText.style.opacity = '0';
                        setTimeout(() => {
                            storyText.textContent = STORY_TEXTS[window._currentStoryIndex];
                            storyText.style.opacity = '1';
                        }, 200);
                    } else {
                        storyScreen.classList.remove('active');
                        document.getElementById('transition-screen').classList.add('active');
                    }
                });
            }
        }

        // 初始化宠物游戏（每次都调用init，init内部会判断是否需要绑定事件）
        setTimeout(() => {
            try {
                if (typeof window.initPetGame === 'function') {
                    window.initPetGame();
                }
            } catch (e) {
                console.error('initPetGame error:', e);
            }
        }, 100);
    };

    // 确保萌宠屋所需的全局函数始终可用（防止pet-game.js未加载完成时点击无响应）
    if (!window.showPetSelection) {
        window.showPetSelection = function() {
            const transitionScreen = document.getElementById('transition-screen');
            const startScreen = document.getElementById('start-screen');
            if (transitionScreen) transitionScreen.classList.remove('active');
            if (startScreen) startScreen.classList.add('active');
        };
    }
    if (!window.selectPet) {
        window.selectPet = function(type) {
            // 高亮选中的宠物卡片
            document.querySelectorAll('.pet-container .pet-card').forEach(c => c.classList.remove('selected'));
            const card = document.querySelector(`.pet-container .pet-card[data-pet="${type}"]`);
            if (card) card.classList.add('selected');
            window._selectedPetType = type;
            // 显示取名弹窗
            const nameModal = document.getElementById('name-modal');
            const petTypes = window.PET_TYPES || {};
            const petInfo = petTypes[type] || {};
            if (nameModal) {
                const imgEl = document.getElementById('name-modal-img');
                const typeEl = document.getElementById('name-modal-pet-type');
                const descEl = document.getElementById('name-modal-pet-desc');
                if (imgEl) imgEl.textContent = petInfo.emoji || '🐱';
                if (typeEl) typeEl.textContent = petInfo.name || type;
                if (descEl) descEl.textContent = petInfo.personality || '';
                nameModal.classList.add('show');
            }
        };
    }
    if (!window.startGame) {
        window.startGame = function() {
            const nameInput = document.getElementById('pet-name-input');
            const ownerInput = document.getElementById('owner-name-input');
            const petName = nameInput ? nameInput.value.trim() : '';
            const ownerName = ownerInput ? ownerInput.value.trim() : '';
            if (!petName) { alert('请给宠物取个名字'); return; }
            // 关闭取名弹窗，等init完成后由pet-game.js接管
            const nameModal = document.getElementById('name-modal');
            if (nameModal) nameModal.classList.remove('show');
            const startScreen = document.getElementById('start-screen');
            if (startScreen) startScreen.classList.remove('active');
        };
    }
    if (!window.cancelNaming) {
        window.cancelNaming = function() {
            const nameModal = document.getElementById('name-modal');
            if (nameModal) nameModal.classList.remove('show');
        };
    }

    window.hidePetPage = function() {
        const petContainer = document.getElementById('pet-container');
        const homeContainer = document.getElementById('home-container');

        // 隐藏萌宠屋
        if (petContainer) {
            petContainer.style.display = 'none';
        }

        // 显示主页
        if (homeContainer) {
            homeContainer.classList.add('active');
            homeContainer.style.display = 'flex';
        }
        // body 滚动保持（因为还在主页）
    };

    // ========== 自定义面板 ==========
    window.openCustomizePanel = function() {
        const overlay = document.getElementById('customize-overlay');
        if (overlay) overlay.classList.add('active');
        document.body.classList.add('customize-open');
        // 更新主页绑定会话开关UI
        window.updateHomeSessionBindUI && window.updateHomeSessionBindUI();
    };

    window.closeCustomizePanel = function(e) {
        if (e && e.target !== e.currentTarget) return;
        const overlay = document.getElementById('customize-overlay');
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('customize-open');
    };

    // ========== 资料卡下半部分背景（v106：头像以下到卡片底部） ==========
    let heroBottomColor = '';
    let heroBottomImage = '';
    let heroBottomOpacity = 1;

    function heroBottomState() {
        return { color: heroBottomColor, image: heroBottomImage, opacity: heroBottomOpacity };
    }

    window.setHeroBottomColor = function (color) {
        const v = String(color || '').trim();
        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return;
        heroBottomColor = v;
        homeSetItem('home_hero_bottom_color', v);
        applyHeroBottom();
    };

    window.setHeroBottomOpacity = function (v) {
        const n = Math.max(0, Math.min(100, Number(v) || 0)) / 100;
        heroBottomOpacity = n;
        homeSetItem('home_hero_bottom_opacity', String(n));
        applyHeroBottom();
    };

    window.clearHeroBottomImage = function () {
        heroBottomImage = '';
        homeSetLargeItem('home_hero_bottom_img', '');
        applyHeroBottom();
        if (typeof showNotification === 'function') showNotification('已恢复默认下半背景', 'success', 1600);
    };

    window.clearHeroBottom = function () {
        heroBottomImage = '';
        heroBottomColor = '';
        heroBottomOpacity = 1;
        homeRemoveItem('home_hero_bottom_color');
        homeRemoveItem('home_hero_bottom_opacity');
        homeSetLargeItem('home_hero_bottom_img', '');
        applyHeroBottom();
        if (typeof showNotification === 'function') showNotification('已恢复默认下半背景', 'success', 1600);
    };

    function compressImageFile(file, maxSide) {
        return new Promise(function (resolve) {
            const reader = new FileReader();
            reader.onload = function (ev) {
                const img = new Image();
                img.onload = function () {
                    let w = img.width, h = img.height;
                    const side = maxSide || 1000;
                    if (Math.max(w, h) > side) {
                        const k = side / Math.max(w, h);
                        w = Math.round(w * k); h = Math.round(h * k);
                    }
                    try {
                        const cv = document.createElement('canvas');
                        cv.width = w; cv.height = h;
                        cv.getContext('2d').drawImage(img, 0, 0, w, h);
                        resolve(cv.toDataURL('image/jpeg', 0.86));
                    } catch (e) { resolve(String(ev.target.result || '')); }
                };
                img.onerror = function () { resolve(String(ev.target.result || '')); };
                img.src = String(ev.target.result || '');
            };
            reader.onerror = function () { resolve(''); };
            reader.readAsDataURL(file);
        });
    }

    window.uploadHeroBottom = function () {
        const input = document.getElementById('hero-bottom-upload-input');
        if (input) input.click();
    };

    window.handleHeroBottomUpload = async function (event) {
        const file = event && event.target && event.target.files && event.target.files[0];
        if (event && event.target) event.target.value = '';
        if (!file) return;
        const url = await compressImageFile(file, 1000);
        if (!url) return;
        heroBottomImage = url;
        await homeSetLargeItem('home_hero_bottom_img', url);
        applyHeroBottom();
        if (typeof showNotification === 'function') showNotification('下半背景已更新', 'success', 1600);
    };

    window.saveHeroBottomToPreset = async function () {
        if (!heroBottomImage && !heroBottomColor) {
            if (typeof showNotification === 'function') showNotification('请先设置下半背景', 'warning', 1600);
            return;
        }
        let list = await homeGetPresets('home_hero_bottom_presets');
        if (!Array.isArray(list)) list = [];
        const item = heroBottomState();
        const same = list.some(function (p) {
            return p && p.color === item.color && p.opacity === item.opacity && p.image === item.image;
        });
        if (same) {
            if (typeof showNotification === 'function') showNotification('该组合已在预设里', 'info', 1600);
            return;
        }
        list.push(item);
        if (list.length > 12) list.shift();
        await homeSetPresets('home_hero_bottom_presets', list);
        renderHeroBottomPresets();
        if (typeof showNotification === 'function') showNotification('已存为预设', 'success', 1600);
    };

    async function renderHeroBottomPresets() {
        const host = document.getElementById('hero-bottom-presets');
        if (!host) return;
        host.innerHTML = '';
        const list = await homeGetPresets('home_hero_bottom_presets');
        if (!Array.isArray(list)) return;
        list.forEach(function (p, idx) {
            const cell = document.createElement('div');
            cell.className = 'bg-preset bg-preset-custom';
            cell.style.position = 'relative';
            const layers = [];
            if (p.color) layers.push('linear-gradient(' + p.color + ',' + p.color + ')');
            if (p.image) layers.push('url(' + p.image + ') center/cover no-repeat');
            cell.style.background = layers.length ? layers.join(', ') : 'linear-gradient(135deg,#f5f0f9,#e9e3f2)';
            cell.style.opacity = String(p.opacity == null ? 1 : p.opacity);
            cell.onclick = function () {
                heroBottomColor = p.color || '';
                heroBottomImage = p.image || '';
                heroBottomOpacity = p.opacity == null ? 1 : p.opacity;
                homeSetItem('home_hero_bottom_color', heroBottomColor);
                homeSetItem('home_hero_bottom_opacity', String(heroBottomOpacity));
                homeSetLargeItem('home_hero_bottom_img', heroBottomImage);
                applyHeroBottom();
                if (typeof showNotification === 'function') showNotification('已套用预设', 'success', 1400);
            };
            const del = document.createElement('span');
            del.textContent = '×';
            del.style.cssText = 'position:absolute;top:-4px;right:-4px;width:16px;height:16px;background:#ff4757;color:#fff;border-radius:50%;font-size:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:10;';
            del.onclick = async function (e) {
                e.stopPropagation();
                const cur = await homeGetPresets('home_hero_bottom_presets');
                if (Array.isArray(cur)) { cur.splice(idx, 1); await homeSetPresets('home_hero_bottom_presets', cur); }
                renderHeroBottomPresets();
            };
            cell.appendChild(del);
            host.appendChild(cell);
        });
    }

    function applyHeroBottom() {
        const layer = document.getElementById('hero-bg-bottom');
        if (layer) {
            const parts = [];
            if (heroBottomColor) parts.push('linear-gradient(' + heroBottomColor + ',' + heroBottomColor + ')');
            if (heroBottomImage) parts.push('url(' + heroBottomImage + ') center/cover no-repeat');
            layer.style.background = parts.length ? parts.join(', ') : 'none';
            layer.style.opacity = String(heroBottomOpacity);
        }
        const picker = document.getElementById('hero-bottom-color-input');
        if (picker && heroBottomColor) picker.value = heroBottomColor;
        const val = document.getElementById('hero-bottom-color-value');
        if (val) val.textContent = heroBottomColor ? heroBottomColor.toUpperCase() : '默认';
        const op = document.getElementById('hero-bottom-opacity');
        if (op) op.value = String(Math.round(heroBottomOpacity * 100));
        const opv = document.getElementById('hero-bottom-opacity-value');
        if (opv) opv.textContent = Math.round(heroBottomOpacity * 100) + '%';
        /* 深色下半背景时，资料卡文字转白，避免灰底黑字看不清 */
        const card = document.getElementById('hero-card');
        if (card) {
            let dark = false;
            /* 透明度太低时深色层几乎看不见，文字保持黑色更稳 */
            const strong = heroBottomOpacity >= 0.45;
            if (heroBottomImage && strong) dark = true;
            else if (heroBottomColor && strong) {
                const hex = String(heroBottomColor).replace('#', '');
                const r = parseInt(hex.substr(0, 2), 16) || 0;
                const g = parseInt(hex.substr(2, 2), 16) || 0;
                const b = parseInt(hex.substr(4, 2), 16) || 0;
                dark = (0.299 * r + 0.587 * g + 0.114 * b) < 140;
            }
            card.classList.toggle('hero-band-dark', dark);
        }
    }
    window.renderHeroBottomPresets = renderHeroBottomPresets;
    window.applyHeroBottom = applyHeroBottom;

    // ========== 页面背景 ==========
    window.setPageBg = function(preset) {
        const bg = pageBgPresets[preset];
        if (!bg) return;

        const pageBg = document.getElementById('home-page-bg');
        if (pageBg) pageBg.style.background = bg;

        document.querySelectorAll('#page-bg-presets .bg-preset').forEach(el => {
            el.classList.toggle('active', el.dataset.bg === preset);
        });

        homeSetItem('home_page_bg', preset);
        
        // 同步到聊天界面
        syncBgToChat(bg);
    };

    window.uploadPageBg = function() {
        const input = document.getElementById('page-bg-upload-input');
        if (input) input.click();
    };

    window.handlePageBgUpload = function(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(e) {
            const url = e.target.result;
            const bgValue = `url(${url}) center/cover no-repeat`;
            const pageBg = document.getElementById('home-page-bg');
            if (pageBg) pageBg.style.background = bgValue;

            document.querySelectorAll('#page-bg-presets .bg-preset').forEach(el => el.classList.remove('active'));
            homeSetItem('home_page_bg_custom', url);
            homeSetItem('home_page_bg', 'custom');
            
            // 同步到聊天界面
            syncBgToChat(bgValue);
        };
        reader.readAsDataURL(file);
    };

    // ========== 保存背景到预设（使用 localforage 避免 AppStore 大小限制） ==========
    window.savePageBgToPreset = async function() {
        const pageBg = document.getElementById('home-page-bg');
        if (!pageBg) return;
        
        const currentBg = pageBg.style.background;
        if (!currentBg || currentBg === '') {
            (window.showNotification || function(){})('请先设置页面背景', 'warning');
            return;
        }
        
        // 获取当前自定义背景URL
        let savedCustomUrl = homeGetItem('home_page_bg_custom');
        if (!savedCustomUrl && currentBg.includes('url(')) {
            const match = currentBg.match(/url\(["']?([^"')]+)["']?\)/);
            if (match) savedCustomUrl = match[1];
        }
        
        if (!savedCustomUrl) {
            (window.showNotification || function(){})('当前没有自定义背景可保存', 'warning');
            return;
        }
        
        // 从 localforage 读取预设列表
        let customPresets = await homeGetPresets('home_page_bg_presets');
        if (!Array.isArray(customPresets)) customPresets = [];
        
        // 检查是否已存在
        if (customPresets.includes(savedCustomUrl)) {
            (window.showNotification || function(){})('该背景已在预设中', 'info');
            return;
        }
        
        // 最多保存10个预设
        if (customPresets.length >= 10) {
            customPresets.shift();
        }
        
        customPresets.push(savedCustomUrl);
        await homeSetPresets('home_page_bg_presets', customPresets);
        
        // 添加到UI
        renderPageBgPresets();
        (window.showNotification || function(){})('已保存到预设', 'success');
    };

    window.saveCardBgToPreset = async function() {
        const heroBg = document.getElementById('hero-bg-inner');
        if (!heroBg) return;

        const currentBg = heroBg.style.background;
        if (!currentBg || currentBg === '') {
            (window.showNotification || function(){})('请先设置卡片背景', 'warning');
            return;
        }

        // 获取当前自定义背景URL（优先从大容量存储读取）
        let savedCustomUrl = await homeGetLargeItem('home_card_bg_custom');
        if (!savedCustomUrl && currentBg.includes('url(')) {
            const match = currentBg.match(/url\(["']?([^"')]+)["']?\)/);
            if (match) savedCustomUrl = match[1];
        }
        
        if (!savedCustomUrl) {
            (window.showNotification || function(){})('当前没有自定义背景可保存', 'warning');
            return;
        }
        
        // 从 localforage 读取预设列表
        let customPresets = await homeGetPresets('home_card_bg_presets');
        if (!Array.isArray(customPresets)) customPresets = [];
        
        // 检查是否已存在
        if (customPresets.includes(savedCustomUrl)) {
            (window.showNotification || function(){})('该背景已在预设中', 'info');
            return;
        }
        
        // 最多保存10个预设
        if (customPresets.length >= 10) {
            customPresets.shift();
        }
        
        customPresets.push(savedCustomUrl);
        await homeSetPresets('home_card_bg_presets', customPresets);
        
        // 添加到UI
        renderCardBgPresets();
        (window.showNotification || function(){})('已保存到预设', 'success');
    };

    // 渲染页面背景预设
    async function renderPageBgPresets() {
        const container = document.getElementById('page-bg-presets');
        if (!container) return;
        
        // 移除旧的自定义预设
        container.querySelectorAll('.bg-preset-custom').forEach(el => el.remove());
        
        const customPresets = await homeGetPresets('home_page_bg_presets');
        if (!Array.isArray(customPresets)) return;
        
        customPresets.forEach((url, index) => {
            const preset = document.createElement('div');
            preset.className = 'bg-preset bg-preset-custom';
            preset.style.background = `url(${url}) center/cover no-repeat`;
            preset.onclick = function() {
                const pageBg = document.getElementById('home-page-bg');
                if (pageBg) pageBg.style.background = `url(${url}) center/cover no-repeat`;
                homeSetItem('home_page_bg_custom', url);
                homeSetItem('home_page_bg', 'custom');
                document.querySelectorAll('#page-bg-presets .bg-preset').forEach(el => el.classList.remove('active'));
                preset.classList.add('active');
                syncBgToChat(`url(${url}) center/cover no-repeat`);
            };
            
            // 添加删除按钮
            const deleteBtn = document.createElement('span');
            deleteBtn.innerHTML = '×';
            deleteBtn.style.cssText = 'position:absolute;top:-4px;right:-4px;width:16px;height:16px;background:#ff4757;color:#fff;border-radius:50%;font-size:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:10;';
            deleteBtn.onclick = async function(e) {
                e.stopPropagation();
                const presets = await homeGetPresets('home_page_bg_presets');
                if (Array.isArray(presets)) {
                    presets.splice(index, 1);
                    await homeSetPresets('home_page_bg_presets', presets);
                }
                renderPageBgPresets();
                (window.showNotification || function(){})('已删除预设', 'success');
            };
            preset.style.position = 'relative';
            preset.appendChild(deleteBtn);
            container.appendChild(preset);
        });
    }

    // 渲染卡片背景预设
    async function renderCardBgPresets() {
        const container = document.getElementById('bg-presets');
        if (!container) return;

        // 移除旧的自定义预设
        container.querySelectorAll('.bg-preset-custom').forEach(el => el.remove());

        // 获取当前保存的背景，用于同步 active 状态
        const savedBg = homeGetItem('home_card_bg');
        const savedCustomUrl = await homeGetLargeItem('home_card_bg_custom');

        const customPresets = await homeGetPresets('home_card_bg_presets');
        if (!Array.isArray(customPresets)) return;

        customPresets.forEach((url, index) => {
            const preset = document.createElement('div');
            preset.className = 'bg-preset bg-preset-custom';
            preset.style.background = `url(${url}) center/cover no-repeat`;

            // 同步 active 状态：如果当前保存的是这个自定义背景，标记为 active
            if (savedBg === 'custom' && savedCustomUrl === url) {
                preset.classList.add('active');
            }

            preset.onclick = async function() {
                paintCardBg(`url(${url})`);
                await homeSetLargeItem('home_card_bg_custom', url);
                homeSetItem('home_card_bg', 'custom');
                document.querySelectorAll('#bg-presets .bg-preset').forEach(el => el.classList.remove('active'));
                preset.classList.add('active');
            };

            // 添加删除按钮
            const deleteBtn = document.createElement('span');
            deleteBtn.innerHTML = '×';
            deleteBtn.style.cssText = 'position:absolute;top:-4px;right:-4px;width:16px;height:16px;background:#ff4757;color:#fff;border-radius:50%;font-size:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:10;';
            deleteBtn.onclick = async function(e) {
                e.stopPropagation();
                const presets = await homeGetPresets('home_card_bg_presets');
                if (Array.isArray(presets)) {
                    presets.splice(index, 1);
                    await homeSetPresets('home_card_bg_presets', presets);
                }
                renderCardBgPresets();
                (window.showNotification || function(){})('已删除预设', 'success');
            };
            preset.style.position = 'relative';
            preset.appendChild(deleteBtn);
            container.appendChild(preset);
        });
    }

    // ========== 卡片背景 ==========
    /* v97：卡片背景改成「内联 + CSS 变量」双通道。
       以前只写 #hero-bg-inner.style.background，一旦这个节点被桌面重排搬走/重建、
       或 polish.css 的 !important 兜底规则插队，就会静默失效（= 用户看到的「改了没反应」）。 */
    function paintCardBg(cssValue) {
        const heroBg = document.getElementById('hero-bg-inner');
        if (heroBg) heroBg.style.background = cssValue;
        try {
            document.documentElement.style.setProperty('--card-bg-image', cssValue);
            document.documentElement.setAttribute('data-card-bg', '1');
        } catch (e) {}
    }
    window.__ovoPaintCardBg = paintCardBg;

    window.setCardBg = function(preset) {
        const bg = bgPresets[preset];
        if (!bg) return;

        if (preset === 'default') {
            const heroBg = document.getElementById('hero-bg-inner');
            if (heroBg) heroBg.style.background = bg;
            try {
                document.documentElement.removeAttribute('data-card-bg');
                document.documentElement.style.removeProperty('--card-bg-image');
            } catch (e) {}
        } else {
            paintCardBg(bg);
        }

        document.querySelectorAll('#bg-presets .bg-preset').forEach(el => {
            el.classList.toggle('active', el.dataset.bg === preset);
        });

        const isDark = preset === 'night';
        document.querySelectorAll('.hero-title, .hero-subtitle').forEach(el => {
            el.style.color = isDark ? 'rgba(255,255,255,0.9)' : '';
        });

        // 同步朋友圈日夜模式
        const momentsContainer = document.getElementById('moments-container');
        if (momentsContainer) {
            momentsContainer.classList.toggle('dark-mode', isDark);
            console.log('[Home] dark mode sync:', { preset, isDark, hasClass: momentsContainer.classList.contains('dark-mode') });
            // 强制应用深色模式样式（调试用）
            if (isDark) {
                momentsContainer.style.background = '#1a1a1a';
                momentsContainer.style.color = '#e0e0e0';
            }
        }

        homeSetItem('home_card_bg', preset);
    };

    window.uploadCardBg = function() {
        const input = document.getElementById('bg-upload-input');
        if (input) input.click();
    };

    window.handleBgUpload = function(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async function(e) {
            const url = e.target.result;
            paintCardBg(`url(${url})`);

            document.querySelectorAll('#bg-presets .bg-preset').forEach(el => el.classList.remove('active'));
            // 使用大容量存储保存自定义背景 URL
            await homeSetLargeItem('home_card_bg_custom', url);
            homeSetItem('home_card_bg', 'custom');
        };
        reader.readAsDataURL(file);
    };

    // ========== 头像设置 ==========
    // 立即从 AppStore 读取，避免在 loadSavedSettings 之前使用默认值
    let avatarSyncEnabled = AppStore.getItem('home_avatar_sync') !== 'false';
    window._getAvatarSyncEnabled = () => avatarSyncEnabled;

    window.toggleAvatarSync = function() {
        avatarSyncEnabled = !avatarSyncEnabled;
        const toggle = document.getElementById('avatar-sync-toggle');
        if (toggle) {
            toggle.classList.toggle('active', avatarSyncEnabled);
        }
        AppStore.setItem('home_avatar_sync', avatarSyncEnabled ? 'true' : 'false');
    };

    // ========== 背景绑定设置 ==========
    // 立即从 AppStore 读取，避免在 loadSavedSettings 之前使用默认值
    let bgSyncEnabled = AppStore.getItem('home_bg_sync') !== 'false';
    window._getBgSyncEnabled = () => bgSyncEnabled;

    window.toggleBgSync = function() {
        bgSyncEnabled = !bgSyncEnabled;
        const toggle = document.getElementById('bg-sync-toggle');
        if (toggle) {
            toggle.classList.toggle('active', bgSyncEnabled);
        }
        AppStore.setItem('home_bg_sync', bgSyncEnabled ? 'true' : 'false');

        // 关闭绑定时，清除 chatContainer 上残留的内联背景样式
        // 以免遮挡后续通过外观设置更改的 --chat-bg-image
        if (!bgSyncEnabled) {
            const chatContainer = document.getElementById('chat-container');
            if (chatContainer) {
                chatContainer.style.removeProperty('background');
            }
        }
    };

    // ========== 主页绑定会话开关 ==========
    window.toggleHomeSessionBind = function() {
        homeSessionBindEnabled = !homeSessionBindEnabled;
        // 全局存储开关状态（不随会话变化）
        AppStore.setItem('home_session_bind', homeSessionBindEnabled ? 'true' : 'false');
        const toggle = document.getElementById('home-session-bind-toggle');
        if (toggle) {
            toggle.classList.toggle('active', homeSessionBindEnabled);
        }
        // 切换后重新加载设置（从新的存储位置读取）
        loadSavedSettings().catch(() => {});
    };

    // 更新主页绑定会话开关UI
    window.updateHomeSessionBindUI = function() {
        const toggle = document.getElementById('home-session-bind-toggle');
        if (toggle) {
            toggle.classList.toggle('active', homeSessionBindEnabled);
        }
    }

    /**
     * 同步背景到聊天界面
     */
    function syncBgToChat(bgValue) {
        if (!bgSyncEnabled) return;
        
        // 保存到聊天设置的背景（仅保存设置，不直接修改 DOM）
        if (window.settings) {
            window.settings.chatBackground = bgValue;
            // 触发保存
            if (typeof window.throttledSaveData === 'function') {
                window.throttledSaveData();
            }
        }
        
        // 不再直接修改 chatContainer.style.background，
        // 避免内联样式优先级过高，遮挡外观设置中的 --chat-bg-image
        // 聊天页背景由外观设置独立控制
        
        // 更新聊天设置中的背景显示
        const chatBgPreview = document.getElementById('chat-bg-preview');
        if (chatBgPreview) {
            chatBgPreview.style.background = bgValue;
        }
    }

    /**
     * 从聊天界面同步背景到Home
     */
    window.syncChatBgToHome = function(bgValue) {
        if (!bgSyncEnabled) return;
        
        const pageBg = document.getElementById('home-page-bg');
        if (!pageBg) return;
        
        if (!bgValue) {
            // 重置为默认背景
            pageBg.style.background = '';
            homeRemoveItem('home_page_bg_custom');
            homeRemoveItem('home_page_bg');
        } else {
            pageBg.style.background = bgValue;
            // 保存为自定义背景
            homeSetItem('home_page_bg_custom', bgValue);
            homeSetItem('home_page_bg', 'custom');
        }
    };

    window.changeAvatar = function(who) {
        currentAvatarTarget = who;
        const input = document.getElementById('avatar-upload-input');
        if (input) input.click();
    };

    window.handleAvatarUpload = function(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(e) {
            const url = e.target.result;

            const avatarEl = document.getElementById(`avatar-${currentAvatarTarget}`);
            if (avatarEl) avatarEl.src = url;

            const customizeAvatar = document.getElementById(`customize-avatar-${currentAvatarTarget}`);
            if (customizeAvatar) customizeAvatar.src = url;

            if (profileData[currentAvatarTarget]) {
                profileData[currentAvatarTarget].avatar = url;
            }

            // 头像始终全局存储（不受开关影响）
            homeSetGlobal(`home_avatar_${currentAvatarTarget}`, url);
            homeSetGlobal(`profile_${currentAvatarTarget}`, JSON.stringify(profileData[currentAvatarTarget]));

            // 头像绑定开启时：同步到聊天界面
            if (avatarSyncEnabled) {
                // 更新聊天界面头像 DOM
                const chatAvatarEl = currentAvatarTarget === 'me'
                    ? document.getElementById('my-avatar')
                    : document.getElementById('partner-avatar');
                if (chatAvatarEl) {
                    chatAvatarEl.innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
                }

                // 同步到聊天设置内存
                if (window.settings) {
                    if (currentAvatarTarget === 'me') {
                        window.settings.myAvatar = url;
                    } else {
                        window.settings.partnerAvatar = url;
                    }
                }

                // 直接保存头像到 localforage（不依赖 saveData，确保立即可用）
                const avatarKey = currentAvatarTarget === 'me' ? 'myAvatar' : 'partnerAvatar';
                if (typeof localforage !== 'undefined' && window.SESSION_ID && window.APP_PREFIX) {
                    const storageKey = `${window.APP_PREFIX}${window.SESSION_ID}_${avatarKey}`;
                    // 同时保存到 AppStore 作为同步备份
                    try {
                        AppStore.setItem(storageKey, url);
                    } catch(e) {}
                    localforage.setItem(storageKey, url).catch(() => {});
                }
            }

            // 同时触发 saveData 保存其他设置
            if (typeof window.saveData === 'function') {
                window.saveData();
            } else if (typeof window.throttledSaveData === 'function') {
                window.throttledSaveData();
            }
        };
        reader.readAsDataURL(file);
    };

    // ========== 图标颜色设置 ==========
    const iconColorPresets = {
        'default': '#6b5b7b',
        'purple': '#8b7ab8',
        'pink': '#d4849c',
        'blue': '#5a8ab8',
        'green': '#6b9b6b',
        'orange': '#c98b5a'
    };

    window.setIconColor = function(colorName) {
        const color = iconColorPresets[colorName] || iconColorPresets['default'];
        applyIconColor(color);
        homeSetItem('home_icon_color', color);
        homeSetItem('home_icon_color_name', colorName);

        // 更新预设选中状态
        document.querySelectorAll('.icon-color-preset').forEach(el => {
            el.classList.toggle('active', el.dataset.color === colorName);
        });

        // 更新颜色选择器
        const colorInput = document.getElementById('icon-color-custom');
        if (colorInput) colorInput.value = color;
    };

    window.setIconColorCustom = function(color) {
        applyIconColor(color);
        homeSetItem('home_icon_color', color);
        homeRemoveItem('home_icon_color_name');

        // 清除预设选中状态
        document.querySelectorAll('.icon-color-preset').forEach(el => {
            el.classList.remove('active');
        });
    };

    function applyIconColor(color) {
        document.documentElement.style.setProperty('--app-icon-color', color);
    }

    // ========== 签名编辑 ==========
    window.updateHeroSubtitle = function(value) {
        const subtitle = document.getElementById('hero-subtitle');
        if (subtitle) subtitle.textContent = value;
        homeSetItem('home_hero_subtitle', value);
    };

    // ========== 主题系统 ==========
    function applyTheme(name) {
        try {
            const theme = themePresets[name];
            if (!theme) {
                console.warn('Theme not found:', name);
                return;
            }

            currentTheme = { ...theme };
            renderTheme();

            document.querySelectorAll('.theme-preset').forEach(el => {
                el.classList.toggle('active', el.dataset.theme === name);
            });

            // 更新颜色选择器（注意 HTML ID 使用短横线命名）
            const colorInputMap = {
                'title': 'color-title',
                'subtitle': 'color-subtitle',
                'accent': 'color-accent',
                'time': 'color-time',
                'iconColor': 'color-icon-color',
                'iconBg': 'color-icon-bg',
                'iconBorder': 'color-icon-border'
            };
            const hexMap = {
                'title': 'hex-title',
                'subtitle': 'hex-subtitle',
                'accent': 'hex-accent',
                'time': 'hex-time',
                'iconColor': 'hex-icon-color',
                'iconBg': 'hex-icon-bg',
                'iconBorder': 'hex-icon-border'
            };
            Object.keys(colorInputMap).forEach(key => {
                const input = document.getElementById(colorInputMap[key]);
                const hex = document.getElementById(hexMap[key]);
                if (input && theme[key]) input.value = theme[key];
                if (hex && theme[key]) hex.textContent = theme[key];
            });

            homeSetItem('home_theme', name);
            homeRemoveItem('home_theme_custom');
        } catch (e) {
            console.error('applyTheme error:', e);
        }
    }
    window.applyTheme = applyTheme;

    window.updateThemeColor = function(key, value) {
        currentTheme[key] = value;
        renderTheme();

        const hexMap = { title: 'hex-title', subtitle: 'hex-subtitle', accent: 'hex-accent', time: 'hex-time', iconColor: 'hex-icon-color', iconBg: 'hex-icon-bg', iconBorder: 'hex-icon-border' };
        const hexEl = document.getElementById(hexMap[key]);
        if (hexEl) hexEl.textContent = value;

        document.querySelectorAll('.theme-preset').forEach(el => el.classList.remove('active'));
        homeSetItem('home_theme_custom', JSON.stringify(currentTheme));
        homeRemoveItem('home_theme');
    };

    function renderTheme() {
        try {
            const t = currentTheme;

            // 更新主标题和副标题
            const heroTitle = document.getElementById('hero-title');
            const heroSubtitle = document.getElementById('hero-subtitle');
            if (heroTitle) heroTitle.style.color = t.title;
            if (heroSubtitle) heroSubtitle.style.color = t.subtitle;

            // 更新时间和日期显示
            document.querySelectorAll('.time-display').forEach(el => el.style.color = t.time);
            document.querySelectorAll('.date-display').forEach(el => el.style.color = t.time);

            // 更新所有文字颜色（包括各种标签和名称）
            document.querySelectorAll('.app-name').forEach(el => el.style.color = t.subtitle);
            
            // 底部导航栏文字和图标与功能软件一致（使用 iconColor）
            document.querySelectorAll('.home-nav-label').forEach(el => {
                el.style.color = t.iconColor;
            });
            document.querySelectorAll('.home-nav-icon').forEach(el => {
                el.style.color = t.iconColor;
            });
            // 选中状态使用 accent 颜色
            document.querySelectorAll('.home-nav-item.active .home-nav-label').forEach(el => {
                el.style.color = t.accent;
            });
            document.querySelectorAll('.home-nav-item.active .home-nav-icon').forEach(el => {
                el.style.color = t.accent;
            });

            // 更新 Home 界面功能图标（使用 iconColor，与底部栏图标颜色绑定）
            document.querySelectorAll('.app-icon').forEach(el => {
                el.style.background = t.iconBg;
                el.style.borderColor = t.iconBorder;
                el.style.color = t.iconColor;
            });

            // 仅更新 Home 容器内的设置项样式，不影响聊天界面
            const homeContainer = document.getElementById('home-container');
            if (homeContainer) {
                // Home 容器内的 accent 颜色
                homeContainer.style.setProperty('--home-accent-color', t.accent);
            }
        } catch (e) {
            console.error('renderTheme error:', e);
        }
    }

    /**
     * 同步更新设置中的功能图标样式（仅限 Home 界面）
     */
    function syncSettingsIcons(theme) {
        // 仅更新 Home 容器内的设置项，不影响聊天界面
        const homeContainer = document.getElementById('home-container');
        if (!homeContainer) return;
        
        // 更新 Home 容器内的高级功能图标
        const advancedItems = homeContainer.querySelectorAll('#advanced-modal .settings-item');
        advancedItems.forEach(el => {
            el.style.background = theme.iconBg;
            el.style.borderColor = theme.iconBorder;
            const icon = el.querySelector('i');
            if (icon) {
                icon.style.color = theme.iconColor;
                icon.style.backgroundColor = hexToRgba(theme.iconColor, 0.1);
            }
            const text = el.querySelector('span');
            if (text) text.style.color = theme.subtitle;
        });

        // 更新 Home 容器内的设置卡片图标
        const settingsCards = homeContainer.querySelectorAll('.settings-card');
        settingsCards.forEach(el => {
            const icon = el.querySelector('i');
            if (icon) {
                icon.style.setProperty('color', theme.iconColor, 'important');
                icon.style.setProperty('background-color', hexToRgba(theme.iconColor, 0.1), 'important');
            }
            const text = el.querySelector('span');
            if (text) text.style.color = theme.subtitle;
        });
    }

    /**
     * 将十六进制颜色转换为 rgba
     */
    function hexToRgba(hex, alpha) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // ========== 功能图标替换 ==========
    const appIconOrder = ['shop', 'chat', 'mailbox', 'moyu', 'call-records', 'diary', 'fortune', 'mood', 'calendar', 'decide', 'gift-cabinet', 'stats', 'accounting', 'pet', 'ta-phone', 'map'];

    let customAppNames = {};
    let appIconSize = 60;
    let appNameSize = 11;
    let appNameColor = '#7a7a7a';
    let appIconRadius = 15;

    function applyIconMetrics() {
        const pager = document.getElementById('apps-pager');
        if (!pager) return;
        pager.style.setProperty('--app-icon-size', appIconSize + 'px');
        pager.style.setProperty('--app-name-size', appNameSize + 'px');
        pager.style.setProperty('--app-name-color', appNameColor);
        pager.style.setProperty('--app-icon-radius', appIconRadius + 'px');
        document.documentElement.style.setProperty('--app-name-color', appNameColor);
        document.documentElement.style.setProperty('--app-icon-radius', appIconRadius + 'px');
        /* 图标模板里带有内联圆角，CSS 变量压不住，直接逐个子节点打 important */
        try {
            const radiusCss = appIconRadius + 'px';
            Array.prototype.slice.call(document.querySelectorAll('.app-icon')).forEach(function (el) {
                el.style.setProperty('--app-icon-radius', radiusCss);
                el.style.setProperty('border-radius', radiusCss, 'important');
            });
        } catch (e) { }
        /* 同步「功能图标 → 整体外观」四个控件 */
        try {
            const gr = document.getElementById('icon-radius-range');
            if (gr) gr.value = appIconRadius;
            const grv = document.getElementById('icon-radius-value');
            if (grv) grv.textContent = appIconRadius + 'px';
            const gs = document.getElementById('global-icon-size-range');
            if (gs) gs.value = appIconSize;
            const gsv = document.getElementById('global-icon-size-value');
            if (gsv) gsv.textContent = String(appIconSize);
            const gn = document.getElementById('global-name-size-range');
            if (gn) gn.value = appNameSize;
            const gnv = document.getElementById('global-name-size-value');
            if (gnv) gnv.textContent = String(appNameSize);
            const gc = document.getElementById('global-name-color-input');
            if (gc) gc.value = appNameColor;
            const gcv = document.getElementById('global-name-color-value');
            if (gcv) gcv.textContent = appNameColor;
        } catch (e) { }
    }

    function paintIcon(app) {
        const el = document.querySelector('.app-icon[data-app="' + app + '"]');
        if (!el) return;
        if (customAppIcons[app]) {
            el.innerHTML = '<img src="' + customAppIcons[app] + '" alt="' + app + '">';
        } else if (defaultAppIcons[app]) {
            el.innerHTML = defaultAppIcons[app];
        }
    }

    function paintAppName(app) {
        const iconEl = document.querySelector('.app-icon[data-app="' + app + '"]');
        const item = iconEl ? iconEl.closest('.app-item') : null;
        if (!item) return;
        const label = item.querySelector('.app-name');
        if (label) label.textContent = customAppNames[app] || appNameDefaults[app] || app;
    }

    function paintAllIcons() {
        appIconOrder.forEach(function (app) {
            paintIcon(app);
            paintAppName(app);
        });
        if (typeof paintDockApps === 'function') paintDockApps();
        applyIconMetrics();
        if (typeof applyDeskPositions === 'function') applyDeskPositions();
    }
    window.paintAllIcons = paintAllIcons;

    window.selectIconTarget = function (app) {
        window.openIconEditor(app);
    };

    window.openIconEditor = function (app) {
        if (!app) return;
        currentIconTarget = app;
        const box = document.getElementById('icon-editor');
        if (!box) return;
        box.classList.add('active');

        const title = document.getElementById('icon-editor-title');
        if (title) title.textContent = '修改「' + (customAppNames[app] || appNameDefaults[app] || app) + '」';

        const nameInput = document.getElementById('icon-editor-name');
        if (nameInput) nameInput.value = customAppNames[app] || appNameDefaults[app] || '';

        const sizeRange = document.getElementById('icon-size-range');
        if (sizeRange) sizeRange.value = appIconSize;
        const nameRange = document.getElementById('name-size-range');
        if (nameRange) nameRange.value = appNameSize;

        if (typeof window.updateIconEditorValues === 'function') window.updateIconEditorValues();
        renderIconGrid();
    };

    window.closeIconEditor = function () {
        const box = document.getElementById('icon-editor');
        if (box) box.classList.remove('active');
        currentIconTarget = null;
        renderIconGrid();
    };

    window.updateIconEditorValues = function () {
        const sEl = document.getElementById('icon-size-range');
        const nEl = document.getElementById('name-size-range');
        const sVal = document.getElementById('icon-size-value');
        const nVal = document.getElementById('name-size-value');
        if (sEl && sVal) sVal.textContent = sEl.value;
        if (nEl && nVal) nVal.textContent = nEl.value;
        const cEl = document.getElementById('name-color-input');
        const cVal = document.getElementById('name-color-value');
        if (cEl) cEl.value = appNameColor;
        if (cVal) cVal.textContent = appNameColor;
    };

    window.changeIconSize = function (value) {
        const num = Number(value);
        if (!num) return;
        appIconSize = Math.min(84, Math.max(36, num));
        applyIconMetrics();
        homeSetItem('home_icon_size', String(appIconSize));
        window.updateIconEditorValues();
    };

    window.changeNameSize = function (value) {
        const num = Number(value);
        if (!num) return;
        appNameSize = Math.min(16, Math.max(9, num));
        applyIconMetrics();
        homeSetItem('home_name_size', String(appNameSize));
        window.updateIconEditorValues();
    };

    window.changeNameColor = function (value) {
        const v = String(value || '').trim();
        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return;
        appNameColor = v;
        applyIconMetrics();
        homeSetItem('home_name_color', v);
        window.updateIconEditorValues();
    };

    window.changeIconRadius = function (value) {
        const num = Number(value);
        if (isNaN(num)) return;
        appIconRadius = Math.min(40, Math.max(0, num));
        applyIconMetrics();
        homeSetItem('home_icon_radius', String(appIconRadius));
        const valEl = document.getElementById('icon-radius-value');
        if (valEl) valEl.textContent = appIconRadius + 'px';
    };

    window.commitIconName = function (value) {        if (!currentIconTarget) return;
        const v = String(value || '').trim();
        if (v) customAppNames[currentIconTarget] = v;
        else delete customAppNames[currentIconTarget];
        paintAppName(currentIconTarget);
        if (typeof window.paintDockApps === 'function') window.paintDockApps();
        homeSetItem('home_app_names', JSON.stringify(customAppNames));
        renderIconGrid();
    };

    window.pickIconImage = function () {
        const input = document.getElementById('app-icon-upload-input');
        if (input) input.click();
    };

    window.resetIconFromEditor = function () {
        if (currentIconTarget) window.resetAppIcon(currentIconTarget);
    };

    function readIconFile(file, cb) {
        const reader = new FileReader();
        reader.onload = function (e) {
            const raw = e.target.result;
            const img = new Image();
            img.onload = function () {
                try {
                    const max = 256;
                    const scale = Math.min(1, max / Math.max(img.width, img.height));
                    const w = Math.max(1, Math.round(img.width * scale));
                    const h = Math.max(1, Math.round(img.height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    cb(canvas.toDataURL('image/jpeg', 0.86));
                } catch (err) {
                    cb(raw);
                }
            };
            img.onerror = function () { cb(raw); };
            img.src = raw;
        };
        reader.readAsDataURL(file);
    }

    window.handleAppIconUpload = function (event) {
        const input = event.target;
        const files = Array.prototype.slice.call(input.files || []);
        input.value = '';
        if (!files.length) return;

        const startApp = currentIconTarget || appIconOrder[0];
        let startIndex = appIconOrder.indexOf(startApp);
        if (startIndex < 0) startIndex = 0;

        const targets = appIconOrder.slice(startIndex, startIndex + files.length);
        let pending = targets.length;
        if (!pending) return;

        const finish = function () {
            pending -= 1;
            if (pending > 0) return;
            homeSetItem('home_app_icons', JSON.stringify(customAppIcons));
            renderIconGrid();
            paintAllIcons();
            if (typeof window.showNotification === 'function') {
                window.showNotification('已替换 ' + targets.length + ' 个图标', 'success');
            }
        };

        targets.forEach(function (app, i) {
            readIconFile(files[i], function (url) {
                customAppIcons[app] = url;
        if (typeof window.paintDockApps === 'function') window.paintDockApps();
                paintIcon(app);
                finish();
            });
        });
    };

    window.resetAppIcon = function (app) {
        if (!app) return;
        delete customAppIcons[app];
        if (typeof window.paintDockApps === 'function') window.paintDockApps();
        paintIcon(app);
        renderIconGrid();
        homeSetItem('home_app_icons', JSON.stringify(customAppIcons));
    };

    window.resetAllAppIcons = function () {
        customAppIcons = {};
        customAppNames = {};
        appIconOrder.forEach(function (app) {
            paintIcon(app);
            paintAppName(app);
        });
        renderIconGrid();
        homeRemoveItem('home_app_icons');
        homeRemoveItem('home_app_names');
    };

    function renderIconGrid() {
        const grid = document.getElementById('icon-grid');
        if (!grid) return;
        grid.innerHTML = '';

        appIconOrder.forEach(function (app) {
            const item = document.createElement('div');
            item.className = 'icon-grid-item' + (currentIconTarget === app ? ' active' : '');

            const preview = document.createElement('div');
            preview.className = 'icon-grid-preview';
            preview.innerHTML = customAppIcons[app]
                ? '<img src="' + customAppIcons[app] + '" alt="' + app + '">'
                : (defaultAppIcons[app] || '');

            const label = document.createElement('span');
            label.className = 'icon-grid-label';
            label.textContent = customAppNames[app] || appNameDefaults[app] || app;

            if (customAppIcons[app]) {
                const clearBtn = document.createElement('span');
                clearBtn.className = 'icon-grid-clear';
                clearBtn.innerHTML = '<i class="fas fa-times"></i>';
                clearBtn.title = '恢复默认';
                clearBtn.onclick = function (e) {
                    e.stopPropagation();
                    window.resetAppIcon(app);
                };
                item.appendChild(clearBtn);
            }

            item.appendChild(preview);
            item.appendChild(label);
            item.onclick = function (e) {
                e.stopPropagation();
                window.openIconEditor(app);
            };
            grid.appendChild(item);
        });
    }

    // ========== 个人资料页 ==========
    window.showProfile = function(who) {
        currentProfileTarget = who;
        const data = profileData[who];
        if (!data) return;

        const avatarImg = document.getElementById('profile-avatar-img');
        const editAvatarImg = document.getElementById('profile-edit-avatar-img');
        const nameEl = document.getElementById('profile-name');
        const idEl = document.getElementById('profile-id');
        const signatureEl = document.getElementById('profile-signature');
        const daysEl = document.getElementById('profile-days');

        if (avatarImg) avatarImg.src = data.avatar;
        if (editAvatarImg) editAvatarImg.src = data.avatar;
        if (nameEl) nameEl.textContent = data.name;
        if (idEl) idEl.textContent = data.id;
        if (signatureEl) signatureEl.textContent = data.signature;
        // 计算在一起天数
        const days = calculateTogetherDays(data.startDate);
        if (daysEl) daysEl.textContent = days;

        const viewMode = document.getElementById('profile-view-mode');
        const editMode = document.getElementById('profile-edit-mode');
        if (viewMode) viewMode.style.display = 'block';
        if (editMode) editMode.style.display = 'none';

        const overlay = document.getElementById('profile-overlay');
        if (overlay) overlay.classList.add('active');
    };

    window.closeProfile = function(e) {
        if (e && e.target !== e.currentTarget) return;
        const overlay = document.getElementById('profile-overlay');
        if (overlay) overlay.classList.remove('active');
    };

    window.openProfileEdit = function() {
        const data = profileData[currentProfileTarget];
        const editName = document.getElementById('edit-name');
        const editId = document.getElementById('edit-id');
        const editSignature = document.getElementById('edit-signature');
        const editStartDate = document.getElementById('edit-start-date');
        const editAvatarImg = document.getElementById('profile-edit-avatar-img');

        if (editName) editName.value = data.name;
        if (editId) editId.value = data.id;
        if (editSignature) editSignature.value = data.signature.replace(/^"|"$/g, '');
        if (editStartDate) editStartDate.value = data.startDate || '';
        if (editAvatarImg) editAvatarImg.src = data.avatar;

        const viewMode = document.getElementById('profile-view-mode');
        const editMode = document.getElementById('profile-edit-mode');
        if (viewMode) viewMode.style.display = 'none';
        if (editMode) editMode.style.display = 'block';
    };

    window.cancelProfileEdit = function() {
        const viewMode = document.getElementById('profile-view-mode');
        const editMode = document.getElementById('profile-edit-mode');
        if (viewMode) viewMode.style.display = 'block';
        if (editMode) editMode.style.display = 'none';
    };

    window.saveProfileEdit = function() {
        const editName = document.getElementById('edit-name');
        const editId = document.getElementById('edit-id');
        const editSignature = document.getElementById('edit-signature');
        const editStartDate = document.getElementById('edit-start-date');

        const name = editName ? editName.value.trim() : '';
        const id = editId ? editId.value.trim() : '';
        const signature = editSignature ? editSignature.value.trim() : '';
        const startDate = editStartDate ? editStartDate.value : '';

        if (!name) {
            alert('请输入昵称');
            return;
        }

        const data = profileData[currentProfileTarget];
        data.name = name;
        data.id = id || '@' + name;
        data.signature = `"${signature}"`;
        data.startDate = startDate;

        homeSetItem(`profile_${currentProfileTarget}`, JSON.stringify(data));

        // 同步到全局存储并派发事件，确保朋友圈等模块能实时感知昵称变更
        if (typeof homeSetGlobal === 'function') {
            homeSetGlobal(`profile_${currentProfileTarget}`, JSON.stringify(data));
        }

        // 昵称始终同步到聊天设置（确保强绑定）
        if (window.settings) {
            if (currentProfileTarget === 'me') {
                window.settings.myName = name;
            } else {
                window.settings.partnerName = name;
            }
            // 直接调用 saveData() 保存（throttledSaveData 有 500ms 延迟，可能来不及保存就刷新）
            if (typeof window.saveData === 'function') {
                window.saveData();
            } else if (typeof window.throttledSaveData === 'function') {
                window.throttledSaveData();
            }
            // 更新聊天界面的显示
            if (typeof window.updateUI === 'function') {
                window.updateUI();
            }
        }

        updateHeroTitleFromProfiles();
        window.showProfile(currentProfileTarget);
    };

    window.changeAvatarFromProfile = function() {
        currentAvatarTarget = currentProfileTarget;
        const input = document.getElementById('avatar-upload-input');
        if (input) input.click();
    };

    function updateHeroTitleFromProfiles() {
        const heroTitle = document.getElementById('hero-title');
        if (heroTitle) {
            heroTitle.textContent = `${profileData.me.name} & ${profileData.partner.name}`;
        }
    }

    // ========== 消息通知横幅 ==========
    let _notificationTimer = null;

    /**
     * 显示消息通知横幅（类似锁屏通知）
     * @param {Object} options
     * @param {string} options.sender - 发送者名称
     * @param {string} options.text - 消息内容
     * @param {string} [options.avatar] - 头像 URL
     * @param {string} [options.time] - 时间文本
     */
    window.showHomeNotification = function(options) {
        const el = document.getElementById('home-notification');
        if (!el) return;

        // 清除之前的定时器
        if (_notificationTimer) {
            clearTimeout(_notificationTimer);
            _notificationTimer = null;
        }

        // 填充内容
        const avatarEl = document.getElementById('notification-avatar');
        const nameEl = document.getElementById('notification-name');
        const textEl = document.getElementById('notification-text');
        const timeEl = document.getElementById('notification-time');

        if (nameEl) nameEl.textContent = options.sender || '对方';
        if (textEl) textEl.textContent = options.text || '';
        if (timeEl) {
            if (options.time) {
                timeEl.textContent = options.time;
            } else {
                const now = new Date();
                timeEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            }
        }
        if (avatarEl) {
            if (options.avatar) {
                avatarEl.src = options.avatar;
                avatarEl.style.display = 'block';
            } else {
                // 优先从 profileData 获取，其次用默认头像
                const fallbackAvatar = (profileData && profileData.partner && profileData.partner.avatar) || 'assets/avatar-partner.jpg';
                avatarEl.src = fallbackAvatar;
                avatarEl.style.display = 'block';
            }
        }

        // 显示通知
        el.classList.remove('hide');
        // 触发重排以重新播放动画
        void el.offsetHeight;
        el.classList.add('show');

        // 显示聊天图标小红点
        const chatBadge = document.getElementById('chat-badge');
        if (chatBadge) chatBadge.style.display = 'block';

        // 5秒后自动消失
        _notificationTimer = setTimeout(() => {
            window.dismissHomeNotification(false);
        }, 5000);
    };

    /**
     * 关闭通知横幅
     * @param {boolean} clicked - 是否被点击（点击则进入聊天界面）
     */
    window.dismissHomeNotification = function(clicked) {
        const el = document.getElementById('home-notification');
        if (!el) return;

        if (_notificationTimer) {
            clearTimeout(_notificationTimer);
            _notificationTimer = null;
        }

        el.classList.remove('show');
        el.classList.add('hide');

        // 隐藏聊天图标小红点（如果点击了通知或进入聊天）
        if (clicked) {
            const chatBadge = document.getElementById('chat-badge');
            if (chatBadge) chatBadge.style.display = 'none';
        }

        // 如果被点击，进入聊天界面
        if (clicked) {
            setTimeout(() => {
                if (typeof window.openApp === 'function') window.openApp('chat');
                else if (typeof window.hideHomePage === 'function') window.hideHomePage();
            }, 180);
        }
    };

    // ========== 弹窗工具函数（独立实现，不依赖 core.js） ==========
    window.homeShowModal = function(modalElement) {
        if (!modalElement) return;
        // 清除之前的定时器
        if (modalElement._hideTimeout) {
            clearTimeout(modalElement._hideTimeout);
            modalElement._hideTimeout = null;
        }
        // 始终移到 body 末尾，确保在同 z-index 的弹窗之上
        document.body.appendChild(modalElement);
        // 强制显示在最上层；几何与背景交给 CSS（.modal / .ovo-page），不要写内联 height:100% 与 z-index:99999
        // —— 内联 100% 会盖掉全屏壳的 --app-h（底部露色带），99999 会被独立页的 99999999 压住导致点不动
        var isPageModal = modalElement.classList.contains('ovo-page');
        modalElement.style.zIndex = '99999999';
        modalElement.style.display = 'flex';
        if (!isPageModal) {
            modalElement.style.alignItems = 'center';
            modalElement.style.justifyContent = 'center';
            modalElement.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
        }
        // 隐藏 header 和 input-area，彻底避免遮挡
        const header = document.querySelector('.header');
        if (header) header.style.visibility = 'hidden';
        const inputArea = document.querySelector('.input-area-wrapper');
        if (inputArea) inputArea.style.visibility = 'hidden';
        // 重置内容动画 - 先重置为初始状态，然后触发动画
        const content = modalElement.querySelector('.modal-content');
        if (content) {
            // 先设置为初始状态（隐藏）
            content.style.opacity = '0';
            content.style.transform = 'translateY(20px) scale(0.95)';
            // 强制重绘
            void content.offsetWidth;
            // 触发动画到最终状态
            content.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            content.style.opacity = '1';
            content.style.transform = 'translateY(0) scale(1)';
        }
    }

    // ========== 功能翻页 ==========
    let currentAppsPage = 0;

    window.switchAppsPage = function(pageIndex) {
        const pages = document.querySelectorAll('.apps-page');
        const dots = document.querySelectorAll('.apps-dot');
        if (pageIndex < 0 || pageIndex >= pages.length) return;
        pages.forEach((p, i) => p.classList.toggle('active', i === pageIndex));
        dots.forEach((d, i) => d.classList.toggle('active', i === pageIndex));
        currentAppsPage = pageIndex;
    };



    // ========== 功能导航 ==========
    window.openApp = function(app) {
        const appActions = {
            'chat': () => {
                // 隐藏聊天图标小红点
                const chatBadge = document.getElementById('chat-badge');
                if (chatBadge) chatBadge.style.display = 'none';
                window.hideHomePage();
            },
            'mailbox': () => {
                const modal = document.getElementById('envelope-modal');
                if (modal) {
                    if (typeof renderEnvelopeLists === 'function') renderEnvelopeLists();
                    homeShowModal(modal);
                }
            },
            'moyu': () => {
                // 隐藏摸鱼小记小红点
                const moyuBadge = document.getElementById('moyu-badge');
                if (moyuBadge) moyuBadge.style.display = 'none';
                const modal = document.getElementById('moyu-modal');
                if (modal) {
                    homeShowModal(modal);
                    // 渲染内容
                    if (typeof window.renderMoyuCurrent === 'function') window.renderMoyuCurrent();
                    if (typeof window.renderMoyuRecords === 'function') window.renderMoyuRecords();
                    if (typeof window.renderMoyuLocations === 'function') window.renderMoyuLocations();
                    if (typeof window.switchMoyuTab === 'function') window.switchMoyuTab('current');
                }
            },
            'call-records': () => {
                if (typeof window.CallRecords !== 'undefined' && typeof window.CallRecords.openCallRecordsModal === 'function') {
                    window.CallRecords.openCallRecordsModal();
                } else {
                    const modal = document.getElementById('call-records-modal');
                    if (modal) homeShowModal(modal);
                }
            },
            'diary': () => {
                const modal = document.getElementById('diary-modal');
                if (!modal) {
                    console.error('diary-modal not found');
                    return;
                }
                // 确保弹窗在 body 下
                if (modal.parentElement !== document.body) {
                    document.body.appendChild(modal);
                }
                // 显示弹窗
                homeShowModal(modal);
                // 触发渲染（如果 diary.js 已加载）
                if (typeof window.openDiaryModal === 'function') {
                    window.openDiaryModal();
                }
            },
            'fortune': () => {
                if (typeof generateFortune === 'function') generateFortune();
                const modal = document.getElementById('fortune-lenormand-modal');
                if (modal) homeShowModal(modal);
            },
            'mood': () => {
                const modal = document.getElementById('mood-modal');
                if (modal) homeShowModal(modal);
            },
            'calendar': () => {
                // 绑定到聊天界面顶部的日历功能
                if (typeof window.openMiniCalendar === 'function') {
                    window.openMiniCalendar();
                } else if (typeof openMiniCalendar === 'function') {
                    openMiniCalendar();
                }
            },
            'decide': () => {
                const modal = document.getElementById('decision-menu-modal');
                if (modal) homeShowModal(modal);
            },
            'stats': () => {
                const modal = document.getElementById('stats-modal');
                if (!modal) return;
                if (typeof renderStatsContent === 'function') renderStatsContent();
                document.querySelectorAll('.modal.show').forEach(function (m) {
                    if (m.id === 'stats-modal') return;
                    try { m.style.display = 'none'; m.classList.remove('show'); } catch (e) {}
                });
                homeShowModal(modal);
                const sc = modal.querySelector('.modal-content');
                if (sc) sc.scrollTop = 0;
            },
            'accounting': () => {
                if (typeof window.openAccountingModal === 'function') {
                    window.openAccountingModal();
                } else {
                    const modal = document.getElementById('accounting-modal');
                    if (modal) homeShowModal(modal);
                }
            },
            'pet': () => {
                // 切换到萌宠屋页面（内嵌，非跳转）
                window.showPetPage();
            },
            'ta-phone': () => {
                if (typeof window.TaPhoneApp !== 'undefined') {
                    window.TaPhoneApp.showTaPhone();
                } else {
                    (window.showNotification || function(){})('TA的手机加载中...', 'info');
                    const script = document.createElement('script');
                    var basePath = window.location.pathname.replace(/\/[^\/]*$/, '/') || '/';
                    script.src = basePath + 'js/ta-phone.js';
                    script.onload = function() {
                        if (typeof window.TaPhoneApp !== 'undefined') window.TaPhoneApp.showTaPhone();
                        else (window.showNotification || function(){})('TA的手机加载失败', 'error');
                    };
                    script.onerror = function() {
                        (window.showNotification || function(){})('TA的手机加载失败', 'error');
                    };
                    document.head.appendChild(script);
                }
            },
            'shop': () => {
                if (typeof window.ShopApp !== 'undefined') {
                    window.ShopApp.showShop();
                } else {
                    (window.showNotification || function(){})('商城加载中...', 'info');
                    const script = document.createElement('script');
                    var basePath = window.location.pathname.replace(/\/[^\/]*$/, '/') || '/';
                    script.src = basePath + 'js/shop.js';
                    script.onload = function() {
                        if (typeof window.ShopApp !== 'undefined') window.ShopApp.showShop();
                        else (window.showNotification || function(){})('商城加载失败', 'error');
                    };
                    script.onerror = function() {
                        (window.showNotification || function(){})('商城加载失败', 'error');
                    };
                    document.head.appendChild(script);
                }
            },
            'map': () => {
                if (typeof window.MapApp !== 'undefined') {
                    window.MapApp.show();
                } else {
                    // 动态加载 map.js（使用绝对路径避免预览环境路径问题）
                    (window.showNotification || function(){})('地图加载中...', 'info');
                    const script = document.createElement('script');
                    var basePath = window.location.pathname.replace(/\/[^\/]*$/, '/') || '/';
                    script.src = basePath + 'js/features/map.js';
                    script.onload = function() {
                        if (typeof window.MapApp !== 'undefined') {
                            window.MapApp.show();
                        } else {
                            (window.showNotification || function(){})('地图加载失败，请刷新重试', 'error');
                        }
                    };
                    script.onerror = function() {
                        (window.showNotification || function(){})('地图加载失败，请检查网络', 'error');
                    };
                    document.head.appendChild(script);
                }
            },
            'moments': () => {
                // 显示朋友圈页面
                if (typeof window.showMoments === 'function') {
                    window.showMoments();
                } else {
                    // 动态加载朋友圈模块
                    fetch('moments.html')
                        .then(response => response.text())
                        .then(html => {
                            const div = document.createElement('div');
                            div.innerHTML = html;
                            document.body.appendChild(div);
                            // 执行脚本
                            const scripts = div.querySelectorAll('script');
                            scripts.forEach(script => {
                                const newScript = document.createElement('script');
                                newScript.textContent = script.textContent;
                                document.body.appendChild(newScript);
                            });
                            setTimeout(() => window.showMoments(), 100);
                        })
                        .catch(err => console.error('加载朋友圈失败:', err));
                }
            }
        };

        if (appActions[app]) {
            const result = appActions[app]();
            if (result && typeof result.then === 'function') {
                result.catch(e => console.error('打开应用失败:', app, e));
            }
        } else {
            console.log('打开应用:', app);
        }
    };

    window.switchNav = function(el, item) {
        document.querySelectorAll('.home-nav-item').forEach(n => n.classList.remove('active'));
        el.classList.add('active');

        const navActions = {
            'appearance': () => {
                /* v96：底栏「外观设置」= 桌面外观：页面/卡片背景、主题配色、图标底色/边框/颜色、功能图标（自定义主页面板顶部区域）。
                   它不是聊天外观 Appearance 页——聊天外观从 设置 → 外观设置 进入 */
                window.openCustomizePanel();
                const panel = document.getElementById('customize-panel');
                if (panel) panel.scrollTop = 0;
            },
            'cards': () => {
                const modal = document.getElementById('custom-replies-modal');
                if (modal) {
                    if (typeof renderReplyLibrary === 'function') renderReplyLibrary();
                    homeShowModal(modal);
                }
            },
            'chat': () => {
                /* v96：底栏「聊天设置」仍然进「自定义主页」——直接定位到桌面页面 / 桌面组件 / 功能图标那一段 */
                window.openCustomizePanel();
                setTimeout(function () {
                    const panel = document.getElementById('customize-panel');
                    if (!panel) return;
                    const titles = panel.querySelectorAll('.customize-section-title');
                    let sec = null;
                    for (let i = 0; i < titles.length; i++) {
                        if ((titles[i].textContent || '').trim() === '桌面页面') { sec = titles[i].closest('.customize-section'); break; }
                    }
                    if (sec && sec.scrollIntoView) sec.scrollIntoView({ block: 'start' });
                }, 80);
            },
            'stats': () => {
                const modal = document.getElementById('stats-modal');
                if (!modal) return;
                if (typeof renderStatsContent === 'function') renderStatsContent();
                document.querySelectorAll('.modal.show').forEach(function (m) {
                    if (m.id === 'stats-modal') return;
                    try { m.style.display = 'none'; m.classList.remove('show'); } catch (e) {}
                });
                homeShowModal(modal);
                const sc = modal.querySelector('.modal-content');
                if (sc) sc.scrollTop = 0;
            },
            'moments': () => {
                // 朋友圈 - 打开覆盖式页面
                window.showMomentsPage();
            }
        };

        if (navActions[item]) {
            navActions[item]();
        }
    };

    // ========== 朋友圈页面显示/隐藏 ==========
    // 记录进入朋友圈前的页面状态
    let _preMomentsState = {};

    window.showMomentsPage = function() {
        const homeContainer = document.getElementById('home-container');
        const momentsContainer = document.getElementById('moments-container');
        const chatArea = document.querySelector('.main-chat-area');
        const header = document.querySelector('.header');
        const inputArea = document.querySelector('.input-area-wrapper');

        // 清除朋友圈小红点
        if (typeof MomentsApp !== 'undefined' && MomentsApp.clearMomentsBadge) {
            MomentsApp.clearMomentsBadge();
        }

        // 记录进入前的显示状态
        _preMomentsState = {
            chatArea: chatArea ? chatArea.style.display : '',
            header: header ? header.style.display : '',
            inputArea: inputArea ? inputArea.style.display : ''
        };

        // 隐藏主页
        if (homeContainer) {
            homeContainer.classList.remove('active');
            homeContainer.style.display = 'none';
        }
        // 隐藏聊天区域
        if (chatArea) chatArea.style.display = 'none';
        if (header) header.style.display = 'none';
        if (inputArea) inputArea.style.display = 'none';

        // 允许 body 滚动
        document.body.classList.add('home-active');

        // 显示朋友圈
        if (momentsContainer) {
            momentsContainer.style.display = 'block';
            momentsContainer.classList.add('active');
        }

        // 初始化朋友圈（同步头像）
        setTimeout(() => {
            try {
                if (typeof window.MomentsApp !== 'undefined' && window.MomentsApp.init) {
                    window.MomentsApp.init();
                }
            } catch (e) {
                console.error('MomentsApp init error:', e);
            }
        }, 100);
    };

    /* v112：openApp('moments') 走的旧入口找 window.showMoments，实际实现叫 showMomentsPage，
       之前会 404 掉进 moments.html 兜底；这里补一个别名，保证桌面图标能打开朋友圈。 */
    window.showMoments = window.showMomentsPage;

    window.hideMomentsPage = function() {
        const momentsContainer = document.getElementById('moments-container');
        const homeContainer = document.getElementById('home-container');
        const chatArea = document.querySelector('.main-chat-area');
        const header = document.querySelector('.header');
        const inputArea = document.querySelector('.input-area-wrapper');

        // 隐藏朋友圈
        if (momentsContainer) {
            momentsContainer.style.display = 'none';
            momentsContainer.classList.remove('active');
        }

        // 显示主页
        if (homeContainer) {
            homeContainer.classList.add('active');
            homeContainer.style.display = 'flex';
        }

        // 恢复进入前的聊天区域状态（不强制显示）
        if (chatArea) chatArea.style.display = _preMomentsState.chatArea || '';
        if (header) header.style.display = _preMomentsState.header || '';
        if (inputArea) inputArea.style.display = _preMomentsState.inputArea || '';

        // 移除底部栏的 active 状态
        document.querySelectorAll('.home-nav-item').forEach(n => n.classList.remove('active'));

        // 停止访客在线定时器
        if (typeof MomentsApp !== 'undefined' && MomentsApp.stopOnlineVisitorTimer) {
            MomentsApp.stopOnlineVisitorTimer();
        }
    };

    // ========== 加载保存的设置 ==========
    async function loadSavedSettings() {
        // 头像绑定开关（全局）
        const savedAvatarSync = AppStore.getItem('home_avatar_sync');
        if (savedAvatarSync !== null) {
            avatarSyncEnabled = savedAvatarSync === 'true';
        }
        const avatarToggle = document.getElementById('avatar-sync-toggle');
        if (avatarToggle) {
            avatarToggle.classList.toggle('active', avatarSyncEnabled);
        }

        // 背景绑定开关（全局）
        const savedBgSync = AppStore.getItem('home_bg_sync');
        if (savedBgSync !== null) {
            bgSyncEnabled = savedBgSync === 'true';
        }
        const bgToggle = document.getElementById('bg-sync-toggle');
        if (bgToggle) {
            bgToggle.classList.toggle('active', bgSyncEnabled);
        }

        // 图标颜色
        const savedIconColor = homeGetItem('home_icon_color');
        const savedIconColorName = homeGetItem('home_icon_color_name');
        if (savedIconColor) {
            applyIconColor(savedIconColor);
            // 更新颜色选择器
            const colorInput = document.getElementById('icon-color-custom');
            if (colorInput) colorInput.value = savedIconColor;
            // 更新预设选中状态
            if (savedIconColorName) {
                document.querySelectorAll('.icon-color-preset').forEach(el => {
                    el.classList.toggle('active', el.dataset.color === savedIconColorName);
                });
            }
        }

        // 页面背景
        const savedPageBg = homeGetItem('home_page_bg');
        if (savedPageBg === 'custom') {
            const customUrl = homeGetItem('home_page_bg_custom');
            if (customUrl) {
                const pageBg = document.getElementById('home-page-bg');
                if (pageBg) pageBg.style.background = `url(${customUrl}) center/cover no-repeat`;
            }
        } else if (savedPageBg && pageBgPresets[savedPageBg]) {
            window.setPageBg(savedPageBg);
        }

        // 资料卡下半部分背景
        const savedHeroBottomColor = homeGetItem('home_hero_bottom_color');
        const savedHeroBottomOpacity = homeGetItem('home_hero_bottom_opacity');
        heroBottomColor = savedHeroBottomColor || '';
        heroBottomOpacity = savedHeroBottomOpacity == null || savedHeroBottomOpacity === ''
            ? 1 : Math.max(0, Math.min(1, Number(savedHeroBottomOpacity) || 1));
        try {
            const img = await homeGetLargeItem('home_hero_bottom_img');
            heroBottomImage = img || '';
        } catch (e) { heroBottomImage = ''; }
        applyHeroBottom();
        renderHeroBottomPresets();

        // 卡片背景
        const savedBg = homeGetItem('home_card_bg');
        if (savedBg === 'custom') {
            const customUrl = await homeGetLargeItem('home_card_bg_custom');
            if (customUrl) {
                paintCardBg(`url(${customUrl})`);
            } else {
                /* v97：自定义图丢失（换设备/localforage 失败）时不要静默停在默认，退回预设默认值 */
                try { document.documentElement.removeAttribute('data-card-bg'); document.documentElement.style.removeProperty('--card-bg-image'); } catch (e) {}
            }
        } else if (savedBg && bgPresets[savedBg]) {
            window.setCardBg(savedBg);
        }

        // 加载个人资料数据（头像和昵称优先级最高）
        ['me', 'partner'].forEach(who => {
            // 先重置为默认值，避免残留上一个会话的数据
            const defaults = who === 'me' ? {
                name: '我', id: '@my_profile',
                avatar: 'assets/avatar-me.jpg',
                signature: '"今天也要好好生活"', startDate: ''
            } : {
                name: '梦角', id: '@dream_partner',
                avatar: 'assets/avatar-partner.jpg',
                signature: '"和你在一起的每一天都很开心"', startDate: ''
            };
            profileData[who] = { ...defaults };

            // 头像和昵称：优先从聊天设置同步，如果没有则从 Home 全局存储读取
            if (window.settings) {
                const settingAvatar = who === 'me' ? window.settings.myAvatar : window.settings.partnerAvatar;
                const settingName = who === 'me' ? window.settings.myName : window.settings.partnerName;
                
                if (settingAvatar) {
                    profileData[who].avatar = settingAvatar;
                } else {
                    // 聊天设置没有头像，从 Home 全局存储读取
                    const savedAvatar = homeGetGlobal(`home_avatar_${who}`);
                    if (savedAvatar) profileData[who].avatar = savedAvatar;
                }
                
                if (settingName) {
                    profileData[who].name = settingName;
                }
            } else {
                // 聊天设置不可用，从 Home 全局存储读取
                const savedAvatar = homeGetGlobal(`home_avatar_${who}`);
                if (savedAvatar) profileData[who].avatar = savedAvatar;
            }

            // 从 Home 存储读取完整的资料数据（昵称、头像、签名、起始日期等）
            const savedProfile = homeGetItem(`profile_${who}`);
            if (savedProfile) {
                try {
                    const parsed = JSON.parse(savedProfile);
                    if (parsed.name) profileData[who].name = parsed.name;
                    if (parsed.avatar) profileData[who].avatar = parsed.avatar;
                    if (parsed.signature) profileData[who].signature = parsed.signature;
                    if (parsed.startDate) profileData[who].startDate = parsed.startDate;
                    if (parsed.id) profileData[who].id = parsed.id;
                } catch(e) {}
            }

            // 更新头像 DOM（必须在数据加载完成后执行）
            const avatarEl = document.getElementById(`avatar-${who}`);
            const customizeAvatar = document.getElementById(`customize-avatar-${who}`);
            const heroAvatar = document.getElementById(`hero-avatar-${who}`);
            if (avatarEl) avatarEl.src = profileData[who].avatar;
            if (customizeAvatar) customizeAvatar.src = profileData[who].avatar;
            if (heroAvatar) heroAvatar.src = profileData[who].avatar;
        });

        updateHeroTitleFromProfiles();

        // 签名
        const savedSubtitle = homeGetItem('home_hero_subtitle');
        if (savedSubtitle) {
            const subtitle = document.getElementById('hero-subtitle');
            const subtitleInput = document.getElementById('customize-subtitle-input');
            if (subtitle) subtitle.textContent = savedSubtitle;
            if (subtitleInput) subtitleInput.value = savedSubtitle;
        }

        // 主题
        const savedThemeName = homeGetItem('home_theme');
        if (savedThemeName && themePresets[savedThemeName]) {
            applyTheme(savedThemeName);
        } else {
            const savedCustomTheme = homeGetItem('home_theme_custom');
            if (savedCustomTheme) {
                try {
                    const parsed = JSON.parse(savedCustomTheme);
                    if (parsed && parsed.time === '#3a3a3a') parsed.time = '#8a8a8a';
                    currentTheme = { ...themePresets.default, ...parsed };
                    renderTheme();
                    const colorInputMap = {
                        'title': 'color-title',
                        'subtitle': 'color-subtitle',
                        'accent': 'color-accent',
                        'time': 'color-time',
                        'iconColor': 'color-icon-color',
                        'iconBg': 'color-icon-bg',
                        'iconBorder': 'color-icon-border'
                    };
                    const hexMap = {
                        'title': 'hex-title',
                        'subtitle': 'hex-subtitle',
                        'accent': 'hex-accent',
                        'time': 'hex-time',
                        'iconColor': 'hex-icon-color',
                        'iconBg': 'hex-icon-bg',
                        'iconBorder': 'hex-icon-border'
                    };
                    Object.keys(parsed).forEach(key => {
                        const input = document.getElementById(colorInputMap[key]);
                        if (input) input.value = parsed[key];
                        const hexEl = document.getElementById(hexMap[key]);
                        if (hexEl) hexEl.textContent = parsed[key];
                    });
                    document.querySelectorAll('.theme-preset').forEach(el => el.classList.remove('active'));
                } catch(e) {}
            }
        }

        // 自定义功能图标
        const savedIcons = homeGetItem('home_app_icons');
        if (savedIcons) {
            try {
                customAppIcons = JSON.parse(savedIcons);
                Object.keys(customAppIcons).forEach(app => {
                    const iconEl = document.querySelector(`.app-icon[data-app="${app}"]`);
                    if (iconEl && customAppIcons[app]) {
                        iconEl.innerHTML = `<img src="${customAppIcons[app]}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;">`;
                    }
                });
            } catch(e) {}
        }

        // 加载保存的应用顺序
        const savedOrder = homeGetItem('home_app_order');
        if (savedOrder) {
            try {
                appOrder = JSON.parse(savedOrder);
                reorderAppItems();
            } catch(e) {}
        } else {
            // 首次加载：按默认顺序重新分页（每页8个）并保存
            reorderAppItems();
            saveAppOrder();
        }

        // 应用名称 / 图标尺寸 / 名称字号
        const savedNames = homeGetItem('home_app_names');
        if (savedNames) {
            try { customAppNames = JSON.parse(savedNames) || {}; } catch (e) { customAppNames = {}; }
        }
        const savedIconSize = homeGetItem('home_icon_size');
        if (savedIconSize) appIconSize = Math.min(84, Math.max(36, Number(savedIconSize) || 60));
        const savedNameSize = homeGetItem('home_name_size');
        if (savedNameSize) appNameSize = Math.min(16, Math.max(9, Number(savedNameSize) || 11));
        const savedNameColor = homeGetItem('home_name_color');
        if (savedNameColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(savedNameColor)) appNameColor = savedNameColor;
        const savedIconRadius = homeGetItem('home_icon_radius');
        if (savedIconRadius !== null && savedIconRadius !== undefined && savedIconRadius !== '') {
            const r = Number(savedIconRadius);
            if (!isNaN(r)) appIconRadius = Math.min(40, Math.max(0, r));
        }

        applyIconMetrics();
        paintAllIcons();

        // 桌面组件
        const savedWidgets = homeGetItem('home_widgets');
        if (savedWidgets) {
            try {
                const parsedWidgets = JSON.parse(savedWidgets);
                if (Array.isArray(parsedWidgets)) homeWidgets = parsedWidgets;
            } catch (e) {}
        }
        window.renderHomeWidgets();

        renderIconGrid();

        // 渲染自定义背景预设
        renderPageBgPresets();
        renderCardBgPresets();
    }

    /**
     * 根据 appOrder 重新排序应用图标
     */
    function reorderAppItems() {
        const pager = document.getElementById('apps-pager');
        if (!pager) return;

        // 收集所有 app-item 并建立映射
        const allItems = [];
        const itemMap = new Map();
        pager.querySelectorAll('.app-item').forEach(item => {
            const app = item.querySelector('.app-icon')?.dataset.app;
            if (app) {
                itemMap.set(app, item);
                allItems.push(item);
            }
        });

        // 按保存的顺序排列
        const orderedItems = [];
        appOrder.forEach(app => {
            const item = itemMap.get(app);
            if (item) orderedItems.push(item);
        });
        // 添加未排序的项目（新增的 app）
        allItems.forEach(item => {
            const app = item.querySelector('.app-icon')?.dataset.app;
            if (app && !appOrder.includes(app)) {
                orderedItems.push(item);
            }
        });

        // 按每页 8 个重新分配到页面
        rebalancePagesWithItems(orderedItems);
    }

    /**
     * 将指定的 item 列表按每页 8 个分配到页面（复用已有页面或创建新页面）
     */
    function rebalancePagesWithItems(orderedItems) {
        const pager = document.getElementById('apps-pager');
        const dotsContainer = document.getElementById('apps-dots');
        if (!pager || !dotsContainer) return;

        // 移除旧的 apps-page
        pager.querySelectorAll('.apps-page').forEach(p => p.remove());
        dotsContainer.innerHTML = '';

        const totalPages = Math.max(1, Math.ceil(orderedItems.length / 8));

        for (let p = 0; p < totalPages; p++) {
            const pageDiv = document.createElement('div');
            pageDiv.className = 'apps-page' + (p === 0 ? ' active' : '');
            pageDiv.id = `apps-page-${p + 1}`;

            const gridDiv = document.createElement('div');
            gridDiv.className = 'apps-grid';

            for (let i = p * 8; i < Math.min((p + 1) * 8, orderedItems.length); i++) {
                gridDiv.appendChild(orderedItems[i]);
            }

            pageDiv.appendChild(gridDiv);
            pager.insertBefore(pageDiv, dotsContainer);

            const dot = document.createElement('span');
            dot.className = 'apps-dot' + (p === 0 ? ' active' : '');
            dot.onclick = () => window.switchAppsPage(p);
            dotsContainer.appendChild(dot);
        }

        if (currentAppsPage >= totalPages) {
            currentAppsPage = totalPages - 1;
        }
        window.switchAppsPage(currentAppsPage);
    }

    // ========== 初始化 ==========
    window.initHomePage = async function() {
        // 清理旧的底部栏颜色设置（已废弃）
        AppStore.removeItem('home_nav_colors');

        // 清理 chatContainer 上可能残留的内联背景样式
        // （之前版本 syncBgToChat 会设置此样式，现在已由外观设置独立控制）
        const chatContainer = document.getElementById('chat-container');
        if (chatContainer) {
            chatContainer.style.removeProperty('background');
        }

        try { await loadSavedSettings(); } catch (e) { console.error('loadSavedSettings failed:', e); }

        // 更新标题显示
        try { updateHeroTitleFromProfiles(); } catch (e) { console.error(e); }

        // 图标尺寸
        try { applyIconMetrics(); } catch (e) { console.error(e); }

        // 自由桌面画布（多页 / 自由拖动 / 组件）
        try { initDeskCanvas(); } catch (e) { console.error('initDeskCanvas failed:', e); }
    };

    // ========== 应用图标长按拖拽功能 ==========
    // 使用事件委托，将 touchstart/mousedown 绑定到 pager 容器上，
    // 这样 rebalancePages 重建网格后事件仍然有效
    let _dragLongPressTimer = null;
    let _dragIsDragging = false;
    let _dragDraggedItem = null;
    let _dragCurrentGrid = null;
    let _dragAutoScrollTimer = null;
    let _dragStartX, _dragStartY;

    function initAppDragAndDrop() {
        const pager = document.getElementById('apps-pager');
        if (!pager) return;

        // 事件委托：绑定到 pager 容器
        pager.addEventListener('touchstart', _handleTouchStart, { passive: false });
        pager.addEventListener('mousedown', _handleMouseDown);

        // 全局移动和结束事件
        document.addEventListener('touchmove', _handleTouchMove, { passive: false });
        document.addEventListener('touchend', _handleTouchEnd);
        document.addEventListener('mousemove', _handleMouseMove);
        document.addEventListener('mouseup', _handleMouseUp);
    }

    function _handleTouchStart(e) {
        const item = e.target.closest('.app-item');
        if (!item) return;

        _dragStartX = e.touches[0].clientX;
        _dragStartY = e.touches[0].clientY;
        _dragCurrentGrid = item.closest('.apps-grid');

        _dragLongPressTimer = setTimeout(() => {
            _startDrag(item);
        }, 500);
    }

    function _handleMouseDown(e) {
        const item = e.target.closest('.app-item');
        if (!item) return;

        _dragStartX = e.clientX;
        _dragStartY = e.clientY;
        _dragCurrentGrid = item.closest('.apps-grid');

        _dragLongPressTimer = setTimeout(() => {
            _startDrag(item);
        }, 500);
    }

    function _handleTouchMove(e) {
        if (_dragLongPressTimer && !_dragIsDragging) {
            clearTimeout(_dragLongPressTimer);
            _dragLongPressTimer = null;
            return;
        }
        if (_dragIsDragging) {
            e.preventDefault();
            const touch = e.touches[0];
            _handleDragMove(touch.clientX, touch.clientY);
        }
    }

    function _handleMouseMove(e) {
        if (_dragLongPressTimer && !_dragIsDragging) {
            clearTimeout(_dragLongPressTimer);
            _dragLongPressTimer = null;
            return;
        }
        if (_dragIsDragging) {
            e.preventDefault();
            _handleDragMove(e.clientX, e.clientY);
        }
    }

    function _handleTouchEnd(e) {
        if (_dragLongPressTimer) {
            clearTimeout(_dragLongPressTimer);
            _dragLongPressTimer = null;
        }
        if (_dragIsDragging) {
            _endDrag();
        }
    }

    function _handleMouseUp(e) {
        if (_dragLongPressTimer) {
            clearTimeout(_dragLongPressTimer);
            _dragLongPressTimer = null;
        }
        if (_dragIsDragging) {
            _endDrag();
        }
    }

    function _startDrag(item) {
        _dragIsDragging = true;
        _dragDraggedItem = item;
        item.classList.add('dragging');

        // 动态获取所有网格（因为 rebalancePages 会重建网格）
        const grids = document.querySelectorAll('.apps-grid');
        grids.forEach(g => g.classList.add('drag-mode'));

        // 震动反馈
        if (navigator.vibrate) {
            navigator.vibrate(50);
        }
    }

    function _handleDragMove(x, y) {
        if (!_dragDraggedItem) return;

        const pager = document.getElementById('apps-pager');
        if (!pager) return;
        const pagerRect = pager.getBoundingClientRect();
        const edgeThreshold = 60;

        const isNearLeftEdge = x < pagerRect.left + edgeThreshold;
        const isNearRightEdge = x > pagerRect.right - edgeThreshold;

        pager.classList.remove('drag-left', 'drag-right');
        if (isNearLeftEdge && currentAppsPage > 0) {
            pager.classList.add('drag-left');
        } else if (isNearRightEdge && currentAppsPage < document.querySelectorAll('.apps-page').length - 1) {
            pager.classList.add('drag-right');
        }

        if (_dragAutoScrollTimer) {
            clearTimeout(_dragAutoScrollTimer);
            _dragAutoScrollTimer = null;
        }

        if (isNearLeftEdge && currentAppsPage > 0) {
            _dragAutoScrollTimer = setTimeout(() => {
                pager.classList.remove('drag-left', 'drag-right');
                switchAppsPage(currentAppsPage - 1);
                const newGrid = document.querySelectorAll('.apps-grid')[currentAppsPage];
                if (newGrid) {
                    newGrid.appendChild(_dragDraggedItem);
                    _dragCurrentGrid = newGrid;
                }
            }, 400);
        } else if (isNearRightEdge) {
            const totalPages = document.querySelectorAll('.apps-page').length;
            if (currentAppsPage < totalPages - 1) {
                _dragAutoScrollTimer = setTimeout(() => {
                    pager.classList.remove('drag-left', 'drag-right');
                    switchAppsPage(currentAppsPage + 1);
                    const newGrid = document.querySelectorAll('.apps-grid')[currentAppsPage];
                    if (newGrid) {
                        newGrid.appendChild(_dragDraggedItem);
                        _dragCurrentGrid = newGrid;
                    }
                }, 400);
            }
        }

        const elementBelow = document.elementFromPoint(x, y);
        const targetItem = elementBelow?.closest('.app-item');

        if (targetItem && targetItem !== _dragDraggedItem) {
            const targetGrid = targetItem.closest('.apps-grid');
            if (targetGrid) {
                const allItems = [...targetGrid.querySelectorAll('.app-item')];
                const targetIndex = allItems.indexOf(targetItem);
                const draggedIndex = allItems.indexOf(_dragDraggedItem);

                if (draggedIndex !== -1) {
                    if (draggedIndex < targetIndex) {
                        targetItem.after(_dragDraggedItem);
                    } else {
                        targetItem.before(_dragDraggedItem);
                    }
                } else {
                    targetGrid.appendChild(_dragDraggedItem);
                    const updatedItems = [...targetGrid.querySelectorAll('.app-item')];
                    const updatedTargetIndex = updatedItems.indexOf(targetItem);
                    const newDraggedIndex = updatedItems.indexOf(_dragDraggedItem);

                    if (newDraggedIndex < updatedTargetIndex) {
                        targetItem.after(_dragDraggedItem);
                    } else {
                        targetItem.before(_dragDraggedItem);
                    }
                    _dragCurrentGrid = targetGrid;
                }
            }
        }
    }

    function _endDrag() {
        if (_dragAutoScrollTimer) {
            clearTimeout(_dragAutoScrollTimer);
            _dragAutoScrollTimer = null;
        }
        if (_dragDraggedItem) {
            _dragDraggedItem.classList.remove('dragging');
        }
        // 动态获取所有网格
        const grids = document.querySelectorAll('.apps-grid');
        grids.forEach(g => g.classList.remove('drag-mode'));
        const pager = document.getElementById('apps-pager');
        if (pager) pager.classList.remove('drag-left', 'drag-right');
        _dragIsDragging = false;
        _dragDraggedItem = null;
        _dragCurrentGrid = null;

        // 保存新顺序
        saveAppOrder();

        // 重新平衡页面
        rebalancePages();
    }

    /**
     * 重新平衡页面（确保每页最多8个应用）
     */
    function rebalancePages() {
        const pager = document.getElementById('apps-pager');
        if (!pager) return;

        // 收集所有项目（按当前 DOM 顺序）
        const allItems = [];
        pager.querySelectorAll('.app-item').forEach(item => {
            allItems.push(item);
        });

        // 复用统一的分页逻辑
        rebalancePagesWithItems(allItems);
    }

    function saveAppOrder() {
        const grids = document.querySelectorAll('.apps-grid');
        const newOrder = [];
        grids.forEach(grid => {
            grid.querySelectorAll('.app-item').forEach(item => {
                const app = item.querySelector('.app-icon')?.dataset.app;
                if (app) newOrder.push(app);
            });
        });
        appOrder = newOrder;
        homeSetItem('home_app_order', JSON.stringify(appOrder));
    }

    /**
     * 同步更新 Home 界面的昵称（供外部调用）
     */
    window.updateHomeNicknames = function() {
        if (window.settings) {
            if (window.settings.myName) {
                profileData.me.name = window.settings.myName;
            }
            if (window.settings.partnerName) {
                profileData.partner.name = window.settings.partnerName;
            }
        }
        updateHeroTitleFromProfiles();
    };

    /**
     * 同步更新 Home 界面的头像（供外部调用）
     * @param {string} who - 'me' 或 'partner'
     * @param {string} url - 头像图片 URL
     */
    window.updateHomeAvatar = function(who, url) {
        if (!who || !url || !profileData[who]) return;

        // 更新数据（头像始终全局存储）
        profileData[who].avatar = url;
        homeSetGlobal(`home_avatar_${who}`, url);
        homeSetGlobal(`profile_${who}`, JSON.stringify(profileData[who]));

        // 更新所有显示位置
        // 1. 个人资料页头像
        const avatarEl = document.getElementById(`avatar-${who}`);
        if (avatarEl) avatarEl.src = url;

        // 2. 自定义面板头像
        const customizeAvatar = document.getElementById(`customize-avatar-${who}`);
        if (customizeAvatar) customizeAvatar.src = url;

        // 3. 主页大卡片头像
        const heroAvatar = document.getElementById(`hero-avatar-${who}`);
        if (heroAvatar) heroAvatar.src = url;

        // 4. 聊天界面头像（仅在头像绑定开启时同步）
        if (avatarSyncEnabled) {
            const chatAvatarEl = who === 'me'
                ? document.getElementById('my-avatar')
                : document.getElementById('partner-avatar');
            if (chatAvatarEl) {
                chatAvatarEl.innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
            }

            // 同步到聊天设置内存
            if (window.settings) {
                if (who === 'me') {
                    window.settings.myAvatar = url;
                } else if (who === 'partner') {
                    window.settings.partnerAvatar = url;
                }
            }

            // 直接保存头像到 localforage（不依赖 saveData，确保立即可用）
            const avatarKey = who === 'me' ? 'myAvatar' : 'partnerAvatar';
            if (typeof localforage !== 'undefined' && window.SESSION_ID && window.APP_PREFIX) {
                const storageKey = `${window.APP_PREFIX}${window.SESSION_ID}_${avatarKey}`;
                // 同时保存到 AppStore 作为同步备份
                try {
                    AppStore.setItem(storageKey, url);
                } catch(e) {}
                localforage.setItem(storageKey, url).catch(() => {});
            }
        }

        // 同时触发 saveData 保存其他设置
        if (typeof window.saveData === 'function') {
            window.saveData();
        } else if (typeof window.throttledSaveData === 'function') {
            window.throttledSaveData();
        }
    };

    // 会话切换弹窗
    window.showSessionSwitcher = function() {
        const sessionList = window.sessionList || [];
        const currentSessionId = window.SESSION_ID;

        if (sessionList.length <= 1) {
            (window.showNotification || function(){})('只有一个会话，无法切换', 'warning');
            return;
        }

        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; right: 0; bottom: 0;
            background: rgba(0,0,0,0.5); z-index: 100002;
            display: flex; align-items: center; justify-content: center;
            animation: fadeIn 0.2s ease;
        `;
        overlay.innerHTML = `<style>@keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }</style>`;

        const panel = document.createElement('div');
        panel.style.cssText = `
            background: var(--secondary-bg); border-radius: 18px;
            padding: 20px; width: 85%; max-width: 320px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.4);
            animation: popIn 0.22s cubic-bezier(.34,1.56,.64,1);
        `;
        panel.innerHTML = `
            <style>@keyframes popIn { from { opacity: 0; transform: scale(.93) } to { opacity: 1; transform: scale(1) } }</style>
            <div style="font-size: 15px; font-weight: 700; color: var(--text-primary); margin-bottom: 14px; display: flex; align-items: center; gap: 8px;">
                <i class="fas fa-exchange-alt" style="color: var(--accent-color);"></i>
                切换会话
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px; max-height: 50vh; overflow-y: auto;">
                ${sessionList.map(s => `
                    <button class="session-switch-item ${s.id === currentSessionId ? 'active' : ''}" data-id="${s.id}" style="
                        display: flex; align-items: center; gap: 10px;
                        padding: 12px 14px; border-radius: 12px;
                        border: 1.5px solid ${s.id === currentSessionId ? 'var(--accent-color)' : 'var(--border-color)'};
                        background: ${s.id === currentSessionId ? 'rgba(var(--accent-color-rgb),0.1)' : 'var(--primary-bg)'};
                        color: var(--text-primary); font-size: 13px; cursor: pointer;
                        font-family: var(--font-family); text-align: left;
                        transition: all 0.15s;
                    ">
                        <i class="fas fa-${s.id === currentSessionId ? 'check-circle' : 'circle'}" style="color: ${s.id === currentSessionId ? 'var(--accent-color)' : 'var(--text-secondary)'};"></i>
                        <span style="flex: 1; font-weight: ${s.id === currentSessionId ? '700' : '500'};">${s.name}</span>
                        <span style="font-size: 11px; color: var(--text-secondary);">${new Date(s.createdAt).toLocaleDateString()}</span>
                    </button>
                `).join('')}
            </div>
            <div style="margin-top: 14px; display: flex; gap: 10px;">
                <button id="session-switch-cancel" style="flex: 1; padding: 11px; border: 1.5px solid var(--border-color); border-radius: 12px; background: none; color: var(--text-secondary); font-size: 13px; cursor: pointer; font-family: var(--font-family);">取消</button>
                <button id="session-switch-new" style="flex: 1; padding: 11px; border: none; border-radius: 12px; background: var(--accent-color); color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; font-family: var(--font-family);">新建会话</button>
            </div>
        `;

        overlay.appendChild(panel);
        document.body.appendChild(overlay);

        // 取消按钮
        panel.querySelector('#session-switch-cancel').onclick = () => overlay.remove();
        overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

        // 新建会话按钮
        panel.querySelector('#session-switch-new').onclick = () => {
            overlay.remove();
            if (typeof window.createNewSession === 'function') {
                window.createNewSession(true).then(() => {
                    if (window.ovoReload) window.ovoReload('', 'new-session');
                    else window.location.reload();
                });
            }
        };

        // 会话项点击
        panel.querySelectorAll('.session-switch-item').forEach(btn => {
            btn.onclick = () => {
                const sessionId = btn.dataset.id;
                if (sessionId === currentSessionId) {
                    overlay.remove();
                    return;
                }
                overlay.remove();
                window.location.hash = sessionId;
                if (window.ovoReload) window.ovoReload('', 'switch-session');
                else window.location.reload();
            };
            btn.onmouseenter = () => {
                if (!btn.classList.contains('active')) {
                    btn.style.borderColor = 'var(--accent-color)';
                    btn.style.background = 'rgba(var(--accent-color-rgb),0.05)';
                }
            };
            btn.onmouseleave = () => {
                if (!btn.classList.contains('active')) {
                    btn.style.borderColor = 'var(--border-color)';
                    btn.style.background = 'var(--primary-bg)';
                }
            };
        });
    };

    // 从聊天设置同步数据到 Home 页（供 core.js 调用）
    // 注意：头像和昵称的同步已在 loadSavedSettings 中处理，这里只处理其他数据
    window.syncHomePageData = function() {
        // 更新标题显示
        updateHeroTitleFromProfiles();
    };

    // 暴露给外部调用（由 core.js 的 loadData 完成后调用）
    // DOM 加载完成后只初始化时间更新，设置加载等 loadData 完成后再执行
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            startHomeClock();
        });
    } else {
        startHomeClock();
    }

    // ========== 桌面组件 ==========
    const HOME_WIDGET_DEFS = [
        { id: 'hero', name: '资料卡', desc: '头像、昵称与签名' },
        { id: 'clock', name: '时间日期', desc: '大字时间与日期' },
        { id: 'note', name: '便签', desc: '随手写一句话' },
        { id: 'countdown', name: '纪念日', desc: '距离某个日子还有多少天' }
    ];
    let homeWidgets = ['hero'];

    function widgetHas(id) {
        return homeWidgets.indexOf(id) > -1;
    }

    window.renderHomeWidgets = function () {
        const hero = document.getElementById('hero-card');
        const clock = document.querySelector('.standalone-time');
        if (hero) hero.style.display = widgetHas('hero') ? 'block' : 'none';
        if (clock) clock.style.display = widgetHas('clock') ? 'block' : 'none';

        const host = document.getElementById('home-widget-extras');
        if (host) {
            host.innerHTML = '';
            if (widgetHas('note')) host.appendChild(buildNoteWidget());
            if (widgetHas('countdown')) host.appendChild(buildCountdownWidget());
        }
        renderWidgetList();
    };

    function renderWidgetList() {
        const host = document.getElementById('home-widget-list');
        if (!host) return;
        host.innerHTML = '';

        HOME_WIDGET_DEFS.forEach(function (def) {
            const row = document.createElement('div');
            row.className = 'widget-row';

            const info = document.createElement('div');
            info.className = 'widget-row-info';

            const name = document.createElement('div');
            name.className = 'widget-row-name';
            name.textContent = def.name;

            const desc = document.createElement('div');
            desc.className = 'widget-row-desc';
            desc.textContent = def.desc;

            info.appendChild(name);
            info.appendChild(desc);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'widget-row-btn' + (widgetHas(def.id) ? ' is-on' : '');
            btn.textContent = widgetHas(def.id) ? '移除' : '添加';
            btn.onclick = function () { window.toggleHomeWidget(def.id); };

            row.appendChild(info);
            row.appendChild(btn);
            host.appendChild(row);
        });
    }

    window.toggleHomeWidget = function (id) {
        const idx = homeWidgets.indexOf(id);
        if (idx > -1) homeWidgets.splice(idx, 1);
        else homeWidgets.push(id);
        homeSetItem('home_widgets', JSON.stringify(homeWidgets));
        window.renderHomeWidgets();
        if (id === 'clock' && widgetHas('clock')) updateTime();
    };

    function buildNoteWidget() {
        const card = document.createElement('div');
        card.className = 'home-widget-card';

        const title = document.createElement('div');
        title.className = 'home-widget-title';
        title.textContent = '便签';

        const body = document.createElement('div');
        body.className = 'home-widget-note';
        body.contentEditable = 'true';
        body.spellcheck = false;
        body.textContent = homeGetItem('home_note_text') || '点一下，写下今天想记住的事';
        body.addEventListener('blur', function () {
            homeSetItem('home_note_text', body.textContent.trim());
        });

        card.appendChild(title);
        card.appendChild(body);
        return card;
    }

    function buildCountdownWidget() {
        const card = document.createElement('div');
        card.className = 'home-widget-card';

        const head = document.createElement('div');
        head.className = 'home-widget-head';

        const label = document.createElement('input');
        label.className = 'home-widget-label-input';
        label.type = 'text';
        label.maxLength = 12;
        label.value = homeGetItem('home_countdown_label') || '纪念日';
        label.addEventListener('change', function () {
            homeSetItem('home_countdown_label', label.value.trim() || '纪念日');
        });

        const dateInput = document.createElement('input');
        dateInput.className = 'home-widget-date-input';
        dateInput.type = 'date';
        dateInput.value = homeGetItem('home_countdown_date') || '';

        const days = document.createElement('div');
        days.className = 'home-widget-days';

        const unit = document.createElement('div');
        unit.className = 'home-widget-sub';

        function refresh() {
            const v = dateInput.value;
            if (!v) {
                days.textContent = '—';
                unit.textContent = '选一个日子';
                return;
            }
            const target = new Date(v + 'T00:00:00');
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const diff = Math.round((target - today) / 86400000);
            if (diff > 0) {
                days.textContent = String(diff);
                unit.textContent = '天后';
            } else if (diff === 0) {
                days.textContent = '今天';
                unit.textContent = '就在今天';
            } else {
                days.textContent = String(Math.abs(diff));
                unit.textContent = '天前';
            }
        }

        dateInput.addEventListener('change', function () {
            homeSetItem('home_countdown_date', dateInput.value);
            refresh();
        });

        head.appendChild(label);
        head.appendChild(dateInput);

        const row = document.createElement('div');
        row.className = 'home-widget-days-row';
        row.appendChild(days);
        row.appendChild(unit);

        card.appendChild(head);
        card.appendChild(row);
        refresh();
        return card;
    }

    // ========== 桌面任意区域翻页 ==========
    function initHomeSwipe() {
        const home = document.getElementById('home-container');
        if (!home || home.dataset.swipeBound === '1') return;
        home.dataset.swipeBound = '1';

        let startX = 0;
        let startY = 0;
        let tracking = false;
        let blocked = false;

        home.addEventListener('touchstart', function (e) {
            if (e.touches.length !== 1) return;
            const t = e.target;
            blocked = !!(t.closest('.home-nav-bar') || t.closest('.apps-dots') ||
                t.closest('input') || t.closest('textarea') || t.closest('[contenteditable="true"]') ||
                t.closest('.customize-overlay'));
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            tracking = true;
        }, { passive: true });

        home.addEventListener('touchend', function (e) {
            if (!tracking || blocked) { tracking = false; return; }
            tracking = false;
            if (_dragIsDragging) return;
            const dx = e.changedTouches[0].clientX - startX;
            const dy = e.changedTouches[0].clientY - startY;
            if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
            if (dx < 0) window.switchAppsPage(currentAppsPage + 1);
            else window.switchAppsPage(currentAppsPage - 1);
        }, { passive: true });
    }

    // ============================================================
    // 自由桌面：多页画布 / 图标与组件自由拖动
    // ============================================================
    const DOCK_APP_DEFS = [
        { id: 'dock-appearance', name: '外观设置', icon: '<i class="fas fa-palette"></i>', nav: 0 },
        { id: 'dock-cards', name: '字卡库', icon: '<i class="fas fa-comment-dots"></i>', nav: 1 },
        { id: 'dock-stats', name: '消息统计', icon: '<i class="fas fa-chart-bar"></i>', nav: 2 },
        { id: 'dock-moments', name: '朋友圈', icon: '<i class="fas fa-users"></i>', nav: 3 }
    ];
    DOCK_APP_DEFS.forEach(function (def) {
        if (!defaultAppIcons[def.id]) defaultAppIcons[def.id] = def.icon;
        if (!appNameDefaults[def.id]) appNameDefaults[def.id] = def.name;
        if (appIconOrder.indexOf(def.id) === -1) appIconOrder.push(def.id);
    });

    function paintDockApps() {
        const navItems = document.querySelectorAll('.home-nav-bar .home-nav-item');
        DOCK_APP_DEFS.forEach(function (def) {
            const item = navItems[def.nav];
            if (!item) return;
            const iconBox = item.querySelector('.home-nav-icon');
            if (iconBox) {
                const badge = iconBox.querySelector('.nav-badge');
                iconBox.innerHTML = customAppIcons[def.id]
                    ? '<img src="' + customAppIcons[def.id] + '" alt="">'
                    : (defaultAppIcons[def.id] || '');
                if (badge) iconBox.appendChild(badge);
            }
            const label = item.querySelector('.home-nav-label');
            if (label) label.textContent = customAppNames[def.id] || appNameDefaults[def.id] || def.name;
        });
    }
    window.paintDockApps = paintDockApps;

    const DESK_WIDGET_TYPES = [
        { id: 'hero', name: '资料卡', desc: '头像、昵称与签名', w: 0.94 },
        { id: 'clock', name: '时间日期', desc: '透明大字时间与日期', w: 0.62 },
        { id: 'note', name: '便签', desc: '随手写一句话', w: 0.94 },
        { id: 'countdown', name: '纪念日', desc: '距离某个日子还有多少天', w: 0.6 },
        { id: 'photo', name: '照片', desc: '点一下放一张图', w: 0.44 },
        { id: 'photo2', name: '照片 2', desc: '第二个照片位，2×2 方形', w: 0.44 }
    ];
    const DESK_APP_IDS = ['shop', 'chat', 'mailbox', 'moyu', 'call-records', 'diary', 'fortune', 'mood', 'calendar', 'decide', 'gift-cabinet', 'stats', 'accounting', 'pet', 'ta-phone', 'map'];

    let deskPages = parseInt(homeGetItem('home_desk_pages') || '2', 10);
    if (!(deskPages >= 1 && deskPages <= 6)) deskPages = 2;
    let appPositions = {};
    try { appPositions = JSON.parse(homeGetItem('home_app_positions') || '{}') || {}; } catch (e) { appPositions = {}; }
    let deskWidgets = null;
    try { deskWidgets = JSON.parse(homeGetItem('home_desk_widgets') || 'null'); } catch (e) { deskWidgets = null; }
    if (!Array.isArray(deskWidgets) || !deskWidgets.length) deskWidgets = defaultDeskWidgets();
    deskWidgets = deskWidgets.filter(function (w) { return w && typeof w === 'object' && w.id && w.type; });
    if (!deskWidgets.length) deskWidgets = defaultDeskWidgets();
    /* v98：图标文件夹（桌面图标两两合并成一个文件夹） */
    let deskFolders = [];
    try { deskFolders = JSON.parse(homeGetItem('home_desk_folders') || '[]') || []; } catch (e) { deskFolders = []; }
    if (!Array.isArray(deskFolders)) deskFolders = [];
    deskFolders = deskFolders.filter(function (f) {
        return f && typeof f === 'object' && f.id && Array.isArray(f.apps) && f.apps.length;
    });
    if (!appPositions || typeof appPositions !== 'object' || Array.isArray(appPositions)) appPositions = {};
    Object.keys(appPositions).forEach(function (k) {
        var r = appPositions[k];
        if (!r || typeof r !== 'object' ||
            typeof r.x !== 'number' || !isFinite(r.x) ||
            typeof r.y !== 'number' || !isFinite(r.y) ||
            typeof r.p !== 'number' || !isFinite(r.p)) delete appPositions[k];
    });

    let deskPrepared = false;
    let deskPageIndex = 0;
    /* v100：桌面网格模型（照抄 O_Q）：每页 24 格，组件用 col/row/span 占矩形 */
    const OQ_LAYOUT_KEY = 'home_desk_layout';
    let deskLayout = null;
    let deskEditing = false;
    let deskPressTimer = null;
    let deskPending = null;
    let deskDrag = null;
    let deskSwipe = null;
    let deskSuppressClick = false;
    let deskPhotoPickId = null;

    function deskClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    function defaultDeskWidgets() {
        return [
            { id: 'hero', type: 'hero', p: 0, x: 0.03, y: 0.012, w: 0.94 },
            { id: 'note', type: 'note', p: 1, x: 0.03, y: 0.02, w: 0.94 },
            { id: 'countdown', type: 'countdown', p: 1, x: 0.03, y: 0.235, w: 0.6 }
        ];
    }

    let oqSaveTimer = null;
    function saveDeskState() {
        /* 桌面拖动/翻页会高频触发保存，合并成一次写入，避免主线程反复同步写 localStorage */
        if (oqSaveTimer) return;
        oqSaveTimer = setTimeout(function () { oqSaveTimer = null; saveDeskStateNow(); }, 220);
    }
    function saveDeskStateNow() {
        if (oqSaveTimer) { clearTimeout(oqSaveTimer); oqSaveTimer = null; }
        if (deskLayout) {
            deskPages = deskLayout.pages.length;
            try { homeSetItem(OQ_LAYOUT_KEY, JSON.stringify({ pages: deskLayout.pages, page: deskLayout.page })); } catch (e) { }
        }
        homeSetItem('home_desk_pages', String(deskPages));
        try { homeSetItem('home_app_positions', JSON.stringify(appPositions)); } catch (e) { }
        try { homeSetItem('home_desk_widgets', JSON.stringify(deskWidgets)); } catch (e) {}
        try { homeSetItem('home_desk_folders', JSON.stringify(deskFolders)); } catch (e) {}
    }
    window.addEventListener('pagehide', function () { try { saveDeskStateNow(); } catch (e) { } });
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') { try { saveDeskStateNow(); } catch (e) { } }
    });

    function folderOfApp(app) {
        for (var i = 0; i < deskFolders.length; i++) {
            if (deskFolders[i].apps.indexOf(app) > -1) return deskFolders[i];
        }
        return null;
    }

    function deskDefaultPage(app) {
        const idx = DESK_APP_IDS.indexOf(app);
        return idx >= 11 ? 1 : 0;
    }

    function deskItemApp(el) {
        const icon = el.querySelector('.app-icon');
        return icon && icon.dataset.app;
    }

/* ======================================================================
       v100 桌面内核：照抄 O_Q 的「24 格网格 + 让位插入 + 组件矩形占位
       + translate3d 翻页 + ghost 拖拽 + 长按进编辑态」逻辑
       ====================================================================== */
    const GRID_COLS = 4;
    const GRID_ROWS = 6;
    const GRID_SLOTS = GRID_COLS * GRID_ROWS;

    let oqHeroNode = null;
    let oqTimeNode = null;
    let oqPressTimer = null;
    let oqPress = null;
    let oqPan = null;
    let oqGhost = null;

    /* ---------- 基础：格子 / 组件占位 ---------- */
    function oqEmptyPage() {
        const a = [];
        for (let i = 0; i < GRID_SLOTS; i++) a.push(null);
        return a;
    }

    function oqWidgetSpan(type) {
        /* 组件占位：资料卡 4×3（横 4 竖 3）、时间日期 4×2、便签 4×1（通栏短卡），其余 2×2 */
        if (type === 'hero') return { sc: 4, sr: 3 };
        if (type === 'note') return { sc: 4, sr: 1 };
        if (type === 'clock' || type === 'iosclock' || type === 'time') return { sc: 4, sr: 2 };
        return { sc: 2, sr: 2 };
    }

    function oqWidgetPage(w) {
        return (typeof w.page === 'number' && w.page >= 0) ? w.page : 0;
    }

    function oqNormWidget(w) {
        /* 老版本里「时钟 / iosclock / time」是同一类组件的不同名字，统一归到 clock */
        if (w.type === 'iosclock' || w.type === 'time') w.type = 'clock';
        const sp = oqWidgetSpan(w.type);
        if (typeof w.sc !== 'number' || !w.sc) w.sc = sp.sc;
        if (typeof w.sr !== 'number' || !w.sr) w.sr = sp.sr;
        /* v105：尺寸按定义强制对齐，修掉「写着 4×2 实际按老数据 2×2 显示」 */
        if (w.type === 'hero') { w.sc = 4; w.sr = 3; }
        if (w.type === 'note') { w.sc = 4; w.sr = 1; }
        if (w.type === 'clock') { w.sc = 4; w.sr = 2; }
        if (typeof w.page !== 'number') w.page = (typeof w.p === 'number' ? w.p : 0);
        if (typeof w.col !== 'number') {
            const x = (typeof w.x === 'number') ? w.x : 0.03;
            w.col = Math.round(x * GRID_COLS);
        }
        if (typeof w.row !== 'number') {
            const y = (typeof w.y === 'number') ? w.y : 0.02;
            w.row = Math.round(y * GRID_ROWS);
        }
        w.col = Math.max(0, Math.min(GRID_COLS - w.sc, Math.round(w.col)));
        w.row = Math.max(0, Math.min(GRID_ROWS - w.sr, Math.round(w.row)));
        return w;
    }

    function oqWidgetAt(pi, ci, skipId) {
        const col = ci % GRID_COLS;
        const row = Math.floor(ci / GRID_COLS);
        for (let i = 0; i < deskWidgets.length; i++) {
            const w = deskWidgets[i];
            if (!w || w.id === skipId) continue;
            if (oqWidgetPage(w) !== pi) continue;
            const sp = oqWidgetSpan(w.type);
            const sc = w.sc || sp.sc;
            const sr = w.sr || sp.sr;
            if (col >= w.col && col < w.col + sc && row >= w.row && row < w.row + sr) return w;
        }
        return null;
    }

    function oqRectFree(pi, col, row, sc, sr, skipId) {
        if (!deskLayout || !deskLayout.pages[pi]) return false;
        if (col < 0 || row < 0 || col + sc > GRID_COLS || row + sr > GRID_ROWS) return false;
        for (let r = row; r < row + sr; r++) {
            for (let c = col; c < col + sc; c++) {
                const ci = r * GRID_COLS + c;
                if (deskLayout.pages[pi][ci]) return false;
                if (oqWidgetAt(pi, ci, skipId)) return false;
            }
        }
        return true;
    }

    function oqFindFreeOnPage(pi, sc, sr, skipId) {
        let best = null;
        let bestD = 1e9;
        for (let r = 0; r <= GRID_ROWS - sr; r++) {
            for (let c = 0; c <= GRID_COLS - sc; c++) {
                if (!oqRectFree(pi, c, r, sc, sr, skipId)) continue;
                const d = r * GRID_COLS + c;
                if (d < bestD) { bestD = d; best = { col: c, row: r }; }
            }
        }
        return best;
    }

    function oqFindFreeNear(pi, col, row, sc, sr, skipId) {
        let best = null;
        let bestD = 1e9;
        for (let r = 0; r <= GRID_ROWS - sr; r++) {
            for (let c = 0; c <= GRID_COLS - sc; c++) {
                if (!oqRectFree(pi, c, r, sc, sr, skipId)) continue;
                const d = Math.abs(c - col) + Math.abs(r - row);
                if (d < bestD) { bestD = d; best = { col: c, row: r }; }
            }
        }
        return best;
    }

    /* 组件确定性排布：大面积优先，占位冲突的就找最近空格（照抄 O_Q 的 findFreeNear 思路） */
    function oqRectTaken(pi, col, row, sc, sr, rects) {
        if (!deskLayout || !deskLayout.pages[pi]) return true;
        if (col < 0 || row < 0 || col + sc > GRID_COLS || row + sr > GRID_ROWS) return true;
        for (let r = row; r < row + sr; r++) {
            for (let c = col; c < col + sc; c++) {
                if (deskLayout.pages[pi][r * GRID_COLS + c]) return true;
            }
        }
        for (let i = 0; i < rects.length; i++) {
            const o = rects[i];
            if (o.page !== pi) continue;
            if (col < o.col + o.sc && o.col < col + sc && row < o.row + o.sr && o.row < row + sr) return true;
        }
        return false;
    }

    function oqRepackWidgets() {
        if (!deskLayout) return;
        deskWidgets.forEach(oqNormWidget);
        /* v121：便签从 4×2 改成 4×1 后，把原来被它占住的下一行组件（纪念日）往上收 */
        const noteWidget = deskWidgets.filter(function (w) { return w.type === 'note'; })[0];
        if (noteWidget) {
            const notePage = oqWidgetPage(noteWidget);
            const noteBottom = noteWidget.row + noteWidget.sr;
            deskWidgets.forEach(function (w) {
                if (!w || w.id === noteWidget.id || oqWidgetPage(w) !== notePage) return;
                if (w.type !== 'countdown') return;
                if (w.row >= noteBottom && w.row <= noteBottom + 1) w.row = noteBottom;
            });
        }
        const sorted = deskWidgets.slice().sort(function (a, b) {
            const A = (a.sc || 1) * (a.sr || 1);
            const B = (b.sc || 1) * (b.sr || 1);
            if (B !== A) return B - A;
            if (oqWidgetPage(a) !== oqWidgetPage(b)) return oqWidgetPage(a) - oqWidgetPage(b);
            if (a.row !== b.row) return a.row - b.row;
            return a.col - b.col;
        });
        const rects = [];
        sorted.forEach(function (w) {
            oqNormWidget(w);
            const page = oqWidgetPage(w);
            let col = w.col;
            let row = w.row;
            if (oqRectTaken(page, col, row, w.sc, w.sr, rects)) {
                let found = null;
                // 先在原页找最近空格（照抄 O_Q 的 findFreeNear）
                for (let r = 0; r <= GRID_ROWS - w.sr && !found; r++) {
                    for (let c = 0; c <= GRID_COLS - w.sc && !found; c++) {
                        if (!oqRectTaken(page, c, r, w.sc, w.sr, rects)) found = { page: page, col: c, row: r };
                    }
                }
                // 原页塞不下，再退到其它页
                for (let p = 0; p < deskLayout.pages.length && !found; p++) {
                    if (p === page) continue;
                    for (let r = 0; r <= GRID_ROWS - w.sr && !found; r++) {
                        for (let c = 0; c <= GRID_COLS - w.sc && !found; c++) {
                            if (!oqRectTaken(p, c, r, w.sc, w.sr, rects)) found = { page: p, col: c, row: r };
                        }
                    }
                }
                if (!found) {
                    deskLayout.pages.push(oqEmptyPage());
                    found = { page: deskLayout.pages.length - 1, col: 0, row: 0 };
                }
                w.page = found.page;
                w.col = found.col;
                w.row = found.row;
            }
            rects.push({ page: oqWidgetPage(w), col: w.col, row: w.row, sc: w.sc, sr: w.sr });
        });
    }

    /* v105：组件变大（资料卡 4×3）后，把被盖住的图标/文件夹挪到本页空格或新页，避免重叠 */
    function oqRescueCoveredApps() {
        if (!deskLayout) return;
        deskLayout.pages.forEach(function (cells, pi) {
            for (let ci = 0; ci < GRID_SLOTS; ci++) {
                const v = cells[ci];
                if (typeof v !== 'string' || !v) continue;
                if (!oqWidgetAt(pi, ci)) continue;
                let free = -1;
                for (let j = 0; j < GRID_SLOTS; j++) {
                    if (!cells[j] && !oqWidgetAt(pi, j)) { free = j; break; }
                }
                if (free >= 0) {
                    cells[free] = v;
                    cells[ci] = null;
                } else {
                    deskLayout.pages.push(oqEmptyPage());
                    const np = deskLayout.pages.length - 1;
                    cells[ci] = null;
                    deskLayout.pages[np][0] = v;
                }
            }
        });
    }

    function oqFirstFreeCell(pi) {
        const arr = deskLayout.pages[pi];
        for (let i = 0; i < GRID_SLOTS; i++) {
            if (arr[i]) continue;
            if (oqWidgetAt(pi, i)) continue;
            return i;
        }
        return -1;
    }

    /* ---------- 让位插入（O_Q 的 insertAt：目标有图标时向最近的空格推一格） ---------- */
    function oqInsertApp(pi, spot, app) {
        const arr = deskLayout.pages[pi];
        if (!arr) return false;
        if (arr[spot] && arr[spot] !== app) {
            let empty = -1;
            let best = 1e9;
            for (let i = 0; i < GRID_SLOTS; i++) {
                if (arr[i]) continue;
                if (oqWidgetAt(pi, i)) continue;
                const d = Math.abs(i - spot);
                if (d < best) { best = d; empty = i; }
            }
            if (empty < 0) return false;
            const lo = Math.min(empty, spot);
            const hi = Math.max(empty, spot);
            let blocked = false;
            for (let i = lo; i <= hi; i++) {
                if (oqWidgetAt(pi, i)) { blocked = true; break; }
            }
            if (blocked) {
                arr[empty] = arr[spot];
                arr[spot] = null;
            } else if (empty > spot) {
                for (let i = empty; i > spot; i--) arr[i] = arr[i - 1];
            } else {
                for (let i = empty; i < spot; i++) arr[i] = arr[i + 1];
            }
        }
        arr[spot] = app;
        return true;
    }

    function oqRemoveEverywhere(app) {
        if (!deskLayout) return;
        deskLayout.pages.forEach(function (p) {
            for (let i = 0; i < GRID_SLOTS; i++) if (p[i] === app) p[i] = null;
        });
        deskFolders.forEach(function (f) {
            const k = f.apps.indexOf(app);
            if (k > -1) f.apps.splice(k, 1);
        });
        oqDissolveThinFolders();
    }

    function oqDissolveThinFolders() {
        if (!deskLayout) return;
        let changed = false;
        deskFolders = deskFolders.filter(function (f) {
            if (f.apps.length >= 2) return true;
            changed = true;
            const rest = f.apps.slice();
            deskLayout.pages.forEach(function (p) {
                for (let i = 0; i < GRID_SLOTS; i++) {
                    if (p[i] === 'f:' + f.id) p[i] = null;
                }
            });
            rest.forEach(function (app) { oqPlaceAppAnywhere(app); });
            return false;
        });
        if (changed) deskFolders.forEach(function (f) { });
    }

    function oqPlaceAppAnywhere(app) {
        for (let pi = 0; pi < deskLayout.pages.length; pi++) {
            const ci = oqFirstFreeCell(pi);
            if (ci > -1) { deskLayout.pages[pi][ci] = app; return; }
        }
        deskLayout.pages.push(oqEmptyPage());
        deskLayout.pages[deskLayout.pages.length - 1][0] = app;
    }

    function oqFolderById(id) {
        for (let i = 0; i < deskFolders.length; i++) if (deskFolders[i].id === id) return deskFolders[i];
        return null;
    }

    /* ---------- 布局装载 / 首次生成 ---------- */
    function oqNormalizePages(pages) {
        const out = [];
        pages.forEach(function (p) {
            const arr = oqEmptyPage();
            if (Array.isArray(p)) {
                for (let i = 0; i < GRID_SLOTS; i++) {
                    const v = p[i];
                    if (typeof v === 'string' && v && v.indexOf('f:') === -1) arr[i] = v;
                    else if (typeof v === 'string' && v.indexOf('f:') === 0) arr[i] = v;
                    else if (v && typeof v === 'object') arr[i] = null;
                }
            }
            out.push(arr);
        });
        return out.length ? out : [oqEmptyPage()];
    }

    function oqInitLayout() {
        deskWidgets.forEach(oqNormWidget);
        let saved = null;
        try { saved = JSON.parse(homeGetItem(OQ_LAYOUT_KEY) || 'null'); } catch (e) { saved = null; }
        if (saved && Array.isArray(saved.pages) && saved.pages.length) {
            deskLayout = {
                pages: oqNormalizePages(saved.pages),
                page: (typeof saved.page === 'number' ? saved.page : 0)
            };
            // 补回被丢掉/重复的图标，保证每个 app 都有位置
            const seen = {};
            deskLayout.pages.forEach(function (p) {
                p.forEach(function (v) {
                    if (typeof v === 'string' && v.indexOf('f:') === -1) seen[v] = true;
                });
            });
            deskFolders.forEach(function (f) {
                deskLayout.pages.forEach(function (p) {
                    for (let i = 0; i < GRID_SLOTS; i++) if (p[i] === 'f:' + f.id) seen[f.id] = true;
                });
            });
            deskFolders.forEach(function (f) { f.apps.forEach(function (a) { seen[a] = true; }); });
            DESK_APP_IDS.forEach(function (app) {
                if (seen[app]) return;
                oqPlaceAppAnywhere(app);
            });
            deskWidgets.forEach(function (w) {
                while (deskLayout.pages.length <= oqWidgetPage(w)) deskLayout.pages.push(oqEmptyPage());
            });
            oqRepackWidgets();
            oqRescueCoveredApps();
        } else {
            deskLayout = { pages: [oqEmptyPage()], page: 0 };
            oqBuildDefaultLayout();
        }
        /* v113：读取旧布局时回收没有图标/组件的空页 */
        oqCleanupPages();
        deskLayout.page = Math.max(0, Math.min(deskLayout.pages.length - 1, deskLayout.page));
        deskPages = deskLayout.pages.length;
    }

    function oqBuildDefaultLayout() {
        deskLayout.pages = [oqEmptyPage()];
        // 先放组件：按面积从大到小确定性排布，冲突的自动找最近空格
        deskWidgets.forEach(function (w) {
            oqNormWidget(w);
            while (deskLayout.pages.length <= oqWidgetPage(w)) deskLayout.pages.push(oqEmptyPage());
        });
        oqRepackWidgets();
        // 再按旧顺序放图标（同页内 y 升序 x 升序）
        const order = DESK_APP_IDS.slice().sort(function (a, b) {
            const ra = appPositions[a];
            const rb = appPositions[b];
            const pa = ra ? ra.p : (DESK_APP_IDS.indexOf(a) >= 11 ? 1 : 0);
            const pb = rb ? rb.p : (DESK_APP_IDS.indexOf(b) >= 11 ? 1 : 0);
            const ya = ra ? ra.y : 2;
            const yb = rb ? rb.y : 2;
            const xa = ra ? ra.x : 0;
            const xb = rb ? rb.x : 0;
            if (pa !== pb) return pa - pb;
            if (Math.abs(ya - yb) > 0.02) return ya - yb;
            return xa - xb;
        });
        order.forEach(function (app) {
            if (folderOfApp(app)) return;
            oqPlaceAppAnywhere(app);
        });
        oqCleanupPages();
    }

    function oqCleanupPages() {
        if (!deskLayout) return;
        /* v113：没有图标/组件的空页自动回收；至少保留第一页 */
        for (let i = deskLayout.pages.length - 1; i > 0; i--) {
            const p = deskLayout.pages[i];
            const hasApp = p.some(function (v) { return !!v; });
            const hasW = deskWidgets.some(function (w) { return oqWidgetPage(w) === i; });
            if (hasApp || hasW) continue;
            deskLayout.pages.splice(i, 1);
            deskWidgets.forEach(function (w) { if (oqWidgetPage(w) > i) w.page -= 1; });
            if (deskLayout.page > i) deskLayout.page -= 1;
        }
        deskLayout.page = Math.max(0, Math.min(deskLayout.pages.length - 1, deskLayout.page));
        deskPages = deskLayout.pages.length;
    }

    function oqSaveLayout() {
        if (!deskLayout) return;
        try { homeSetItem(OQ_LAYOUT_KEY, JSON.stringify({ pages: deskLayout.pages, page: deskLayout.page })); } catch (e) { }
    }

    /* ---------- 图标 / 文件夹 / 组件 的视觉节点 ---------- */
    const OQ_ICON_TPL = {};

    function oqHarvestTemplates() {
        const pager = document.getElementById('apps-pager');
        if (!pager) return;
        const items = Array.prototype.slice.call(pager.querySelectorAll('.app-item'));
        items.forEach(function (it) {
            const icon = it.querySelector('.app-icon');
            const app = icon && icon.dataset.app;
            if (!app || OQ_ICON_TPL[app]) return;
            OQ_ICON_TPL[app] = it.cloneNode(true);
        });
    }

    function oqAppLabel(app) {
        return customAppNames[app] || appNameDefaults[app] || app;
    }

    function oqBuildAppTile(app) {
        const tpl = OQ_ICON_TPL[app];
        let node;
        if (tpl) {
            node = tpl.cloneNode(true);
            node.classList.remove('dragging');
        } else {
            node = document.createElement('div');
            node.className = 'app-item';
            node.setAttribute('onclick', "openApp('" + app + "')");
            node.innerHTML = '<div class="app-icon" data-app="' + app + '"></div><span class="app-name"></span>';
        }
        node.classList.add('oq-app');
        node.dataset.app = app;
        const icon = node.querySelector('.app-icon');
        if (icon) {
            if (customAppIcons[app]) icon.innerHTML = '<img src="' + customAppIcons[app] + '" alt="">';
            else if (!tpl && defaultAppIcons[app]) icon.innerHTML = defaultAppIcons[app];
        }
        const label = node.querySelector('.app-name');
        if (label) label.textContent = oqAppLabel(app);
        return node;
    }

    function oqBuildFolderTile(fid) {
        const f = oqFolderById(fid);
        const box = document.createElement('div');
        box.className = 'oq-folder';
        box.dataset.folder = fid;
        if (!f) { box.classList.add('is-empty'); return box; }
        const wrap = document.createElement('div');
        wrap.className = 'oq-folder-tile';
        const shown = f.apps.length > 4 ? f.apps.slice(0, 3) : f.apps.slice(0, 4);
        shown.forEach(function (app) {
            const mini = document.createElement('div');
            mini.className = 'oq-folder-mini';
            const icon = document.createElement('div');
            icon.className = 'app-icon';
            if (customAppIcons[app]) icon.innerHTML = '<img src="' + customAppIcons[app] + '" alt="">';
            else icon.innerHTML = defaultAppIcons[app] || '';
            mini.appendChild(icon);
            wrap.appendChild(mini);
        });
        if (f.apps.length > 4) {
            const more = document.createElement('div');
            more.className = 'oq-folder-more';
            more.textContent = '+' + (f.apps.length - 3);
            wrap.appendChild(more);
        }
        box.appendChild(wrap);
        const nm = document.createElement('span');
        nm.className = 'app-name oq-folder-name';
        nm.textContent = f.name || '文件夹';
        box.appendChild(nm);
        /* 点一下打开文件夹（编辑态下点开是为了整理，也允许） */
        box.addEventListener('click', function (e) {
            if (deskSuppressClick) return;
            e.preventDefault();
            e.stopPropagation();
            window.openFolderOverlay(fid);
        });
        return box;
    }

    /* ---------- 时钟组件：完全照参考图（Dec. 21 | Monday / 22:03 / Battery / Week） ---------- */
    const OQ_PAW_SVG = '<svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<ellipse cx="50" cy="66" rx="23" ry="19"/>' +
        '<ellipse cx="24" cy="40" rx="10" ry="13" transform="rotate(-18 24 40)"/>' +
        '<ellipse cx="43" cy="26" rx="10" ry="13"/>' +
        '<ellipse cx="66" cy="26" rx="10" ry="13"/>' +
        '<ellipse cx="82" cy="42" rx="10" ry="13" transform="rotate(20 82 42)"/></svg>';
    const OQ_ARC_SVG = '<svg viewBox="0 0 90 60" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M4 56 C 12 20, 58 4, 84 30" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/></svg>';

    function oqBatteryPercent() {
        const v = parseInt(homeGetItem('home_clock_battery'), 10);
        if (v >= 0 && v <= 100) return v;
        return 25;
    }

    function buildDeskIosClockWidget(w) {
        const card = document.createElement('div');
        card.className = 'oq-clock-card';

        card.innerHTML =
            '<div class="oq-clock-deco">' +
            '<span class="oq-paw-arc oq-arc-l">' + OQ_ARC_SVG + '</span>' +
            '<span class="oq-paw-arc oq-arc-r">' + OQ_ARC_SVG + '</span>' +
            '<span class="oq-paw oq-paw-a">' + OQ_PAW_SVG + '</span>' +
            '<span class="oq-paw oq-paw-b">' + OQ_PAW_SVG + '</span>' +
            '</div>' +
            '<div class="oq-clock-date"><span class="oq-cd-en">--.--</span><span class="oq-cd-sep"></span><span class="oq-cd-wk">Monday</span></div>' +
            '<div class="oq-clock-time">--:--</div>' +
            '<div class="oq-clock-stats">' +
            '<div class="oq-clock-stat"><div class="oq-cs-row"><span class="oq-cs-label">Battery</span><span class="oq-cs-val">--%</span></div><div class="oq-cs-bar"><i></i></div></div>' +
            '<div class="oq-clock-stat"><div class="oq-cs-row"><span class="oq-cs-label">Week Remaining</span><span class="oq-cs-val">--%</span></div><div class="oq-cs-bar"><i></i></div></div>' +
            '</div>';

        const dateEn = card.querySelector('.oq-cd-en');
        const dateWk = card.querySelector('.oq-cd-wk');
        const timeEl = card.querySelector('.oq-clock-time');
        const battVal = card.querySelectorAll('.oq-cs-val')[0];
        const weekVal = card.querySelectorAll('.oq-cs-val')[1];
        const battBar = card.querySelectorAll('.oq-cs-bar i')[0];
        const weekBar = card.querySelectorAll('.oq-cs-bar i')[1];

        const EN_M = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
        const EN_W = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        function bjNow() {
            /* 固定北京时间，不跟随系统时区 */
            const d = new Date(Date.now() + (new Date().getTimezoneOffset() + 480) * 60000);
            return d;
        }

        function paint() {
            const d = bjNow();
            dateEn.textContent = EN_M[d.getMonth()] + ' ' + d.getDate();
            dateWk.textContent = EN_W[d.getDay()];
            const hh = String(d.getHours()).padStart(2, '0');
            const mm = String(d.getMinutes()).padStart(2, '0');
            timeEl.textContent = hh + ':' + mm;
            const batt = oqBatteryPercent();
            battVal.textContent = batt + '%';
            battBar.style.width = batt + '%';
            const wk = Math.max(0, Math.round((7 - (d.getDay() || 7)) / 7 * 100));
            weekVal.textContent = wk + '%';
            weekBar.style.width = wk + '%';
        }

        paint();
        w.__paint = paint;
        return card;
    }

    /* ---------- 照片组件（photo / photo2 / photo3） ---------- */
    function oqPhotoData(w) {
        return homeGetItem('home_photo_' + w.id) || '';
    }

    function buildDeskPhotoWidget(w) {
        const box = document.createElement('div');
        box.className = 'desk-photo' + (w.type === 'photo3' ? ' is-polaroid' : '') + (w.type === 'photo2' ? ' is-square' : '');
        const src = oqPhotoData(w);

        function paint() {
            const cur = oqPhotoData(w);
            box.innerHTML = cur
                ? '<img src="' + cur + '" alt="">'
                : '<div class="desk-photo-empty">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>' +
                '<span>点一下放照片</span></div>';
            if (w.type === 'photo3' && cur) {
                const cap = document.createElement('div');
                cap.className = 'desk-photo-cap';
                cap.textContent = homeGetItem('home_photo_cap_' + w.id) || '';
                box.appendChild(cap);
            }
            box.onclick = function (e) {
                e.stopPropagation();
                oqPickDeskPhoto(w);
            };
        }
        paint();
        w.__paint = paint;
        return box;
    }

    function oqPickDeskPhoto(w) {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*';
        inp.style.display = 'none';
        inp.onchange = function () {
            const f = inp.files && inp.files[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = function (ev) {
                try {
                    homeSetItem('home_photo_' + w.id, String(ev.target.result || ''));
                    if (typeof w.__paint === 'function') w.__paint();
                    if (typeof renderDesk === 'function') renderDesk();
                } catch (err) { }
            };
            reader.readAsDataURL(f);
        };
        document.body.appendChild(inp);
        inp.click();
        setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 4000);
    }

    /* 组件内容分发：只允许已实现的类型，未知类型直接跳过，绝不让整页渲染挂掉 */
    function oqWidgetContent(w) {
        switch (w.type) {
            case 'hero': return oqHeroContent();
            case 'clock':
            case 'iosclock':
            case 'time': return buildDeskIosClockWidget(w);
            case 'note': return buildNoteWidget();
            case 'countdown': return buildCountdownWidget();
            case 'photo':
            case 'photo2':
            case 'photo3': return buildDeskPhotoWidget(w);
            default: return null;
        }
    }

    function oqHeroContent() {
        if (!oqHeroNode) {
            oqHeroNode = document.createElement('div');
            oqHeroNode.className = 'hero-card';
            oqHeroNode.innerHTML = '<div class="hero-card-bottom"><div class="hero-content-bottom"><div class="hero-title">我 &amp; 梦角</div><div class="hero-subtitle">两颗缠绕的心 会走同一条路</div></div></div>';
            oqHeroNode.addEventListener('click', function () { try { openCustomizePanel(); } catch (e) { } });
        }
        oqHeroNode.style.display = '';
        return oqHeroNode;
    }

    function oqLegacyWidgetContent(w) {
        /* 保留兼容入口，但所有类型都走新分发，不再引用已删除的旧构建器 */
        return oqWidgetContent(w);
    }

    function oqWidgetName(type) {
        for (let i = 0; i < DESK_WIDGET_TYPES.length; i++) {
            if (DESK_WIDGET_TYPES[i].id === type) return DESK_WIDGET_TYPES[i].name;
        }
        return '组件';
    }

    function oqBuildWidgetBox(w) {
        oqNormWidget(w);
        const sp = oqWidgetSpan(w.type);
        const sc = w.sc || sp.sc;
        const sr = w.sr || sp.sr;
        let content = null;
        try { content = oqWidgetContent(w); } catch (e) { console.warn('[desk] 组件构建失败：' + w.type, e); }
        if (!content) return null;
        const box = document.createElement('div');
        box.className = 'oq-widget';
        box.dataset.id = w.id;
        box.dataset.type = w.type;
        /* 行高由 --oq-row-h 决定（贴住网格真实行高，避免组件和图标行错位） */
        box.style.left = (w.col / GRID_COLS * 100) + '%';
        box.style.top = 'calc(var(--oq-row-h, 104px) * ' + w.row + ')';
        box.style.width = (sc / GRID_COLS * 100) + '%';
        box.style.height = 'calc(var(--oq-row-h, 104px) * ' + sr + ')';
        const inner = document.createElement('div');
        inner.className = 'oq-widget-inner';
        inner.appendChild(content);
        box.appendChild(inner);
        oqApplyWidgetStyle(w, inner);
        if (deskEditing) oqAttachWidgetBadges(box, w);
        return box;
    }

    /* 编辑态角标：右上角删除；便签 / 纪念日 左上角编辑（文字颜色、背景、恢复默认） */
    function oqAttachWidgetBadges(box, w) {
        const inset = (w.col === 0 || w.row === 0) ? ' is-inset' : '';
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'oq-w-badge' + inset;
        del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        del.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            oqRemoveWidget(w.id);
        });
        box.appendChild(del);
        if (w.type === 'note' || w.type === 'countdown') {
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'oq-w-edit' + inset;
            edit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>';
            edit.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                oqOpenWidgetEditor(w);
            });
            box.appendChild(edit);
        }
    }

    function oqRowH() {
        const pager = oqPager();
        if (!pager) return 104;
        const v = parseFloat(pager.style.getPropertyValue('--oq-row-h'));
        return (v > 0) ? v : 104;
    }

    function oqSyncRowH(pager) {
        const h = (pager && pager.clientHeight) || 0;
        if (!h) return;
        /* 6 行铺满一屏会显得上下间距过大；按 7 等分算行高，行距接近手机桌面 */
        const rowH = Math.max(86, Math.min(116, Math.round(h / 7)));
        pager.style.setProperty('--oq-row-h', rowH + 'px');
    }

    /* ---------- 渲染 ---------- */
    function oqPager() { return document.getElementById('apps-pager'); }

    function oqApplyTransform(animate, dx) {
        const pager = oqPager();
        if (!pager || !deskLayout) return;
        const track = pager.querySelector('.oq-track');
        if (!track) return;
        const w = pager.clientWidth || 1;
        track.style.transition = animate ? 'transform .34s cubic-bezier(.32,.72,0,1)' : 'none';
        track.style.transform = 'translate3d(' + ((-deskLayout.page * w) + (dx || 0)) + 'px,0,0)';
    }

    function oqPageHasContent(index) {
        if (!deskLayout || !deskLayout.pages[index]) return false;
        const hasApp = deskLayout.pages[index].some(function (v) { return !!v; });
        const hasWidget = deskWidgets.some(function (w) { return oqWidgetPage(w) === index; });
        return hasApp || hasWidget;
    }

    function oqRenderDots() {
        const dots = document.getElementById('apps-dots');
        if (!dots || !deskLayout) return;
        dots.innerHTML = '';
        deskLayout.pages.forEach(function (_, i) {
            const d = document.createElement('span');
            d.className = 'apps-dot' + (i === deskLayout.page ? ' active' : '');
            d.addEventListener('click', function () { window.switchAppsPage(i); });
            dots.appendChild(d);
        });
        /* v112：加号/减号只在长按进入编辑态后出现，平时不占分页条 */
        if (!deskEditing) return;
        if (deskLayout.pages.length > 1) {
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'apps-dot apps-dot-del';
            del.textContent = '−';
            del.setAttribute('aria-label', '删除当前桌面页');
            del.title = oqPageHasContent(deskLayout.page) ? '删除当前页（含图标/组件）' : '删除当前空白页';
            del.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                window.removeDeskPage(deskLayout.page);
            });
            dots.appendChild(del);
        }
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'apps-dot apps-dot-add';
        add.textContent = '+';
        add.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            window.addDeskPage();
        });
        dots.appendChild(add);
    }

    function renderDesk() {
        const pager = oqPager();
        if (!pager) return;
        try {
            oqRenderDeskInner(pager);
        } catch (e) {
            console.error('[desk] 渲染失败，重建默认桌面', e);
            oqEmergencyReset();
            try { oqRenderDeskInner(pager); } catch (e2) { console.error('[desk] 二次渲染仍失败', e2); }
        }
    }

    /* 兜底：任何异常都退回“默认桌面”（资料卡 + 全部图标），绝不再出现只剩底栏的白屏 */
    function oqEmergencyReset() {
        deskFolders = [];
        deskLayout = { pages: [oqEmptyPage()], page: 0 };
        let hero = null;
        deskWidgets.forEach(function (w) { if (w.type === 'hero') hero = hero || w; });
        deskWidgets = hero ? [oqNormWidget(hero)] : [];
        deskWidgets.forEach(function (w) {
            w.page = 0; w.col = 0; w.row = 0;
            const sp = oqWidgetSpan(w.type);
            w.sc = sp.sc; w.sr = sp.sr;
        });
        oqRepackWidgets();
        DESK_APP_IDS.forEach(function (app) { oqPlaceAppAnywhere(app); });
        try { saveDeskState(); } catch (e) { }
    }

    function oqRenderDeskInner(pager) {
        if (!deskLayout) oqInitLayout();
        /* v113：渲染时不清空页，避免刚点“+”新增的空白页被立即回收 */
        let track = pager.querySelector('.oq-track');
        if (!track) {
            Array.prototype.slice.call(pager.querySelectorAll('.apps-page, .oq-page')).forEach(function (n) {
                if (n.parentNode) n.parentNode.removeChild(n);
            });
            track = document.createElement('div');
            track.className = 'oq-track';
            pager.appendChild(track);
        }
        track.innerHTML = '';
        oqSyncRowH(pager);
        deskLayout.pages.forEach(function (cells, pi) {
            const page = document.createElement('div');
            page.className = 'oq-page';
            page.dataset.page = String(pi);
            const grid = document.createElement('div');
            grid.className = 'oq-grid';
            for (let ci = 0; ci < GRID_SLOTS; ci++) {
                const cell = document.createElement('div');
                cell.className = 'oq-cell';
                cell.dataset.cell = String(ci);
                const val = cells[ci];
                if (val) {
                    try {
                        if (typeof val === 'string' && val.indexOf('f:') === 0) cell.appendChild(oqBuildFolderTile(val.slice(2)));
                        else cell.appendChild(oqBuildAppTile(val));
                    } catch (e) { cell.classList.add('is-empty'); }
                } else {
                    cell.classList.add('is-empty');
                }
                grid.appendChild(cell);
            }
            page.appendChild(grid);
            const layer = document.createElement('div');
            layer.className = 'oq-wlayer';
            deskWidgets.forEach(function (w) {
                if (oqWidgetPage(w) !== pi) return;
                const box = oqBuildWidgetBox(w);
                if (box) layer.appendChild(box);
            });
            page.appendChild(layer);
            track.appendChild(page);
        });
        pager.classList.toggle('is-editing', deskEditing);
        applyIconMetrics();
        oqApplyTransform(false);
        oqRenderDots();
        currentAppsPage = deskLayout.page;

        /* 自检：桌面必须至少有图标；万一为空就重建默认布局，绝不再只剩底栏 */
        if (!pager.querySelector('.oq-app') && DESK_APP_IDS.length && !oqSelfHealing) {
            oqSelfHealing = true;
            console.warn('[desk] 桌面为空，自动重建默认布局');
            oqEmergencyReset();
            oqRenderDeskInner(pager);
            oqSelfHealing = false;
        }
        oqStartWidgetTicker();

        /* v103：首次渲染时 pager 可能还没量出高度，等一帧再算一次行高 */
        if (!oqSelfHealing) {
            requestAnimationFrame(function () { oqSyncRowH(pager); });
        }
    }

    let oqSelfHealing = false;
    let oqWidgetTicker = null;

    /* 组件里的活数据（时间/电量）统一用一个 20s 定时器刷新，避免每个组件各起一个 timer */
    function oqStartWidgetTicker() {
        if (oqWidgetTicker) return;
        oqWidgetTicker = setInterval(function () {
            try {
                deskWidgets.forEach(function (w) {
                    if (typeof w.__paint === 'function') {
                        const el = document.querySelector('.oq-widget[data-id="' + w.id + '"]');
                        if (el && el.offsetParent) w.__paint();
                    }
                });
            } catch (e) { }
        }, 20000);
    }

    function applyDeskPositions() {
        oqApplyTransform(false);
    }

    /* ---------- 翻页 ---------- */
    function oqGotoPage(i, animate) {
        if (!deskLayout) return;
        const n = deskLayout.pages.length;
        i = Math.max(0, Math.min(n - 1, i));
        deskLayout.page = i;
        currentAppsPage = i;
        oqApplyTransform(animate !== false);
        const dots = document.querySelectorAll('#apps-dots .apps-dot');
        dots.forEach(function (d, k) { d.classList.toggle('active', k === i); });
        oqSaveLayout();
    }

    window.switchAppsPage = function (pageIndex) { oqGotoPage(pageIndex, true); };

    /* 性能观测用：手动触发一次整页重绘 / 立即落盘，便于量化耗时 */
    window.__oqRenderDesk = function () { renderDesk(); };
    window.__oqSaveNow = function () { saveDeskStateNow(); };
    window.__oqSetEditing = function (on) { oqSetEditing(on); };
    window.__oqGotoPage = function (i) { oqGotoPage(i); };
    window.__oqWidgets = function () { return deskWidgets; };
    window.__oqEditWidget = function (id) {
        const w = deskWidgets.filter(function (x) { return x.id === id; })[0];
        if (w) oqOpenWidgetEditor(w);
    };

    window.addDeskPage = function () {
        if (!deskLayout) oqInitLayout();
        if (deskLayout.pages.length >= 8) {
            try { showNotification('最多 8 页', 'info', 1200); } catch (e) { }
            return;
        }
        deskLayout.pages.push(oqEmptyPage());
        oqGotoPage(deskLayout.pages.length - 1, true);
        renderDesk();
        saveDeskState();
    };

    window.removeDeskPage = function (pageIndex) {
        if (!deskLayout || deskLayout.pages.length <= 1) {
            try { showNotification('至少保留一页桌面', 'info', 1200); } catch (e) { }
            return;
        }
        let idx = (typeof pageIndex === 'number' && pageIndex >= 0 && pageIndex < deskLayout.pages.length)
            ? pageIndex : deskLayout.page;
        if (oqPageHasContent(idx)) {
            if (!confirm('这一页还有图标或组件，删除后会一起移除，确定删除吗？')) return;
        }
        deskLayout.pages.splice(idx, 1);
        deskWidgets = deskWidgets.filter(function (w) { return oqWidgetPage(w) !== idx; });
        deskWidgets.forEach(function (w) { if (oqWidgetPage(w) > idx) w.page -= 1; });
        if (deskLayout.page >= idx && deskLayout.page > 0) deskLayout.page -= 1;
        deskLayout.page = Math.max(0, Math.min(deskLayout.pages.length - 1, deskLayout.page));
        renderDesk();
        saveDeskState();
    };

    /* ---------- 组件增删 ---------- */
    function oqRemoveWidget(id) {
        deskWidgets = deskWidgets.filter(function (w) { return w.id !== id; });
        saveDeskState();
        renderDesk();
        renderDeskWidgetList();
    }

    function oqAddWidget(type) {
        if (!deskLayout) oqInitLayout();
        const sp = oqWidgetSpan(type);
        const rec = {
            id: type + '-' + Date.now().toString(36) + Math.floor(Math.random() * 90),
            type: type,
            page: deskLayout.page,
            col: 0,
            row: 0,
            sc: sp.sc,
            sr: sp.sr
        };
        let pos = oqFindFreeOnPage(deskLayout.page, sp.sc, sp.sr, rec.id);
        if (!pos) {
            deskLayout.pages.push(oqEmptyPage());
            rec.page = deskLayout.pages.length - 1;
            pos = { col: 0, row: 0 };
        }
        rec.col = pos.col;
        rec.row = pos.row;
        deskWidgets.push(rec);
        saveDeskState();
        renderDesk();
        renderDeskWidgetList();
    }

    function renderDeskWidgetList() {
        const host = document.getElementById('home-widget-list');
        if (!host) return;
        host.innerHTML = '';
        DESK_WIDGET_TYPES.forEach(function (def) {
            const count = deskWidgets.filter(function (w) { return w.type === def.id; }).length;
            const row = document.createElement('div');
            row.className = 'widget-row';
            const info = document.createElement('div');
            info.className = 'widget-row-info';
            const name = document.createElement('div');
            name.className = 'widget-row-name';
            name.textContent = def.name;
            const desc = document.createElement('div');
            desc.className = 'widget-row-desc';
            const sp = oqWidgetSpan(def.id);
            const sizeTag = document.createElement('span');
            sizeTag.className = 'widget-row-size';
            sizeTag.textContent = sp.sc + '×' + sp.sr;
            desc.appendChild(sizeTag);
            desc.appendChild(document.createTextNode(def.desc + (count > 1 ? '（' + count + ' 个）' : '')));
            info.appendChild(name);
            info.appendChild(desc);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'widget-row-btn' + (count ? ' is-on' : '');
            btn.textContent = count ? '移除' : '添加';
            btn.onclick = function () {
                if (count) {
                    const lastRec = deskWidgets.filter(function (w) { return w.type === def.id; }).pop();
                    if (lastRec) oqRemoveWidget(lastRec.id);
                } else {
                    oqAddWidget(def.id);
                }
                renderDeskWidgetList();
            };
            row.appendChild(info);
            row.appendChild(btn);
            host.appendChild(row);
        });
    }

    window.toggleHomeWidget = function (type) {
        const list = deskWidgets.filter(function (w) { return w.type === type; });
        if (list.length) oqRemoveWidget(list[list.length - 1].id);
        else oqAddWidget(type);
        renderDeskWidgetList();
    };

    /* ---------- 文件夹 ---------- */
    function oqCreateFolder(page, cell, appA, appB) {
        const id = 'fd-' + Date.now().toString(36);
        deskFolders.push({ id: id, name: '文件夹', apps: [appA, appB] });
        const cells = deskLayout.pages[page];
        for (let i = 0; i < GRID_SLOTS; i++) {
            if (cells[i] === appA || cells[i] === appB) cells[i] = null;
        }
        cells[cell] = 'f:' + id;
        return oqFolderById(id);
    }

    window.openFolderOverlay = function (folderId) {
        const f = oqFolderById(folderId);
        if (!f) return;
        let mask = document.getElementById('folder-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'folder-mask';
            mask.className = 'folder-mask';
            mask.innerHTML = '<div class="folder-card">' +
                '<div class="folder-head">' +
                '<input class="folder-name-input" maxlength="12" placeholder="文件夹名称">' +
                '<button type="button" class="folder-done">完成</button>' +
                '</div><div class="folder-grid"></div>' +
                '<div class="folder-tip">点图标打开应用 · 长按图标把它移出文件夹</div></div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) {
                if (e.target === mask) {
                    mask.classList.remove('show');
                    setTimeout(function () { mask.style.display = 'none'; }, 180);
                }
            });
        }
        const nameInput = mask.querySelector('.folder-name-input');
        const grid = mask.querySelector('.folder-grid');
        const done = mask.querySelector('.folder-done');
        nameInput.value = f.name || '文件夹';
        nameInput.oninput = function () {
            f.name = nameInput.value.trim() || '文件夹';
            saveDeskState();
            oqRepaintFolderName(f.id);
        };
        done.onclick = function () {
            mask.classList.remove('show');
            setTimeout(function () { mask.style.display = 'none'; }, 180);
            renderDesk();
            saveDeskState();
        };
        grid.innerHTML = '';
        f.apps.forEach(function (app) {
            const cellEl = document.createElement('div');
            cellEl.className = 'folder-app';
            const icon = document.createElement('div');
            icon.className = 'folder-app-icon app-icon';
            if (customAppIcons[app]) icon.innerHTML = '<img src="' + customAppIcons[app] + '" alt="">';
            else icon.innerHTML = defaultAppIcons[app] || '';
            const label = document.createElement('div');
            label.className = 'folder-app-name';
            label.textContent = oqAppLabel(app);
            cellEl.appendChild(icon);
            cellEl.appendChild(label);
            let pressTimer = null;
            let moved = false;
            const startPress = function () {
                moved = false;
                pressTimer = setTimeout(function () {
                    if (moved) return;
                    try {
                        /* 找到文件夹当前所在页与格，移出后放到它旁边的空格，绝不丢图标 */
                        let fpage = -1;
                        let fcell = 0;
                        deskLayout.pages.forEach(function (p, pi) {
                            for (let i = 0; i < GRID_SLOTS; i++) {
                                if (p[i] === 'f:' + f.id) { fpage = pi; fcell = i; }
                            }
                        });
                        if (fpage < 0) fpage = deskLayout.page || 0;
                        oqRemoveEverywhere(app);            /* 从文件夹移除；只剩 1 个会自动解散并把剩下的落回桌面 */
                        oqPlaceAppNearCell(fpage, fcell, app);
                        saveDeskState();
                        renderDesk();
                        if (oqFolderById(f.id)) {
                            window.openFolderOverlay(f.id);
                        } else {
                            mask.classList.remove('show');
                            setTimeout(function () { mask.style.display = 'none'; }, 180);
                        }
                        try { showNotification('已移出文件夹', 'info', 1400); } catch (e) { }
                    } catch (err) { console.error('[folder] 移出失败', err); }
                }, 480);
            };
            const cancelPress = function () { moved = true; clearTimeout(pressTimer); };
            cellEl.addEventListener('touchstart', startPress, { passive: true });
            cellEl.addEventListener('touchend', cancelPress);
            cellEl.addEventListener('touchmove', cancelPress);
            cellEl.addEventListener('mousedown', startPress);
            cellEl.addEventListener('mouseup', cancelPress);
            cellEl.addEventListener('mouseleave', cancelPress);
            cellEl.addEventListener('click', function (e) {
                if (moved) return;
                e.stopPropagation();
                mask.classList.remove('show');
                setTimeout(function () { mask.style.display = 'none'; }, 180);
                try { if (typeof openApp === 'function') openApp(app); } catch (err) { }
            });
            grid.appendChild(cellEl);
        });
        mask.style.display = 'flex';
        requestAnimationFrame(function () { mask.classList.add('show'); });
    };

    function oqRepaintFolderName(fid) {
        const f = oqFolderById(fid);
        const el = document.querySelector('.oq-folder[data-folder="' + fid + '"] .oq-folder-name');
        if (el && f) el.textContent = f.name || '文件夹';
    }

    /* ---------- 编辑态 ---------- */
    function oqSetEditing(on) {
        const wasEditing = deskEditing;
        deskEditing = !!on;
        if (wasEditing && !deskEditing && deskLayout) {
            /* v113：退出编辑态时自动回收所有空白页；有内容的页不会被删 */
            oqCleanupPages();
            renderDesk();
            saveDeskState();
        }
        const pager = oqPager();
        if (pager) pager.classList.toggle('is-editing', deskEditing);
        oqRenderDots();
        oqSyncWidgetBadges();
    }

    /* ---------- 组件样式（文字颜色 / 背景 / 恢复默认） ---------- */
    function oqApplyWidgetStyle(w, inner) {
        if (!w || !inner) return;
        const card = inner.querySelector('.home-widget-card') || inner.firstElementChild;
        if (!card) return;
        if (w.textColor) {
            card.style.setProperty('color', w.textColor, 'important');
            Array.prototype.slice.call(card.querySelectorAll('input, textarea')).forEach(function (el) {
                el.style.setProperty('color', w.textColor, 'important');
            });
        }
        if (w.bg) {
            card.style.setProperty('background', w.bg, 'important');
            if (w.bg === 'transparent') card.style.setProperty('box-shadow', 'none', 'important');
        }
    }

    function oqRefreshWidget(w) {
        const box = document.querySelector('.oq-widget[data-id="' + w.id + '"] .oq-widget-inner');
        if (box) oqApplyWidgetStyle(w, box);
        saveDeskState();
    }

    const OQ_W_BGS = [
        { id: '', name: '默认', css: '' },
        { id: 'transparent', name: '透明', css: 'transparent' },
        { id: 'w', name: '白', css: 'rgba(255,255,255,.96)' },
        { id: 'g', name: '浅灰', css: 'rgba(244,244,247,.96)' },
        { id: 'p', name: '淡紫', css: 'rgba(238,234,246,.96)' },
        { id: 'd', name: '深色', css: 'rgba(32,32,38,.92)' }
    ];

    function oqOpenWidgetEditor(w) {
        if (!w) return;
        let mask = document.getElementById('oq-wedit-mask');
        if (!mask) {
            mask = document.createElement('div');
            mask.id = 'oq-wedit-mask';
            mask.className = 'oq-wedit-mask';
            mask.innerHTML =
                '<div class="oq-wedit-card">' +
                '<div class="oq-wedit-head"><span>组件样式</span><button type="button" class="oq-wedit-close">完成</button></div>' +
                '<div class="oq-wedit-label">文字颜色</div>' +
                '<div class="oq-wedit-row"><input type="color" class="oq-wedit-color"><span class="oq-wedit-colorval"></span></div>' +
                '<div class="oq-wedit-label">背景</div>' +
                '<div class="oq-wedit-bgs"></div>' +
                '<div class="oq-wedit-foot"><button type="button" class="oq-wedit-reset">恢复默认</button></div>' +
                '</div>';
            document.body.appendChild(mask);
            mask.addEventListener('click', function (e) { if (e.target === mask) oqCloseWidgetEditor(); });
            mask.querySelector('.oq-wedit-close').addEventListener('click', oqCloseWidgetEditor);
        }
        mask.dataset.widget = w.id;
        const color = mask.querySelector('.oq-wedit-color');
        const colorVal = mask.querySelector('.oq-wedit-colorval');
        color.value = w.textColor || '#333333';
        colorVal.textContent = w.textColor || '默认';
        color.oninput = function () {
            const cur = deskWidgets.filter(function (x) { return x.id === mask.dataset.widget; })[0];
            if (!cur) return;
            cur.textColor = color.value;
            colorVal.textContent = color.value;
            oqRefreshWidget(cur);
        };

        const bgs = mask.querySelector('.oq-wedit-bgs');
        bgs.innerHTML = '';
        OQ_W_BGS.forEach(function (b) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'oq-wedit-bg' + ((w.bg || '') === b.id ? ' is-on' : '');
            btn.textContent = b.name;
            if (b.css) btn.style.background = b.css;
            btn.addEventListener('click', function () {
                const cur = deskWidgets.filter(function (x) { return x.id === mask.dataset.widget; })[0];
                if (!cur) return;
                if (b.id) cur.bg = b.css; else delete cur.bg;
                Array.prototype.slice.call(bgs.querySelectorAll('.oq-wedit-bg')).forEach(function (n) { n.classList.remove('is-on'); });
                btn.classList.add('is-on');
                oqRefreshWidget(cur);
            });
            bgs.appendChild(btn);
        });

        mask.querySelector('.oq-wedit-reset').addEventListener('click', function () {
            const cur = deskWidgets.filter(function (x) { return x.id === mask.dataset.widget; })[0];
            if (!cur) return;
            delete cur.textColor;
            delete cur.bg;
            saveDeskState();
            renderDesk();
            oqOpenWidgetEditor(cur);
        });
        mask.style.display = 'flex';
        requestAnimationFrame(function () { mask.classList.add('show'); });
    }

    function oqCloseWidgetEditor() {
        const mask = document.getElementById('oq-wedit-mask');
        if (!mask) return;
        mask.classList.remove('show');
        setTimeout(function () { mask.style.display = 'none'; }, 180);
    }

    /* 只增删删除角标，不为“进入/退出编辑态”整页重绘（重绘 16 图标 + 组件很贵） */
    function oqSyncWidgetBadges() {
        const pager = oqPager();
        if (!pager) return;
        Array.prototype.slice.call(pager.querySelectorAll('.oq-w-badge, .oq-w-edit')).forEach(function (b) { b.remove(); });
        if (!deskEditing) return;
        Array.prototype.slice.call(pager.querySelectorAll('.oq-widget')).forEach(function (box) {
            const w = deskWidgets.filter(function (x) { return x.id === box.dataset.id; })[0];
            if (!w) return;
            oqAttachWidgetBadges(box, w);
        });
    }

    /* ---------- 命中测试 ---------- */
    function oqHitInfo(target) {
        if (!target || !target.closest) return null;
        const pager = oqPager();
        if (!pager || !pager.contains(target)) return null;
        const widgetEl = target.closest('.oq-widget');
        if (widgetEl) {
            if (target.closest('input,textarea,select,button[data-no-drag],[contenteditable="true"]')) return null;
            return { kind: 'widget', widget: widgetEl.dataset.id };
        }
        const folderEl = target.closest('.oq-folder');
        if (folderEl && folderEl.dataset.folder) return { kind: 'folder', folder: folderEl.dataset.folder };
        const appEl = target.closest('.oq-app');
        if (appEl) return { kind: 'app', app: appEl.dataset.app };
        return null;
    }

    /* ---------- ghost ---------- */
    function oqKillGhost() {
        if (oqGhost && oqGhost.parentNode) oqGhost.parentNode.removeChild(oqGhost);
        oqGhost = null;
    }

    function oqBuildGhost(drag) {
        oqKillGhost();
        const g = document.createElement('div');
        g.className = 'oq-ghost';
        if (drag.kind === 'app') {
            g.classList.add('is-icon');
            const icon = document.createElement('div');
            icon.className = 'app-icon';
            /* 直接克隆桌面上那一格真实的图标节点，保证拖起来就是它本身的样子 */
            const srcTile = document.querySelector('.oq-app[data-app="' + drag.app + '"] .app-icon')
                || (OQ_ICON_TPL[drag.app] ? OQ_ICON_TPL[drag.app].querySelector('.app-icon') : null);
            if (srcTile) {
                icon.innerHTML = srcTile.innerHTML;
                if (srcTile.getAttribute('style')) icon.setAttribute('style', srcTile.getAttribute('style'));
            } else if (customAppIcons[drag.app]) {
                icon.innerHTML = '<img src="' + customAppIcons[drag.app] + '" alt="">';
            } else {
                icon.innerHTML = defaultAppIcons[drag.app] || '';
            }
            g.appendChild(icon);
        } else if (drag.kind === 'folder') {
            g.classList.add('is-icon');
            g.innerHTML = '<div class="oq-ghost-folder"></div>';
        } else {
            const w = deskWidgets.filter(function (x) { return x.id === drag.widget; })[0];
            g.classList.add('is-widget');
            if (w) {
                const pager = oqPager();
                const sp = oqWidgetSpan(w.type);
                const sc = w.sc || sp.sc;
                const sr = w.sr || sp.sr;
                const pw = pager ? pager.clientWidth : 390;
                const ph = pager ? pager.clientHeight : 600;
                g.style.width = (sc / GRID_COLS * pw) + 'px';
                g.style.height = (sr / GRID_ROWS * ph) + 'px';
                const src = document.querySelector('.oq-widget[data-id="' + drag.widget + '"] .oq-widget-inner');
                if (src) g.appendChild(src.cloneNode(true));
            }
        }
        document.body.appendChild(g);
        oqGhost = g;
        oqMoveGhost(drag.x, drag.y);
    }

    function oqMoveGhost(x, y) {
        if (!oqGhost) return;
        const pager = oqPager();
        const rect = pager ? pager.getBoundingClientRect() : { left: 0, top: 0, width: 390, height: 600 };
        const cw = rect.width / GRID_COLS;
        const ch = oqRowH();
        let left;
        let top;
        if (oqGhost.classList.contains('is-widget')) {
            /* 组件幽灵以手指为中心，避免长按后整块「跳一下」再乱飞 */
            left = x - (oqGhost.offsetWidth || cw * 3) / 2;
            top = y - (oqGhost.offsetHeight || ch * 2) / 2;
        } else {
            left = x - (oqGhost.offsetWidth || cw * 0.8) / 2;
            top = y - (oqGhost.offsetHeight || ch * 0.8) / 2;
        }
        oqGhost.style.left = left + 'px';
        oqGhost.style.top = top + 'px';
    }

    /* ---------- 拖拽 ---------- */
    function oqBeginDrag(info, x, y) {
        if (!info || !deskLayout) return;
        const drag = {
            kind: info.kind,
            app: info.app,
            widget: info.widget,
            folder: info.folder,
            page: deskLayout.page,
            x: x,
            y: y,
            edgeAt: 0,
            srcCell: -1,
            hoverApp: null,
            hoverEl: null,
            hoverAt: 0
        };
        if (drag.kind === 'app') {
            const cells = deskLayout.pages[drag.page];
            drag.srcCell = cells.indexOf(drag.app);
        }
        if (drag.kind === 'folder') {
            const cells = deskLayout.pages[drag.page];
            drag.srcCell = cells.indexOf('f:' + drag.folder);
        }
        deskDrag = drag;
        const srcEl = oqFindDragSourceEl(drag);
        if (srcEl) srcEl.classList.add('oq-drag-src');
        oqBuildGhost(drag);
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { } }
    }

    function oqFindDragSourceEl(drag) {
        const pager = oqPager();
        if (!pager) return null;
        if (drag.kind === 'app') return pager.querySelector('.oq-page[data-page="' + drag.page + '"] .oq-app[data-app="' + drag.app + '"]');
        if (drag.kind === 'folder') return pager.querySelector('.oq-page[data-page="' + drag.page + '"] .oq-folder[data-folder="' + drag.folder + '"]');
        if (drag.kind === 'widget') return pager.querySelector('.oq-widget[data-id="' + drag.widget + '"]');
        return null;
    }

    function oqEdgeCheck(x) {
        if (!deskDrag || !deskLayout) return;
        const pager = oqPager();
        if (!pager) return;
        const rect = pager.getBoundingClientRect();
        let dir = 0;
        if (x < rect.left + 18) dir = -1;
        else if (x > rect.right - 18) dir = 1;
        if (!dir) { deskDrag.edgeAt = 0; return; }
        const now = Date.now();
        /* v105：边缘停留 650ms 才翻页，避免「还没定位就被甩到另一页」 */
        if (now - (deskDrag.edgeAt || 0) < 650) return;
        deskDrag.edgeAt = now;
        let target = deskLayout.page + dir;
        if (target < 0) {
            if (deskLayout.pages.length >= 8) return;
            deskLayout.pages.unshift(oqEmptyPage());
            deskWidgets.forEach(function (w) { w.page = oqWidgetPage(w) + 1; });
            target = 0;
        }
        if (target >= deskLayout.pages.length) {
            if (deskLayout.pages.length >= 8) return;
            deskLayout.pages.push(oqEmptyPage());
        }
        oqGotoPage(target, true);
        deskDrag.page = target;
        setTimeout(function () {
            if (!deskDrag) return;
            const el = oqFindDragSourceEl(deskDrag);
            if (el) {
                Array.prototype.slice.call(document.querySelectorAll('.oq-drag-src')).forEach(function (n) { n.classList.remove('oq-drag-src'); });
                el.classList.add('oq-drag-src');
            }
        }, 360);
    }

    function oqFinishDrag(e) {
        const drag = deskDrag;
        const hoverApp = drag ? drag.hoverApp : null;
        const hoverAge = drag ? (Date.now() - (drag.hoverAt || 0)) : 0;
        oqClearHover();
        deskDrag = null;
        oqKillGhost();
        Array.prototype.slice.call(document.querySelectorAll('.oq-drag-src')).forEach(function (n) { n.classList.remove('oq-drag-src'); });
        if (!drag || !deskLayout) return;
        const pager = oqPager();
        const rect = pager ? pager.getBoundingClientRect() : { left: 0, top: 0, width: 390, height: 600 };
        const x = (e && typeof e.clientX === 'number' && e.clientX) ? e.clientX : drag.x;
        const y = (e && typeof e.clientY === 'number' && e.clientY) ? e.clientY : drag.y;
        const cw = rect.width / GRID_COLS;
        const ch = oqRowH();
        let col = Math.floor((x - rect.left) / cw);
        let row = Math.floor((y - rect.top) / ch);
        if (drag.kind === 'widget') {
            const w = deskWidgets.filter(function (x) { return x.id === drag.widget; })[0];
            const sp = w ? oqWidgetSpan(w.type) : { sc: 2, sr: 2 };
            const sc = (w && w.sc) || sp.sc;
            const sr = (w && w.sr) || sp.sr;
            /* 幽灵以手指为中心，落点按「中心 - 半个尺寸」换算，放下去才对得上 */
            col = Math.round((x - rect.left) / cw - sc / 2);
            row = Math.round((y - rect.top) / ch - sr / 2);
            if (x < rect.left) col = 0;
            if (y < rect.top) row = 0;
        }
        col = Math.max(0, Math.min(GRID_COLS - 1, col));
        row = Math.max(0, Math.min(GRID_ROWS - 1, row));
        const page = drag.page;

        if (drag.kind === 'app') {
            /* 只有"停在另一个图标上超过 420ms"才合文件夹；随手拖过去一律算移动/换位 */
            if (hoverApp && hoverAge >= 420) {
                oqCreateFolder(page, row * GRID_COLS + col, hoverApp, drag.app);
                try { showNotification('已创建文件夹', 'info', 1200); } catch (err) { }
            } else if (cellsHaveApp(page, row * GRID_COLS + col, drag.app)) {
                oqSwapApps(drag, page, row * GRID_COLS + col);
            } else {
                oqDropApp(drag, page, row * GRID_COLS + col);
            }
        } else if (drag.kind === 'folder') oqDropFolder(drag, page, row * GRID_COLS + col);
        else oqDropWidget(drag, page, col, row);

        deskSuppressClick = true;
        setTimeout(function () { deskSuppressClick = false; }, 420);
        oqCleanupPages();
        saveDeskState();
        renderDesk();
    }

    /* 悬停记录：只有指针在另一个图标上停留够久（>=420ms）才会合文件夹，否则只算普通移动/换位 */
    function oqTrackHover(x, y) {
        if (!deskDrag || deskDrag.kind !== 'app') return;
        const overEl = oqAppElUnderPoint(x, y, deskDrag.app);
        if (overEl) {
            if (deskDrag.hoverEl !== overEl) {
                if (deskDrag.hoverEl) deskDrag.hoverEl.classList.remove('oq-drop-target');
                deskDrag.hoverEl = overEl;
                deskDrag.hoverApp = overEl.dataset.app;
                deskDrag.hoverAt = Date.now();
                overEl.classList.add('oq-drop-target');
            }
        } else if (deskDrag.hoverEl) {
            deskDrag.hoverEl.classList.remove('oq-drop-target');
            deskDrag.hoverEl = null;
            deskDrag.hoverApp = null;
            deskDrag.hoverAt = 0;
        }
    }

    function oqClearHover() {
        Array.prototype.slice.call(document.querySelectorAll('.oq-drop-target')).forEach(function (n) {
            n.classList.remove('oq-drop-target');
        });
        if (deskDrag) { deskDrag.hoverApp = null; deskDrag.hoverEl = null; deskDrag.hoverAt = 0; }
    }

    function oqAppElUnderPoint(x, y, exclude) {
        if (oqGhost) oqGhost.style.display = 'none';
        let el = null;
        try { el = document.elementFromPoint(x, y); } catch (e) { el = null; }
        if (oqGhost) oqGhost.style.display = '';
        const appEl = (el && el.closest) ? el.closest('.oq-app') : null;
        if (!appEl) return null;
        const app = appEl.dataset.app;
        if (!app || app === exclude) return null;
        const pageEl = appEl.closest('.oq-page');
        if (pageEl && Number(pageEl.dataset.page) !== deskLayout.page) return null;
        return appEl;
    }

    function oqAppUnderPoint(x, y, exclude) {
        const el = oqAppElUnderPoint(x, y, exclude);
        return el ? el.dataset.app : null;
    }

    function cellsHaveApp(page, cell, exclude) {
        const cells = deskLayout.pages[page];
        if (!cells) return false;
        const v = cells[cell];
        return !!v && typeof v === 'string' && v.indexOf('f:') !== 0 && v !== exclude;
    }

    /* 拖到别的图标上但没停留：两个图标交换位置（iOS 行为），不会误建文件夹 */
    function oqSwapApps(drag, page, cell) {
        const cells = deskLayout.pages[page];
        const other = cells[cell];
        const app = drag.app;
        if (!cells || !other || !app) return;
        oqRemoveEverywhere(app);   /* 先把当前图标从任何位置摘掉（会顺带处理它在文件夹里的情况） */
        oqRemoveEverywhere(other);
        cells[cell] = app;
        if (drag.page === page && drag.srcCell >= 0 && drag.srcCell < GRID_SLOTS && !cells[drag.srcCell]) {
            cells[drag.srcCell] = other;
        } else {
            oqPlaceAppNearCell(page, cell, other);
        }
    }

    /* 把一个图标放到某格附近最近的空格（优先同页） */
    function oqPlaceAppNearCell(page, cell, app) {
        if (!deskLayout) return;
        if (!deskLayout.pages[page]) page = deskLayout.page || 0;
        const cells = deskLayout.pages[page];
        let best = -1;
        let bestD = 1e9;
        for (let i = 0; i < GRID_SLOTS; i++) {
            if (cells[i]) continue;
            if (oqWidgetAt(page, i)) continue;
            const d = Math.abs(i - cell);
            if (d < bestD) { bestD = d; best = i; }
        }
        if (best > -1) { cells[best] = app; return; }
        oqPlaceAppAnywhere(app);
    }

    function oqDropApp(drag, page, cell) {
        if (!deskLayout.pages[page]) return;
        const cells = deskLayout.pages[page];
        const target = cells[cell];
        const app = drag.app;
        if (!app) return;
        if (typeof target === 'string' && target.indexOf('f:') === 0) {
            const f = oqFolderById(target.slice(2));
            oqRemoveEverywhere(app);
            if (f && f.apps.indexOf(app) === -1) f.apps.push(app);
            return;
        }
        if (target === app) return;
        if (target === null && oqWidgetAt(page, cell)) {
            // 落在组件上：找最近的空格
            oqRemoveEverywhere(app);
            oqPlaceAppAnywhere(app);
            return;
        }
        oqRemoveEverywhere(app);
        if (!oqInsertApp(page, cell, app)) oqPlaceAppAnywhere(app);
    }

    function oqDropFolder(drag, page, cell) {
        const fid = drag.folder;
        if (!deskLayout.pages[page]) return;
        const cells = deskLayout.pages[page];
        const target = cells[cell];
        const folderVal = 'f:' + fid;
        if (target === folderVal) return;
        // 从所有位置清掉旧格子
        deskLayout.pages.forEach(function (p) {
            for (let i = 0; i < GRID_SLOTS; i++) if (p[i] === folderVal) p[i] = null;
        });
        if (typeof target === 'string' && target.indexOf('f:') === 0) {
            // 合并到目标文件夹
            const f = oqFolderById(target.slice(2));
            const me = oqFolderById(fid);
            if (f && me) {
                me.apps.forEach(function (a) { if (f.apps.indexOf(a) === -1) f.apps.push(a); });
                deskFolders = deskFolders.filter(function (x) { return x.id !== fid; });
            }
            return;
        }
        if (target) {
            const tmp = target;
            cells[cell] = null;
            oqPlaceAppAnywhere(tmp);
        }
        cells[cell] = folderVal;
    }

    function oqDropWidget(drag, page, col, row) {
        const w = deskWidgets.filter(function (x) { return x.id === drag.widget; })[0];
        if (!w) return;
        const sp = oqWidgetSpan(w.type);
        const sc = w.sc || sp.sc;
        const sr = w.sr || sp.sr;
        if (oqRectFree(page, col, row, sc, sr, w.id)) {
            w.page = page; w.col = col; w.row = row;
            return;
        }
        const near = oqFindFreeNear(page, col, row, sc, sr, w.id);
        if (near) {
            w.page = page; w.col = near.col; w.row = near.row;
            return;
        }
        deskLayout.pages.push(oqEmptyPage());
        w.page = deskLayout.pages.length - 1;
        w.col = 0; w.row = 0;
        oqGotoPage(w.page, true);
    }

    /* ---------- 手势 ---------- */
    let oqEmptyTimer = 0;
    let oqEmptyXY = null;

    function oqOnDown(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        /* v113：分页圆点/删除/加页按钮属于桌面外框控件，不能参与空白点击退出编辑态 */
        if (e.target && e.target.closest && e.target.closest('#apps-dots')) return;
        if (!deskLayout) oqInitLayout();
        if (deskDrag) return;
        const pager = oqPager();
        if (!pager) return;
        if (oqPan) oqPan = null;
        const info = oqHitInfo(e.target);
        const x = e.clientX;
        const y = e.clientY;
        if (info) {
            oqPress = { info: info, x: x, y: y };
            clearTimeout(oqPressTimer);
            oqPressTimer = setTimeout(function () {
                if (!oqPress) return;
                const p = oqPress;
                oqPress = null;
                oqPan = null;
                if (!deskEditing) oqSetEditing(true);
                oqBeginDrag(p.info, p.x, p.y);
            }, 420);
            // 从图标/组件上起手也允许横向翻页：先当作潜在 pan，长按成拖拽后自动失效
            oqTapEmpty = false;
            oqPan = { x: x, y: y, dx: 0, page: deskLayout.page, active: false, t0: Date.now() };
        } else {
            if (deskEditing) {
                oqTapEmpty = true;
            } else {
                oqTapEmpty = false;
                /* v112：长按桌面空白，才进入编辑态并露出加页按钮 */
                oqEmptyXY = { x: x, y: y };
                clearTimeout(oqEmptyTimer);
                oqEmptyTimer = setTimeout(function () {
                    const p = oqEmptyXY;
                    oqEmptyXY = null;
                    if (!p || deskEditing) return;
                    if (oqPan && oqPan.active) return;
                    oqSetEditing(true);
                    /* 长按抬手后浏览器仍会派发 click，若不抑制会立刻退出编辑态，加号一闪就没 */
                    deskSuppressClick = true;
                    setTimeout(function () { deskSuppressClick = false; }, 420);
                }, 420);
            }
            oqPan = { x: x, y: y, dx: 0, page: deskLayout.page, active: false, t0: Date.now() };
        }
    }

    let oqTapEmpty = false;

    let oqMoveRAF = 0;
    let oqMoveLast = null;

    function oqOnMove(e) {
        if (!deskLayout) return;
        oqMoveLast = e;
        if (oqMoveRAF) return;                 // 每帧只处理一次 move，避免 120Hz 触控把主线程打满
        oqMoveRAF = requestAnimationFrame(function () {
            oqMoveRAF = 0;
            const ev = oqMoveLast;
            oqMoveLast = null;
            if (ev) { try { oqMoveApply(ev); } catch (err) { } }
        });
    }

    function oqMoveApply(e) {
        const x = e.clientX;
        const y = e.clientY;
        if (oqEmptyXY && (Math.abs(x - oqEmptyXY.x) > 44 || Math.abs(y - oqEmptyXY.y) > 44)) {
            clearTimeout(oqEmptyTimer);
            oqEmptyTimer = 0;
            oqEmptyXY = null;
        }
        /* v105：长按期间轻微抖动不再直接取消（原来 10px 就断，特别难按）；
           只有真的横滑起手（pan 生效）或大距离移动才取消 */
        if (oqPress && (Math.abs(x - oqPress.x) > 44 || Math.abs(y - oqPress.y) > 44)) {
            clearTimeout(oqPressTimer);
            oqPress = null;
        }
        if (deskDrag) {
            deskDrag.x = x;
            deskDrag.y = y;
            oqMoveGhost(x, y);
            oqEdgeCheck(x);
            oqTrackHover(x, y);
            return;
        }
        if (oqPan) {
            const dx = x - oqPan.x;
            if (!oqPan.active && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(y - oqPan.y) * 1.1) {
                oqPan.active = true;
                clearTimeout(oqPressTimer);
                oqPress = null;
                clearTimeout(oqEmptyTimer);
                oqEmptyTimer = 0;
                oqEmptyXY = null;
            }
            if (oqPan.active) {
                let d = dx;
                if ((oqPan.page === 0 && d > 0) || (oqPan.page === deskLayout.pages.length - 1 && d < 0)) d *= 0.32;
                oqPan.dx = d;
                oqApplyTransform(false, d);
            }
        }
    }

    function oqOnUp(e) {
        clearTimeout(oqPressTimer);
        clearTimeout(oqEmptyTimer);
        oqEmptyTimer = 0;
        oqEmptyXY = null;
        oqPress = null;
        if (deskDrag) { oqFinishDrag(e); return; }
        if (oqPan) {
            const pan = oqPan;
            oqPan = null;
            const pager = oqPager();
            const w = pager ? pager.clientWidth : 390;
            const dt = Math.max(1, Date.now() - pan.t0);
            const speed = Math.abs(pan.dx) / dt;
            if (pan.active) {
                let target = pan.page;
                if (Math.abs(pan.dx) > w * 0.22 || speed > 0.55) target = pan.page + (pan.dx < 0 ? 1 : -1);
                oqGotoPage(target, true);
                return;
            }
            if (oqTapEmpty && deskEditing) {
                oqTapEmpty = false;
                oqSetEditing(false);
            }
            return;
        }
        if (oqTapEmpty && deskEditing) {
            oqTapEmpty = false;
            oqSetEditing(false);
        }
    }

    function oqBindEvents() {
        const pager = oqPager();
        if (!pager || pager.dataset.oqBound === '1') return;
        pager.dataset.oqBound = '1';
        /* 长按不要再呼出系统「拷贝」菜单，也不要选中文字；输入框类控件放行，不影响正常编辑 */
        const oqNoNative = function (e) {
            const t = e.target;
            try {
                if (t && t.closest && t.closest('input, textarea, [contenteditable="true"], .sv-card, .red-packet-card')) return;
            } catch (err) { }
            try { e.preventDefault(); } catch (err) { }
        };
        pager.addEventListener('contextmenu', oqNoNative, { passive: false });
        pager.addEventListener('selectstart', oqNoNative, { passive: false });
        try { pager.addEventListener('dragstart', oqNoNative, { passive: false }); } catch (e) { }
        pager.addEventListener('pointerdown', oqOnDown, { passive: true });
        pager.addEventListener('pointermove', function (e) {
            if (deskDrag) { try { e.preventDefault(); } catch (err) { } }
            oqOnMove(e);
        }, { passive: false });
        pager.addEventListener('pointerup', oqOnUp);
        pager.addEventListener('pointercancel', function (e) {
            clearTimeout(oqEmptyTimer);
            oqEmptyTimer = 0;
            oqEmptyXY = null;
            if (deskDrag) oqFinishDrag(e);
            else { oqPan = null; oqPress = null; }
        });
        pager.addEventListener('click', function (e) {
            if (deskSuppressClick) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            /* v113：分页圆点/删除/加页按钮自身负责点击，不能被编辑态捕获层吞掉 */
            if (e.target.closest && e.target.closest('#apps-dots')) return;
            /* 编辑态下点任何地方（包括图标、文件夹）都只退出编辑态，绝不打开应用 */
            if (deskEditing) {
                const onBadge = e.target.closest && e.target.closest('.oq-w-badge, .oq-w-edit');
                if (onBadge) return;
                e.preventDefault();
                e.stopPropagation();
                oqSetEditing(false);
            }
        }, true);
    }

    /* ---------- 初始化 ---------- */
    function initDeskCanvas() {
        const pager = oqPager();
        if (!pager) return;
        if (!oqHeroNode) {
            const hero = document.getElementById('hero-card');
            if (hero) {
                oqHeroNode = hero;
                if (hero.parentNode) hero.parentNode.removeChild(hero);
            }
        }
        if (!oqTimeNode) {
            const t = document.querySelector('.home-container > .standalone-time');
            if (t) {
                oqTimeNode = t;
                if (t.parentNode) t.parentNode.removeChild(t);
            }
        }
        const extras = document.getElementById('home-widget-extras');
        if (extras) extras.remove();
        oqHarvestTemplates();
        oqInitLayout();
        oqBindEvents();
        saveDeskState();
        renderDesk();
        window.addEventListener('resize', function () { oqSyncRowH(pager); oqApplyTransform(false); });
        if (window.ResizeObserver) {
            try { new ResizeObserver(function () { oqSyncRowH(pager); oqApplyTransform(false); }).observe(pager); } catch (e) { }
        }
        if (!window.__oqVisBound) {
            window.__oqVisBound = true;
            document.addEventListener('visibilitychange', function () {
                if (!document.hidden) setTimeout(function () { oqApplyTransform(false); }, 80);
            });
        }
    }
    window.initDeskCanvas = initDeskCanvas;

    /* 桌面组件面板 / 主页刷新统一走网格实现，避免新旧两套状态打架 */
    window.renderHomeWidgets = function () {
        if (oqHeroNode) oqHeroNode.style.display = '';
        if (oqTimeNode) oqTimeNode.style.display = 'block';
        renderDeskWidgetList();
        if (deskLayout) renderDesk();
    };

})();

