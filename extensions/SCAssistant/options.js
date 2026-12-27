"use strict";

(async () => {
    const options = await chrome.storage.local.get();

    const newTabButtons = document.getElementById("newTabButtons"),
        chatLinksToChatbots = document.getElementById("chatLinksToChatbots"),
        swipeRight = document.getElementById("swipeRight"),
        backgroundAvatar = document.getElementById("backgroundAvatar"),
        backgroundAvatarStatic = document.getElementById("backgroundAvatarStatic"),
        showMoreOptions = document.getElementById("showMoreOptions"),
        applyFilter = document.getElementById("applyFilter"),
        filter = document.getElementById("filter"),
        hideBanners = document.getElementById("hideBanners"),
        banners = document.getElementById("banners"),
        enableMemories = document.getElementById("enableMemories"),
        memoriesInterval = document.getElementById("memoriesInterval"),
        memories = document.getElementById("memories"),
        memoriesMinScore = document.getElementById("memoriesMinScore"),
        currentCloudSyncUsername = document.getElementById("currentCloudSyncUsername"),
        cloudSyncUsername = document.getElementById("cloudSyncUsername"),
        cloudSyncPassword = document.getElementById("cloudSyncPassword"),
        showSentCommands = document.getElementById("showSentCommands"),
        useOffscreenImageDecoder = document.getElementById("useOffscreenImageDecoder");

    newTabButtons.checked = options.newTabButtons;
    chatLinksToChatbots.checked = options.chatLinksToChatbots;
    swipeRight.checked = options.swipeRight;
    backgroundAvatar.checked = options.backgroundAvatar;
    backgroundAvatarStatic.checked = options.backgroundAvatarStatic;
    showMoreOptions.checked = options.showMoreOptions;
    applyFilter.checked = options.applyFilter;
    filter.value = options.filter.join("\n");
    hideBanners.checked = options.hideBanners;
    banners.value = options.banners.join("\n");
    enableMemories.checked = options.enableMemories;
    memoriesInterval.value = options.memoriesInterval;
    memoriesMinScore.value = options.memoriesMinScore;
    memories.value = options.memories.join("\n");
    cloudSyncUsername.value = options.cloudSyncUsername || options.email || "";
    showSentCommands.checked = options.showSentCommands;
    useOffscreenImageDecoder.checked = options.useOffscreenImageDecoder;

    let cloudUser;

    (async () => {
        const bindButton = (id, handler) => {
            const button = typeof id === "string" ? document.getElementById(id) : id;

            button.addEventListener("click", handler.bind(button));
        };

        const execute = async (action, name) => {
            document.body.classList.add("loading");
            try {
                await action();
            } catch (error) {
                let message = error.message;

                if (error.code) {
                    message += ` (${error.code})`;
                }
                __S_SHARED.showToast(`${name} failed: ${message}`);
            } finally {
                document.body.classList.remove("loading");
            }
        };

        const firebase = await __S_FIREBASE.create();

        firebase.connected = async () => await execute(async () => {
            await firebase.runTransaction(`users/${firebase.currentUser.uid}`, currentData => {
                if (currentData === null) {
                    return {
                        created: Date.now()
                    };
                }
            });
        }, "Initialization");
        firebase.currentUserChanged = user => {
            cloudUser = user;
            currentCloudSyncUsername.value = user ?
                user.email : "<No user>";
        };

        await firebase.connect();

        bindButton("cloudSyncSignIn", async () => await execute(async () => {
            const result = await firebase.signIn(cloudSyncUsername.value, cloudSyncPassword.value);

            __S_SHARED.showToast(`Login successful: ${result.user.uid}`);
        }, "Login"));

        bindButton("cloudSyncSignUp", async () => await execute(async () => {
            const result = await firebase.signUp(cloudSyncUsername.value, cloudSyncPassword.value);

            __S_SHARED.showToast(`User created: ${result.user.uid} (${result.user.email})`);
        }, "Sign up"));

        bindButton("cloudSyncSignOut", async () => await execute(async () => {
            const result = firebase.signOut();

            __S_SHARED.showToast("Sign out successful");
        }, "Sign out"));
    })();

    const save = async () => {
        const filterValues = [...new Set(filter.value.split(/\r?\n/)
            .map(line => line.trim().toLowerCase()))]
            .sort();

        filter.value = filterValues.join("\n");

        const bannerValues = [...new Set(banners.value.split(/\r?\n/)
            .map(line => line.trim()))]
            .sort();

        banners.value = bannerValues.join("\n");

        const memoriesValues = memories.value.split(/\r?\n/);

        await chrome.storage.local.set({
            newTabButtons: newTabButtons.checked,
            chatLinksToChatbots: chatLinksToChatbots.checked,
            swipeRight: swipeRight.checked,
            backgroundAvatar: backgroundAvatar.checked,
            backgroundAvatarStatic: backgroundAvatarStatic.checked,
            showMoreOptions: showMoreOptions.checked,
            applyFilter: applyFilter.checked,
            filter: filterValues,
            hideBanners: hideBanners.checked,
            banners: bannerValues,
            enableMemories: enableMemories.checked,
            memoriesInterval: parseInt(memoriesInterval.value),
            memoriesMinScore: parseInt(memoriesMinScore.value),
            memories: memoriesValues,
            cloudSyncUsername: cloudUser ? cloudUser.email : undefined,
            showSentCommands: showSentCommands.checked,
            useOffscreenImageDecoder: useOffscreenImageDecoder.checked
        });
    };

    const manifest = chrome.runtime.getManifest();

    document.getElementById("version").innerText = `Version: ${manifest.version}`;

    document.getElementById("save").addEventListener("click", async () => await save());

    document.getElementById("saveAndClose").addEventListener("click", async () => {
        await save();
        window.close();
    });
})();
