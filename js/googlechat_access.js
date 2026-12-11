(() => {
  'use strict';

  // Google Chat is an optional site: users turn it on, so adding it never disables
  // SILHack for people who installed an earlier version.
  const ORIGINS = ['https://chat.google.com/*'];
  const SCRIPT_ID = 'silhack-googlechat';
  const GUIDE_PATH = 'guide/googlechat.html';
  // Versions before this one did not support Google Chat.
  const FIRST_VERSION = '0.4.0';

  function hasAccess() {
    if (!globalThis.chrome?.permissions?.contains) {
      return Promise.resolve(false);
    }
    return chrome.permissions.contains({ origins: ORIGINS });
  }

  // Must be called from a click: Chrome shows its own confirmation.
  function requestAccess() {
    return chrome.permissions.request({ origins: ORIGINS });
  }

  function isGoogleChatChange(permissions) {
    return Boolean(permissions?.origins?.some((origin) => ORIGINS.includes(origin)));
  }

  function compareVersions(a, b) {
    const left = String(a || '').split('.').map((part) => Number(part) || 0);
    const right = String(b || '').split('.').map((part) => Number(part) || 0);
    const length = Math.max(left.length, right.length);
    for (let index = 0; index < length; index += 1) {
      const diff = (left[index] || 0) - (right[index] || 0);
      if (diff !== 0) {
        return diff < 0 ? -1 : 1;
      }
    }
    return 0;
  }

  function isUpdateFromBeforeGoogleChat(previousVersion) {
    return Boolean(previousVersion) && compareVersions(previousVersion, FIRST_VERSION) < 0;
  }

  globalThis.SILHackGoogleChat = {
    ORIGINS,
    SCRIPT_ID,
    GUIDE_PATH,
    hasAccess,
    requestAccess,
    isGoogleChatChange,
    isUpdateFromBeforeGoogleChat
  };
})();
