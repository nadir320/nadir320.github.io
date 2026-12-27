"use strict";

import { CharacterCardPNG } from "./character-card-png.js";
import { OffscreenWorkerClient } from "./offscreen-worker-client.js";
import * as defaults from "./defaults.js";
import "./shared.js";

const _offscreenWorkerClient = new OffscreenWorkerClient("offscreen.html");

chrome.runtime.onInstalled.addListener(async details => {
    const options = await chrome.storage.local.get(),
        values = {
            avatarBaseUrl: defaults.AVATAR_BASE_URL
        };

    if (options.applyFilter === undefined) {
        values.applyFilter = defaults.APPLY_FILTER;
    }
    if (options.banners === undefined) {
        values.banners = defaults.BANNERS;
    }
    if (options.backgroundAvatar === undefined) {
        values.backgroundAvatar = defaults.BACKGROUND_AVATAR;
    }
    if (options.backgroundAvatarStatic === undefined) {
        values.backgroundAvatar = defaults.BACKGROUND_AVATAR_STATIC;
    }
    if (options.showMoreOptions === undefined) {
        values.showMoreOptions = defaults.SHOW_MORE_OPTIONS;
    }
    if (options.filter === undefined) {
        values.filter = defaults.FILTER;
    }
    if (options.hideBanners === undefined) {
        values.hideBanners = defaults.HIDE_BANNERS;
    }
    if (options.newTabButtons === undefined) {
        values.newTabButtons = defaults.NEW_TAB_BUTTONS;
    }
    if (options.chatLinksToChatbots === undefined) {
        values.chatLinksToChatbots = defaults.CHAT_LINKS_TO_CHATBOTS;
    }
    if (options.swipeRight === undefined) {
        values.swipeRight = defaults.SWIPE_RIGHT;
    }
    if (options.enableMemories === undefined) {
        values.enableMemories = defaults.ENABLE_MEMORIES;
    }
    if (options.memories === undefined) {
        values.memories = defaults.MEMORIES;
    }
    if (options.memoriesInterval === undefined) {
        values.memoriesInterval = defaults.MEMORIES_INTERVAL;
    }
    if (options.memoriesMinScore === undefined) {
        values.memoriesMinScore = defaults.MEMORIES_MIN_SCORE;
    }
    await chrome.storage.local.set(values);
});

chrome.runtime.onMessage.addListener(async (message, sender) => {
    const openExtensionPage = async (key, page) => {
        const id = crypto.randomUUID();

        await chrome.storage.session.set({
            [`${key}-${id}`]: JSON.stringify(message)
        });

        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        if (!tab) tab = sender.tab;

        const newTab = await chrome.tabs.create({
            windowId: tab.windowId,
            url: chrome.runtime.getURL(`${page}.html?id=${id}`)
        });
    };

    switch (message.category) {
        case "CLOUD":
            await _offscreenWorkerClient.send(message);
            break;
        default:
            switch (message.type) {
                case "CHAT_DETAILS":
                    await openExtensionPage("chat-details", "summary");
                    break;
                case "CREATE_PNG":
                    await createCharacterPNG(sender, message);
                    break;
                case "MAKE_STATIC":
                    await makeStaticPNG(sender, message);
                    break;
                case "EXPORT_CHAT":
                    await openExtensionPage("chat", "chat");
                    break;
                case "GET_OPTIONS":
                    await sendOptionsChanged(sender.tab.id);
                    break;
                case "READ_LATER_CHANGED":
                    await broadcast(message);
                    break;
                case "SAVE":
                    await chrome.storage.local.set(message.values);
                    break;
                case "SHOW_OPTIONS":
                    await chrome.runtime.openOptionsPage();
                    break;
            }
    }
});

chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area === "local") {
        await broadcast(sendOptionsChanged);
    }
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
    const tab = await chrome.tabs.get(tabId);

    await updateAction(tabId, tab.url);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.url) {
        updateAction(tabId, changeInfo.url);
    }
});

chrome.webNavigation.onHistoryStateUpdated.addListener(async ({ tabId, frameId, url }) => {
    if (frameId !== 0)
        return;

    await updateAction(tabId, url);

    if (!isSupportedUrl(url))
        return;

    const scripts = chrome.runtime.getManifest().content_scripts;

    await chrome.scripting.executeScript({
        target: { tabId },
        files: scripts.filter(s => s.world !== "MAIN").map(s => s.js).flat()
    });

    await chrome.scripting.executeScript({
        target: { tabId },
        files: scripts.filter(s => s.world === "MAIN").map(s => s.js).flat(),
        world: "MAIN"
    });
});

const broadcast = async message => {
    const tabs = await chrome.tabs.query({});

    for (const tab of tabs) {
        if (typeof message === "function") {
            await message(tab.id);
        } else {
            await chrome.tabs.sendMessage(tab.id, {
                source: "__S-S",
                ...message
            }).catch(() => {});
        }
    }
};

const createCharacterPNG = async (sender, message) => {
    try {
        const blob = await CharacterCardPNG.create(message.avatarURL, message.character);

        const bytes = await blob.arrayBuffer();

        const binString = Array.from(new Uint8Array(bytes), b => String.fromCodePoint(b)).join("");

        chrome.tabs.sendMessage(sender.tab.id, {
            ...message,
            mimeType: blob.type,
            blob: btoa(binString)
        });
    } catch (e) {
        chrome.tabs.sendMessage(sender.tab.id, {
            ...message,
            error: e.message
        });
    }
};

const isSupportedUrl = url => {
	if (!url) {
		return false;
	}

    const current = new URL(url.toLowerCase()),
        permissions = chrome.runtime.getManifest().host_permissions || [];

    return permissions.some(pattern => {
        if (pattern === "<all_urls>")
            return true;

        const [scheme, host] = pattern.toLowerCase().split("://"),
            hostName = host.split("/")[0];

        if (scheme !== "*" && scheme + ":" !== current.protocol) {
            return false;
        }

        if (hostName === "*") {
            return true;
        }

        if (hostName.startsWith("*.")) {
            return current.hostname === hostName.slice(2) ||
                current.hostname.endsWith("." + hostName.slice(2));
        }

        return current.hostname === hostName;
    });
};

const makeStaticPNG = async (sender, message) => {
    const error = e => chrome.tabs.sendMessage(sender.tab.id, {
        ...message,
        error: e.message
    });

    try {
        let isAnimated,
            response;

        if (message.options && message.options.useOffscreenImageDecoder) {
            isAnimated = async blob => {
                try {
                    const tracks = await _offscreenWorkerClient.send({
                        category: "WORKER",
                        type: "TRACKS",
                        blob
                    });

                    const track = tracks.selectedTrack;

                    return track && track.animated && track.frameCount > 1;
                } catch (e) {
                    error(e);
                    throw e;
                }
            };
        }
        const blob = await CharacterCardPNG.makeStatic(message.url, isAnimated);

        if (blob instanceof Blob) {
            const bytes = await blob.arrayBuffer();

            const binString = Array.from(new Uint8Array(bytes), b => String.fromCodePoint(b)).join("");

            response = {
                mimeType: blob.type,
                blob: btoa(binString)
            };
        }

        chrome.tabs.sendMessage(sender.tab.id, {
            ...message,
            ...response
        });
    } catch (e) {
        error(e);
    }
};

const sendOptionsChanged = async (tabId) => {
    await chrome.tabs.sendMessage(tabId, {
        source: "__S-S",
        type: "OPTIONS_CHANGED",
        options: await chrome.storage.local.get()
    }).catch(() => {});
};

const updateAction = async (tabId, url) =>
    await chrome.action[(isSupportedUrl(url) || true) ? "enable" : "disable"](tabId);

_offscreenWorkerClient.onMessage = broadcast;
_offscreenWorkerClient.send({
    category: "CLOUD",
    type: "INIT"
});
