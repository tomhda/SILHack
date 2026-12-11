importScripts('js/settings.js', 'js/update_notice.js', 'js/googlechat_access.js');

const updateNotice = globalThis.SILHackUpdateNotice;
const googleChat = globalThis.SILHackGoogleChat;
const settingsHelper = globalThis.SILHackSettings;

chrome.runtime.onInstalled.addListener((details) => {
  return handleInstalled(details);
});

chrome.runtime.onStartup.addListener(() => {
  return Promise.all([refreshUpdateBadge(), syncGoogleChatScript(), applyToolbarIcon()]);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' && changes[settingsHelper.STORAGE_KEY]) {
    applyToolbarIcon();
  }
});

chrome.permissions.onAdded.addListener((permissions) => {
  if (!googleChat.isGoogleChatChange(permissions)) {
    return undefined;
  }
  return Promise.all([syncGoogleChatScript(), turnOnGoogleChatSetting()]);
});

chrome.permissions.onRemoved.addListener((permissions) => {
  if (!googleChat.isGoogleChatChange(permissions)) {
    return undefined;
  }
  return syncGoogleChatScript();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== updateNotice.MARK_SEEN_MESSAGE) {
    return false;
  }

  handleNoticeSeen(message.version)
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }));
  return true;
});

async function handleInstalled(details) {
  await Promise.all([syncGoogleChatScript(), applyToolbarIcon()]);

  if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
    const version = updateNotice.getCurrentVersion();
    const notice = updateNotice.buildInstallNotice(version);
    if (!notice.notes.length) {
      await clearUpdateBadge();
      return;
    }

    await updateNotice.saveNotice(notice);
    await refreshUpdateBadge();
    return;
  }

  if (details.reason !== chrome.runtime.OnInstalledReason.UPDATE) {
    return;
  }

  await openGoogleChatGuideAfterUpdate(details.previousVersion);

  const version = updateNotice.getCurrentVersion();
  if (!updateNotice.isVersionUpdate(version, details.previousVersion)) {
    return;
  }

  const notice = updateNotice.buildUpdateNotice(version, details.previousVersion);
  if (!notice.notes.length) {
    await updateNotice.markSeen(version);
    await clearUpdateBadge();
    return;
  }

  await updateNotice.saveNotice(notice);
  await refreshUpdateBadge();
}

// People who installed SILHack before Google Chat support get one page that turns it on.
async function openGoogleChatGuideAfterUpdate(previousVersion) {
  if (!googleChat.isUpdateFromBeforeGoogleChat(previousVersion)) {
    return;
  }
  if (await googleChat.hasAccess()) {
    return;
  }
  await chrome.tabs.create({ url: chrome.runtime.getURL(googleChat.GUIDE_PATH) });
}

// Google Chat runs only while its site access is granted, so its content script is
// registered here instead of in the manifest.
async function syncGoogleChatScript() {
  const granted = await googleChat.hasAccess();
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [googleChat.SCRIPT_ID] });

  if (granted && !registered.length) {
    try {
      await chrome.scripting.registerContentScripts([{
        id: googleChat.SCRIPT_ID,
        matches: googleChat.ORIGINS,
        js: ['js/settings.js', 'js/content.js'],
        runAt: 'document_start',
        allFrames: true,
        persistAcrossSessions: true
      }]);
    } catch (error) {
      // Another event registered it first.
      if (!String(error?.message || error).includes('Duplicate script ID')) {
        throw error;
      }
    }
  } else if (!granted && registered.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [googleChat.SCRIPT_ID] });
  }
}

// Granting access means the person wants Google Chat on, even if it was switched off.
async function turnOnGoogleChatSetting() {
  const settings = await settingsHelper.loadSettings();
  if (settings.sites.googlechat !== false) {
    return;
  }
  settings.sites.googlechat = true;
  await settingsHelper.saveSettings(settings);
}

// The manifest icon is the default picture; Chrome keeps a set icon only until it restarts.
async function applyToolbarIcon() {
  const settings = await settingsHelper.loadSettings();
  const art = settingsHelper.ICON_ART[settings.iconStyle] || settingsHelper.ICON_ART.mischief;
  await chrome.action.setIcon({ path: art.toolbar });
}

async function handleNoticeSeen(version) {
  await updateNotice.markSeen(version);
  await clearUpdateBadge();
}

async function refreshUpdateBadge() {
  const notice = await updateNotice.loadPendingNotice();
  if (!notice) {
    await clearUpdateBadge();
    return;
  }

  await chrome.action.setBadgeBackgroundColor({ color: '#31972b' });
  await chrome.action.setBadgeText({ text: 'NEW' });
}

async function clearUpdateBadge() {
  await chrome.action.setBadgeText({ text: '' });
}
