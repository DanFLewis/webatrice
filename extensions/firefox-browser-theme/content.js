'use strict';

(() => {
  const PROTOCOL_VERSION = 1;
  const REQUEST_TYPE = 'webatrice:browser-theme:request';
  const UPDATE_TYPE = 'webatrice:browser-theme:update';
  const READY_TYPE = 'webatrice:browser-theme:ready';

  let subscribed = false;

  function targetOrigin() {
    return window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
  }

  function postUpdate(payload) {
    window.postMessage(
      {
        type: UPDATE_TYPE,
        version: PROTOCOL_VERSION,
        connected: Boolean(payload && payload.connected),
        theme: payload ? payload.theme ?? null : null,
      },
      targetOrigin(),
    );
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || typeof event.data !== 'object') {
      return;
    }
    if (event.data.version !== PROTOCOL_VERSION || event.data.type !== REQUEST_TYPE) {
      return;
    }
    subscribed = true;
    browser.runtime
      .sendMessage({ type: 'webatrice:get-theme' })
      .then((response) => {
        postUpdate(response || { connected: true, theme: null });
      })
      .catch(() => {
        // Extension background temporarily unavailable; next ready/request will resync.
      });
  });

  browser.runtime.onMessage.addListener((message) => {
    if (!subscribed || !message || message.type !== 'webatrice:theme-updated') {
      return;
    }
    postUpdate(message);
  });

  window.postMessage({ type: READY_TYPE, version: PROTOCOL_VERSION }, targetOrigin());
})();
