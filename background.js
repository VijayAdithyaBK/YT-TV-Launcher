const DEFAULT_PROFILES = {
    'shield_tv_4k': {
        ua: 'Mozilla/5.0 (Linux; Android 11; SHIELD Android TV Build/RQ1A.210105.003; wv) Cobalt/24.lts.0-gold (unlike Gecko) v8/8.8.278.8-jit gles Starboard/14, NVIDIA_SHIELD_Android_TV_4K/2024',
        name: 'NVIDIA Shield TV 4K (Flagship)',
        category: 'Flagship 4K'
    },
    'ps5': {
        ua: 'Mozilla/5.0 (PlayStation 5; Leanback Shell) Cobalt/24.lts.13.1032728-gold (unlike Gecko) v8/8.8.278.8-jit gles Starboard/14, Sony PS5/',
        name: 'Sony PS5 (Cobalt 4K)',
        category: 'Consoles'
    },
    'sony_bravia': {
        ua: 'Mozilla/5.0 (Linux; Android 11) Cobalt/24.lts.0-gold (unlike Gecko) v8/8.8.278.8-jit gles Starboard/14, Sony_Bravia_4K_2024/6.36.300',
        name: 'Sony Bravia 4K (Modern)',
        category: 'Smart TVs'
    },
    'apple_tv': {
        ua: 'Mozilla/5.0 (Apple TV; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        name: 'Apple TV 4K (Gen 3)',
        category: 'Sticks & Boxes'
    }
};

const RULE_ID = 1;

async function getProfile(profileKey) {
    const data = await chrome.storage.local.get(['customProfiles', 'deviceProfile']);
    const allProfiles = { ...DEFAULT_PROFILES, ...(data.customProfiles || {}) };
    return allProfiles[profileKey] || allProfiles['shield_tv_4k'];
}

async function updateRules(profileKey) {
    const profile = await getProfile(profileKey);
    
    const rule = {
        id: RULE_ID,
        priority: 1,
        action: {
            type: 'modifyHeaders',
            requestHeaders: [
                { header: 'User-Agent', operation: 'set', value: profile.ua },
                { header: 'Sec-CH-UA', operation: 'remove' },
                { header: 'Sec-CH-UA-Mobile', operation: 'remove' },
                { header: 'Sec-CH-UA-Platform', operation: 'remove' },
                { header: 'Sec-CH-UA-Platform-Version', operation: 'remove' },
                { header: 'Sec-CH-UA-Full-Version', operation: 'remove' },
                { header: 'Sec-Fetch-User', operation: 'remove' },
                { header: 'X-YouTube-Client-Name', operation: 'set', value: '16' }, // 16 = TVHTML5
                { header: 'X-YouTube-Client-Version', operation: 'set', value: '7.20240101' }
            ]
        },
        condition: {
            urlFilter: '*://*.youtube.com/tv*',
            resourceTypes: ['main_frame', 'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object', 'xmlhttprequest', 'ping', 'csp_report', 'media', 'websocket', 'other']
        }
    };

    await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [RULE_ID],
        addRules: [rule]
    });
    console.log(`[YT-TV Launcher] Profile Applied: ${profile.name}`);
}

// Global Message Handling
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateProfile') {
        updateRules(request.profile);
        sendResponse({ status: 'success' });
    } else if (request.action === 'openSettings') {
        chrome.runtime.openOptionsPage();
    }
    return true;
});

// Sync on storage change
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.deviceProfile || changes.customProfiles)) {
        chrome.storage.local.get(['deviceProfile'], (data) => {
            updateRules(data.deviceProfile || 'shield_tv_4k');
        });
    }
});

// Initialize
const init = async () => {
    const data = await chrome.storage.local.get(['deviceProfile']);
    if (!data.deviceProfile) {
        await chrome.storage.local.set({ deviceProfile: 'shield_tv_4k' });
    }
    updateRules(data.deviceProfile || 'shield_tv_4k');
};

chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(init);
