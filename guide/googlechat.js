(() => {
  'use strict';

  const googleChat = globalThis.SILHackGoogleChat;
  const settingsHelper = globalThis.SILHackSettings;
  const askView = document.getElementById('askView');
  const doneView = document.getElementById('doneView');
  const turnOnButton = document.getElementById('turnOn');
  const denied = document.getElementById('denied');

  const IS_MAC = /mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  if (IS_MAC) {
    for (const key of document.querySelectorAll('.send-key')) {
      key.textContent = '⌘+Enter';
    }
  }

  turnOnButton.addEventListener('click', async () => {
    denied.hidden = true;
    let granted = false;
    try {
      granted = await googleChat.requestAccess();
    } catch (error) {
      granted = false;
    }
    if (granted) {
      showDone();
    } else {
      denied.hidden = false;
    }
  });

  document.getElementById('later').addEventListener('click', closeTab);
  document.getElementById('close').addEventListener('click', closeTab);

  settingsHelper.loadSettings().then((settings) => {
    const art = settingsHelper.ICON_ART[settings.iconStyle] || settingsHelper.ICON_ART.mischief;
    document.querySelector('.guide-art').src = `../${art.art}`;
  });

  // Access may already be on, for example after turning it on from the settings.
  googleChat.hasAccess().then((granted) => {
    if (granted) {
      showDone();
    }
  });

  function showDone() {
    askView.hidden = true;
    doneView.hidden = false;
  }

  function closeTab() {
    if (globalThis.chrome?.tabs?.getCurrent) {
      chrome.tabs.getCurrent((tab) => {
        if (tab?.id !== undefined) {
          chrome.tabs.remove(tab.id);
        } else {
          window.close();
        }
      });
      return;
    }
    window.close();
  }
})();
