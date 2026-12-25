"use strict";

chrome.runtime.onMessage.addListener(async (message, sender) => {
    try {
        let response;

        switch (message.type) {
            case "open":
                await openExtensionPage(message.page, message, message.key);
                break;
            case "fetch":
                response = await testFetch(message);
                break;
        }

        if (response && sender.tab) {
            chrome.tabs.sendMessage(sender.tab.id, {
                ...message,
                ...response
            });
        }
    } catch (e) {
        if (sender.tab) {
            chrome.tabs.sendMessage(sender.tab.id, {
                ...message,
                error: e.message
            });
        }
    }
});

const openExtensionPage = async (page, message, key) => {
    let id;

    if (message && key) {
        id = crypto.randomUUID();

        await chrome.storage.session.set({
            [`${key || ""}-${id}`]: JSON.stringify(message)
        });
    }

    const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true
    });

    if (!tab) tab = sender.tab;

    const newTab = await chrome.tabs.create({
        windowId: tab.windowId,
        url: chrome.runtime.getURL(`${page}.html` + (id ? `?id=${id}` : ""))
    });
};

const testFetch = async message => {
    const response = await fetch(message.href);

    if (response.ok) {
        const text = await response.text();

        return {
            text
        };
    } else {
        throw new Error(`Unable to fetch image: HTTP ${response.status}`);
    }
};
