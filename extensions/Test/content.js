"use strict";

if (!globalThis.__TEST_EXTENSION_PAGE_LOADED__) {
    globalThis.__TEST_EXTENSION_PAGE_LOADED__ = true;

    chrome.runtime.onMessage.addListener(message => window.postMessage({source: "__TEST_EXTENSION_SERVICE__", message}));

    window.addEventListener("message", e => {
        if (e.source !== window) return;
        if (e.data?.source !== "__TEST_EXTENSION_PAGE__") return;

        chrome.runtime.sendMessage(e.data);
    });
}
