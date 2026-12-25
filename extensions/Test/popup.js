"use strict";

(() => {
    const buttonToAction = async (id, action) => {
        const button = document.getElementById(id);

        button.addEventListener("click", async () => {
            try {
                await action();
            } catch (e) {
                alert(e.message);
            } finally {
                window.close();
            }
        });
    };

    const sendMessage = async message => {
        await chrome.runtime.sendMessage(message);
    };

    const sendMessageToPage = async message => {
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });

        await chrome.tabs.sendMessage(tab.id, message);
    };

    document.addEventListener("DOMContentLoaded", () => {
        buttonToAction("injectCSS", async () => await sendMessageToPage({
            type: "injectCSS"
        }));
        buttonToAction("injectScript", async () => await sendMessageToPage({
            type: "injectScript"
        }));
        buttonToAction("cloudSync", async () => await sendMessage({
            page: "cloud-sync",
            type: "open"
        }));
    });
})();
