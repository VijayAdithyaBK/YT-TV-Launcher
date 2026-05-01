// Launcher Logic
document.getElementById('launch').addEventListener('click', () => {
    chrome.windows.create({
        url: 'https://www.youtube.com/tv',
        type: 'popup',
        focused: true,
        state: 'maximized'
    });
});

document.getElementById('openSettings').addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
    } else {
        window.open(chrome.runtime.getURL('settings.html'));
    }
});
