// YT-TV Launcher - Advanced Content Script
(function() {
    const DEBUG = true;
    function log(...args) {
        if (DEBUG) console.log('[YT-TV-Launcher]', ...args);
    }

    let pipWindow = null;
    let originalContainer = null;

    // 1. Inject PWA Manifest
    function injectManifest() {
        if (document.querySelector('link[rel="manifest"]')) return;
        const manifest = document.createElement('link');
        manifest.rel = 'manifest';
        manifest.href = chrome.runtime.getURL('pwa_manifest.json');
        
        // Safety check for head, fallback to documentElement
        const target = document.head || document.documentElement;
        if (target) {
            target.appendChild(manifest);
            log('PWA Manifest injected');
        } else {
            log('Root element not found for manifest injection');
        }
    }

    // 2. Optimized Quality Forcing
    function forceMaxQuality() {
        const player = document.querySelector('#movie_player') || document.querySelector('.html5-video-player');
        if (player && typeof player.getAvailableQualityLevels === 'function') {
            const levels = player.getAvailableQualityLevels();
            if (levels && levels.length > 0) {
                const highest = levels[0];
                if (player.getPlaybackQuality() !== highest) {
                    player.setPlaybackQualityRange(highest, highest);
                    player.setPlaybackQuality(highest);
                    log(`Forcing Quality: ${highest}`);
                }
            }
        }
    }

    // 3. Document Picture-in-Picture (Always on Top)
    async function triggerAlwaysOnTop() {
        if (!window.documentPictureInPicture) {
            alert('Document Picture-in-Picture is not supported in this browser.');
            return;
        }

        if (pipWindow) {
            pipWindow.close();
            return;
        }

        const mainContent = document.querySelector('#app') || document.body;
        originalContainer = mainContent.parentElement;

        try {
            pipWindow = await window.documentPictureInPicture.requestWindow({
                width: 960,
                height: 540
            });

            copyStylesToPip(pipWindow);
            pipWindow.document.body.append(mainContent);

            pipWindow.addEventListener('pagehide', (event) => {
                const content = event.target.querySelector('#app') || event.target.body.firstChild;
                if (content && originalContainer) {
                    originalContainer.append(content);
                }
                pipWindow = null;
            });

            pipWindow.addEventListener('keydown', (e) => {
                const newEvent = new KeyboardEvent('keydown', {
                    key: e.key,
                    code: e.code,
                    keyCode: e.keyCode,
                    bubbles: true
                });
                document.dispatchEvent(newEvent);
            });

        } catch (err) {
            console.error('PiP Error:', err);
        }
    }

    function copyStylesToPip(pip) {
        [...document.styleSheets].forEach((styleSheet) => {
            try {
                const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
                const style = document.createElement('style');
                style.textContent = cssRules;
                pip.document.head.appendChild(style);
            } catch (e) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = styleSheet.href;
                pip.document.head.appendChild(link);
            }
        });
    }

    // 4. Standard Video PiP
    function toggleStandardPip() {
        const video = document.querySelector('video');
        if (!video) return alert('No active video found');

        if (document.pictureInPictureElement) {
            document.exitPictureInPicture();
        } else {
            video.requestPictureInPicture().catch(err => alert('Standard PiP failed.'));
        }
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }

    // 5. Message Handling
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'triggerAlwaysOnTop') triggerAlwaysOnTop();
        else if (request.action === 'toggleFullscreen') toggleFullscreen();
        else if (request.action === 'togglePip') toggleStandardPip();
    });

    // 6. Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
        
        // Safety check for e.key existence
        if (!e.key) return;
        
        const key = e.key.toLowerCase();
        if (key === 'f') toggleFullscreen();
        else if (key === 'p') toggleStandardPip();
        else if (key === 'a') triggerAlwaysOnTop(); 
        else if (key === 's') chrome.runtime.sendMessage({ action: 'openSettings' });
    });

    // Init
    injectManifest();
    
    let qualityInterval = null;
    chrome.storage.local.get(['uiZoom', 'forceQuality'], (data) => {
        if (data.uiZoom) document.documentElement.style.zoom = `${data.uiZoom}%`;
        
        if (data.forceQuality) {
            log('Force Quality Active');
            qualityInterval = setInterval(forceMaxQuality, 5000);
        }
    });
    
    chrome.storage.onChanged.addListener((changes) => {
        if (changes.uiZoom) document.documentElement.style.zoom = `${changes.uiZoom.newValue}%`;
        if (changes.forceQuality) {
            if (changes.forceQuality.newValue) {
                if (!qualityInterval) qualityInterval = setInterval(forceMaxQuality, 5000);
            } else if (qualityInterval) {
                clearInterval(qualityInterval);
                qualityInterval = null;
            }
        }
    });

    log('Pro Content Script Loaded');
})();
