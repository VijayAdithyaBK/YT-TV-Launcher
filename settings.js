// YT-TV Launcher Dashboard Logic
const DEFAULT_PROFILES = {
    'androidtv_4k': {
        ua: 'Mozilla/5.0 (Linux; Android 7.0; 4K Android TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.116 Safari/537.36',
        name: 'Android TV 4K (Modern)',
        category: 'Smart TVs'
    },
    'ps5': {
        ua: 'Mozilla/5.0 (PlayStation 5; Leanback Shell) Cobalt/24.lts.13.1032728-gold (unlike Gecko) v8/8.8.278.8-jit gles Starboard/14, Sony PS5/',
        name: 'Sony PS5 (Cobalt 4K)',
        category: 'Consoles'
    },
    'sony_bravia': {
        ua: 'Mozilla/5.0 (Linux; Android 10) Cobalt/26.android.1.1036254-gold (unlike Gecko) v8/11.4.183.40-jit gles Starboard/17, Sony_ATV_sdm845_13140765/52.1.C.0.268 (KDDI, SOV38) com.google.android.youtube.tv/6.36.300',
        name: 'Sony Bravia 4K (Cobalt)',
        category: 'Smart TVs'
    }
};

let currentView = 'general';
let editingKey = null;

const state = {
    customProfiles: {},
    deviceProfile: 'androidtv_4k',
    uiZoom: 100
};

// UI Elements
const sidebarItems = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.view');
const profileTableBody = document.getElementById('profileTableBody');
const uiZoom = document.getElementById('uiZoom');
const zoomValue = document.getElementById('zoomValue');
const forceQuality = document.getElementById('forceQuality');
const toast = document.getElementById('toast');

// Modal Elements
const profileModal = document.getElementById('profileModalOverlay');
const profName = document.getElementById('profName');
const profUA = document.getElementById('profUA');
const modalTitle = document.getElementById('modalTitle');

// --- Initialization ---
async function init() {
    const data = await chrome.storage.local.get(['customProfiles', 'deviceProfile', 'uiZoom', 'forceQuality']);
    state.customProfiles = data.customProfiles || {};
    state.deviceProfile = data.deviceProfile || 'androidtv_4k';
    state.uiZoom = data.uiZoom || 100;
    state.forceQuality = data.forceQuality || false;

    uiZoom.value = state.uiZoom;
    zoomValue.textContent = `${state.uiZoom}%`;
    forceQuality.checked = state.forceQuality;
    
    renderProfiles();
    setupEventListeners();
}

// --- Navigation ---
function switchView(viewId) {
    sidebarItems.forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewId);
    });
    views.forEach(view => {
        view.classList.toggle('active', view.id === `view-${viewId}`);
    });
}

// --- Profile Rendering ---
function renderProfiles() {
    profileTableBody.innerHTML = '';
    const allProfiles = { ...DEFAULT_PROFILES, ...state.customProfiles };

    Object.entries(allProfiles).forEach(([key, profile]) => {
        const row = document.createElement('tr');
        const isActive = state.deviceProfile === key;
        row.className = `profile-row ${isActive ? 'active' : ''}`;
        
        row.innerHTML = `
            <td>
                <div style="font-weight: 600;">${profile.name}</div>
                <div style="font-size: 11px; opacity: 0.6;">${profile.category || 'User Profile'}</div>
            </td>
            <td>
                <div style="font-family: monospace; font-size: 11px; color: #aaaaaa; word-break: break-all;">${profile.ua}</div>
            </td>
            <td class="profile-actions">
                <button class="icon-btn ${isActive ? 'active' : ''}" data-action="activate" data-key="${key}" title="Activate Profile">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="${isActive ? '#ff0000' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M5 13l4 4L19 7"/></svg>
                </button>
                ${!DEFAULT_PROFILES[key] ? `
                    <button class="icon-btn" data-action="edit" data-key="${key}" title="Edit Profile">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button class="icon-btn delete" data-action="delete" data-key="${key}" title="Delete Profile">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                    </button>
                ` : ''}
            </td>
        `;
        profileTableBody.appendChild(row);
    });
}

// --- CRUD Actions ---
async function activateProfile(key) {
    state.deviceProfile = key;
    await chrome.storage.local.set({ deviceProfile: key });
    showToast('Profile Activated');
    renderProfiles();
}

async function deleteProfile(key) {
    if (confirm('Are you sure you want to delete this custom profile?')) {
        delete state.customProfiles[key];
        await chrome.storage.local.set({ customProfiles: state.customProfiles });
        showToast('Profile Deleted');
        renderProfiles();
    }
}

function openModal(key = null) {
    editingKey = key;
    if (key) {
        modalTitle.textContent = 'Edit Device Profile';
        const p = state.customProfiles[key];
        profName.value = p.name;
        profUA.value = p.ua;
    } else {
        modalTitle.textContent = 'Add Device Profile';
        profName.value = '';
        profUA.value = '';
    }
    profileModal.classList.add('active');
}

async function saveProfile() {
    const name = profName.value.trim();
    const ua = profUA.value.trim();
    if (!name || !ua) return alert('Name and User-Agent are required');

    const key = editingKey || `custom_${Date.now()}`;
    state.customProfiles[key] = { name, ua, category: 'Custom Profile' };
    
    await chrome.storage.local.set({ customProfiles: state.customProfiles });
    profileModal.classList.remove('active');
    showToast('Profile Saved');
    renderProfiles();
}

// --- Event Listeners ---
function setupEventListeners() {
    sidebarItems.forEach(item => {
        item.onclick = () => switchView(item.dataset.view);
    });

    uiZoom.oninput = (e) => {
        const val = e.target.value;
        zoomValue.textContent = `${val}%`;
        chrome.storage.local.set({ uiZoom: val });
    };

    forceQuality.onchange = (e) => {
        chrome.storage.local.set({ forceQuality: e.target.checked });
        showToast(e.target.checked ? 'Force Quality Enabled' : 'Auto Quality Enabled (4K Ready)');
    };

    document.getElementById('addProfileBtn').onclick = () => openModal();
    document.getElementById('modalCancel').onclick = () => profileModal.classList.remove('active');
    document.getElementById('modalSave').onclick = saveProfile;

    profileTableBody.onclick = (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const action = btn.dataset.action;
        const key = btn.dataset.key;

        if (action === 'activate') activateProfile(key);
        if (action === 'edit') openModal(key);
        if (action === 'delete') deleteProfile(key);
    };

    document.getElementById('triggerPip').onclick = async () => {
        const [tab] = await chrome.tabs.query({ active: true, url: '*://*.youtube.com/tv*' });
        if (tab) {
            chrome.tabs.sendMessage(tab.id, { action: 'triggerAlwaysOnTop' });
            showToast('Starting Labs Mode...');
        } else {
            showToast('YT-TV Launcher tab not found');
        }
    };
}

function showToast(msg) {
    toast.textContent = msg;
    toast.style.opacity = '1';
    setTimeout(() => toast.style.opacity = '0', 3000);
}

init();
