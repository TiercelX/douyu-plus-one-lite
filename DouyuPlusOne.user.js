// ==UserScript==
// @name         斗鱼弹幕 +1 轻量版
// @namespace    https://github.com/TiercelX/douyu-plus-one-lite
// @version      1.0.4
// @description  非官方斗鱼网页脚本。弹幕 +1、后台播放、自动最高免费画质，以及右侧弹幕装饰精简。
// @author       TiercelX
// @homepageURL  https://github.com/TiercelX/douyu-plus-one-lite
// @supportURL   https://github.com/TiercelX/douyu-plus-one-lite/issues
// @license      MIT
// @match        https://www.douyu.com/*
// @match        https://douyu.com/*
// @run-at       document-start
// @noframes
// @grant        none
// @sandbox      raw
// ==/UserScript==

(() => {
    'use strict';
    // 保留浏览器的原始状态，用于识别真正的标签页切换。
    const hidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden')?.get;
    const player = '#js-player-video, .layout-Player-video, #js-player, #douyu_room_normal_player';
    let backgroundVideo = null;
    function active(video) {
        return video?.isConnected && !video.paused && !video.ended && !video.error;
    }
    function keepVisible() {
        return hidden?.call(document) && active(backgroundVideo);
    }
    function onVisibility(event) {
        backgroundVideo = null;
        if (!(hidden ? hidden.call(document) : document.hidden)) return;
        for (const video of document.querySelectorAll('video')) {
            if (active(video) && video.closest(player)) {
                backgroundVideo = video;
                event.stopImmediatePropagation();
                break;
            }
        }
    }
    window.addEventListener('visibilitychange', onVisibility, true);
    window.addEventListener('webkitvisibilitychange', onVisibility, true);
    document.addEventListener('playing', event => {
        const video = event.target;
        if (video instanceof HTMLVideoElement && hidden?.call(document) && video.closest(player)) {
            backgroundVideo = video;
        }
    }, true);

    // 有的播放器会延迟读取可见性。暂停、结束或离开直播间后恢复真实状态。
    for (const key of ['hidden', 'visibilityState', 'webkitHidden', 'webkitVisibilityState']) {
        const native = Object.getOwnPropertyDescriptor(Document.prototype, key)?.get;
        if (!native || Object.hasOwn(document, key)) continue;
        const visibleValue = key.toLowerCase().endsWith('hidden') ? false : 'visible';
        Reflect.defineProperty(document, key, {
            configurable: true,
            get() { return keepVisible() ? visibleValue : native.call(document); }
        });
    }

    // 斗鱼按画质从高到低排列。每次进房只选一次，保留后续手动选择。
    function setupQuality() {
        const selector = '#js-player-controlbar :is([class^="rate-"],[class*=" rate-"])';
        let room, timer, attempts, done, running, expected, verifiedAt, openedRate;
        function schedule() {
            if (room === location.pathname) return;
            clearTimeout(timer);
            room = location.pathname;
            attempts = 0;
            done = false;
            running = false;
            expected = null;
            verifiedAt = 0;
            openedRate = null;
            queue(1200);
        }
        function queue(delay) {
            clearTimeout(timer);
            timer = setTimeout(choose, delay);
        }
        async function choose() {
            if (done || running || room !== location.pathname || attempts >= 45) return;
            const rate = document.querySelector(selector);
            const label = rate?.querySelector('[class^="textLabel-"], [class*=" textLabel-"]');
            const current = label?.textContent.trim();
            if (!label?.textContent.trim() || !document.querySelector('#js-player-video video')) {
                attempts++;
                return queue(1500);
            }
            if (expected && current === expected) {
                // 播放器启动时可能重新套用上次画质，留出稳定时间再结束。
                verifiedAt ||= performance.now();
                if (performance.now() - verifiedAt >= 4500) {
                    done = true;
                    return;
                }
                return queue(1500);
            }
            verifiedAt = 0;
            attempts++;
            const trigger = (type, relatedTarget) => label.dispatchEvent(
                new MouseEvent(type, { bubbles: true, view: window, relatedTarget })
            );
            // 避开用户打开的菜单。脚本此前打开的菜单若未自动关闭，先收起再试。
            if (rate.matches(':hover')) return queue(1500);
            if (rate.querySelector('ul li')) {
                if (openedRate === rate) trigger('mouseout', document.body);
                return queue(1500);
            }
            const openedFor = room;
            let clicked = false;
            running = true;
            try {
                openedRate = rate;
                trigger('mouseover', null);
                for (let wait = 0; wait < 6 && !rate.querySelector('ul li'); wait++) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
                if (done || openedFor !== room || !rate.isConnected || rate.matches(':hover')) return;
                const items = [...rate.querySelectorAll('ul li')];
                const restricted = /钻粉|会员|付费|开通|试用|VIP/i;
                const selected = items.find(li => /\bselected-/.test(li.className));
                const best = items.find(li => li.textContent.trim() &&
                    !restricted.test(li.textContent) && !li.textContent.includes('自动') &&
                    !li.matches('[disabled],[aria-disabled="true"],[class*="disabled" i],[class*="isDFans" i]'));
                const active = selected?.textContent.trim() || label.textContent.trim();
                if (restricted.test(active)) {
                    done = true;
                    return;
                }
                if (best) {
                    expected = best.textContent.trim();
                    if (expected !== active) {
                        clicked = true;
                        best.click();
                        // 原生点击负责关闭菜单，避免用 mouseout 打断切档。
                        return;
                    }
                }
            } finally {
                if (!clicked && rate.isConnected && !rate.matches(':hover')) {
                    trigger('mouseout', document.body);
                }
                if (openedFor === room) {
                    running = false;
                    if (!done) queue(1500);
                }
            }
        }
        document.addEventListener('click', event => {
            if (event.isTrusted && event.target.closest?.('ul li')?.closest(selector)) done = true;
        }, true);
        document.addEventListener('playing', event => {
            if (!event.target.closest?.('#js-player-video')) return;
            if (room !== location.pathname) schedule();
            else if (!done && !running && attempts >= 45) {
                attempts = 0;
                queue(500);
            }
        }, true);
        window.addEventListener('popstate', schedule);
        window.navigation?.addEventListener('currententrychange', schedule);
        schedule();
    }
    setupQuality();

    let noticeTimer;
    const rowSelector = '[class^="btnsInner-"],[class*=" btnsInner-"]';
    const labelSelector = '[class^="labelfisrt-"],[class*=" labelfisrt-"]';
    const notice = document.createElement('div');
    notice.setAttribute('role', 'status');
    notice.style.cssText = 'position:fixed;top:15%;left:50%;transform:translateX(-50%);z-index:2147483647;background:#202124ed;color:white;padding:9px 16px;border-radius:8px;font:14px sans-serif;pointer-events:none';
    function warn(reason) {
        showNotice('+1 未发送 · ' + reason);
    }
    function showNotice(message) {
        notice.textContent = message;
        (document.fullscreenElement || document.body).append(notice);
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => notice.remove(), 2200);
    }

    function repeat(event) {
        event.stopPropagation();
        if (!event.isTrusted) return;
        const layer = document.getElementById('comment-higher-container');
        if (!layer || layer.children.length !== 1) return warn('请重新悬停一条弹幕');
        const item = layer.firstElementChild;
        const content = item.querySelector('[class^="text-"],[class*=" text-"]') || item;
        if (content.querySelector('img,video,canvas,svg')) return warn('仅支持文字弹幕');
        const text = content.innerText.trim();
        if (!text || /[\r\n]/.test(text)) return warn('无法识别单条文字');
        const box = document.querySelector('.ChatSend-txt');
        const send = document.querySelector('.ChatSend-button');
        const area = box instanceof HTMLTextAreaElement;
        if (!send || !box || (!area && !box.isContentEditable) ||
            box.disabled || box.readOnly || send.matches(':disabled,[aria-disabled="true"]')) {
            return warn('请检查登录和发言状态');
        }
        if ((area ? box.value : box.textContent) || box.querySelector('img')) {
            return warn('输入框已有草稿');
        }
        if (area && box.maxLength >= 0 && text.length > box.maxLength) {
            return warn('超过输入框字数限制');
        }
        if (area) {
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text);
        } else {
            box.textContent = text;
        }
        box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        if (!box.isConnected || !send.isConnected || (area ? box.value : box.textContent) !== text) {
            return warn('输入框内容变化，请检查');
        }
        send.click();
    }

    function addButton(menu) {
        if (!menu.firstElementChild) return;
        let row = menu.querySelector(rowSelector) || menu.querySelector(labelSelector)?.parentElement;
        if (!row) {
            const actions = /^(举报|加一|回复|收藏|点赞)$/;
            row = [...menu.querySelectorAll('*'), menu].reverse().find(node =>
                [...node.children].filter(el => actions.test(el.textContent.trim())).length >= 2);
        }
        if (!row || row.querySelector('[data-dy-lite-plus]')) return;
        const button = document.createElement('div');
        button.setAttribute('role', 'button');
        button.dataset.dyLitePlus = '1';
        button.style.cssText = 'all:initial;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex:none;cursor:pointer;min-width:64px;min-height:32px;border-radius:10px;background:#ff6100;color:white;font:bold 13px Arial;user-select:none;white-space:nowrap;pointer-events:auto';
        button.textContent = '+1';
        button.title = '发送同一条文字弹幕';
        button.addEventListener('pointerdown', event => event.stopPropagation());
        button.addEventListener('click', repeat);
        const actions = [...row.children];
        const nativePlus = actions.find(el =>
            [...el.classList].some(name => name.startsWith('danmuMenuAddOneButton-')) ||
            /^(加一|[+＋]\s*1)$/.test(el.textContent.trim()));
        const first = actions.find(el => el.matches(labelSelector));
        if (nativePlus) {
            // 保留斗鱼的原节点和事件，将橙色按钮放在原生「加一」的槽位。
            nativePlus.replaceWith(button);
            if (first && first !== nativePlus) first.after(nativePlus);
            else button.after(nativePlus);
        } else if (first) {
            first.after(button);
        } else {
            row.prepend(button);
        }
    }

    // 播放器可能在 document-start 后挂载，也可能在换房时整体替换。
    const watched = new WeakSet();
    function watch(menu) {
        if (watched.has(menu)) return;
        watched.add(menu);
        const observer = new MutationObserver(() => {
            if (menu.firstElementChild) addButton(menu);
        });
        observer.observe(menu, { childList: true, subtree: true });
        if (menu.firstElementChild) addButton(menu);
    }
    function discover() {
        document.querySelectorAll('[id="comment-dzjy-container"]').forEach(watch);
    }
    // 仅在初始化阶段等待播放器，不观察每一条经过的弹幕。
    function setupSideChatDisplay() {
        const storageKey = 'dy-plus-one-lite:trim-side-chat';
        const style = document.createElement('style');
        style.textContent = `
            #js-player-barrage #js-barrage-list > .Barrage-listItem .Baby,
            :root[data-dy-lite-trim-chat] #js-player-barrage #js-barrage-list > .Barrage-listItem
            :is(.UserLevel, .TeamFansWrapper, .FansMedalWrap, img.ChatAchievement-image) {
                display: none !important;
            }
        `;
        document.head.append(style);

        const label = document.createElement('label');
        label.title = '隐藏右侧弹幕中的等级、粉丝牌和成就图标';
        label.style.cssText = 'display:inline-flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer;font-size:12px';
        const toggle = document.createElement('input');
        toggle.type = 'checkbox';
        toggle.style.margin = '0';
        label.append(toggle, '精简右侧弹幕装饰');
        function applyPreference(enabled) {
            toggle.checked = enabled;
            document.documentElement.toggleAttribute('data-dy-lite-trim-chat', enabled);
        }
        try {
            applyPreference(localStorage.getItem(storageKey) === '1');
        } catch {
            applyPreference(false);
        }
        toggle.addEventListener('change', () => {
            applyPreference(toggle.checked);
            try {
                localStorage.setItem(storageKey, toggle.checked ? '1' : '0');
            } catch {
                // 浏览器禁用站点存储时，开关在当前页面仍然有效。
            }
        });
        window.addEventListener('storage', event => {
            if (event.key === storageKey || event.key === null) applyPreference(event.newValue === '1');
        });

        let timer;
        function mount() {
            clearTimeout(timer);
            let attempts = 0;
            function find() {
                const chat = document.getElementById('js-player-barrage');
                const share = document.querySelector('[class^="shareButton__"]');
                const toolbar = chat?.querySelector('.Barrage-toolbar');
                if (chat && share) share.after(label);
                else if (toolbar) toolbar.append(label);
                else if (++attempts < 25) timer = setTimeout(find, 600);
            }
            find();
        }
        window.navigation?.addEventListener('currententrychange', mount);
        window.addEventListener('pageshow', event => { if (event.persisted) mount(); });
        mount();
    }

    function start() {
        setupSideChatDisplay();
        if (document.getElementById('js-player-video') || /^\/\d+/.test(location.pathname)) {
            showNotice('斗鱼 +1 轻量版 v1.0.4 已加载');
        }
        let tries = 0;
        function findPlayer() {
            discover();
            if (!document.getElementById('comment-dzjy-container') && ++tries < 40) {
                setTimeout(findPlayer, 500);
            }
        }
        findPlayer();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
    else start();
    window.addEventListener('pointerover', event => {
        const menu = event.target.closest?.('#comment-dzjy-container');
        if (menu) {
            watch(menu);
            addButton(menu);
        } else if (event.target.closest?.('#comment-higher-container, [class^="danmu-"]')) {
            discover();
        }
    }, true);
})();
