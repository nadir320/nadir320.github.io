"use strict";

(() => {
    const worker = new Worker("dedicated-worker.js");

    let currentData,
        currentUser,
        firebase;

    chrome.runtime.onConnect.addListener(port => {
        if (port.name !== "__S_OFFSCREEN") return;

        const onCloudDataChanged = data => {
            if (data) {
                currentData = data;
            }
            port.postMessage({
                category: "CLOUD",
                type: "DATA",
                data: currentData
            });
        };

        const onCloudUserChanged = user => {
            currentUser = user;
            port.postMessage({
                category: "CLOUD",
                type: "USER_CHANGED",
                user
            });
        };

        port.onMessage.addListener(async message => {
            switch (message.category) {
                case "CLOUD":
                    try {
                        switch (message.type) {
                            case "INIT":
                                if (!firebase) {
                                    firebase = await __S_FIREBASE.create();

                                    firebase.currentUserChanged = onCloudUserChanged;
                                    firebase.dataChanged = onCloudDataChanged;
                                    await firebase.connect();
                                }
                                break;
                            case "READ":
                                onCloudDataChanged();
                                break;
                            case "READ_STATUS":
                                onCloudUserChanged(currentUser);
                                onCloudDataChanged();
                                break;
                            case "WRITE":
                                await firebase.runTransaction(`users/${firebase.currentUser.uid}`, currentData => {
                                    let parent = currentData[message.data.key];

                                    if (message.data.value) {
                                        if (!parent) {
                                            currentData[message.data.key] = parent = {};
                                        }
                                        parent[message.data.id] = message.data.value;
                                    } else if (parent) {
                                        delete parent[message.data.id];
                                    }
                                    return currentData;
                                });
                                break;
                        }
                    } catch (e) {
                        port.postMessage({
                            id: message.id,
                            error: e.message
                        });
                    }
                    break;
                case "WORKER":
                    worker.postMessage(message);
                    break;
            }
        });

        worker.addEventListener("message", event => {
            port.postMessage(event.data);
        });

        port.postMessage({ type: "READY" });
    });
})();
