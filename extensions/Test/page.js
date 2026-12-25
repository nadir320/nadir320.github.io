"use strict";

(() => {
    if (globalThis.__TEST_EXTENSION_PAGE_LOADED__) return;

    globalThis.__TEST_EXTENSION_PAGE_LOADED__ = true;

    const _taskRunner = (() => {
        const _map = new Map();

        let nextId = 0;

        return {
            isTask: message => {
                const task = _map.get(message.taskId);

                if (task) {
                    _map.delete(message.taskId);

                    if (message.error) {
                        task.reject(new Error(message.error));
                    } else {
                        delete message.taskId;
                        task.resolve(message);
                    }
                    return true;
                }
            },
            run: (type, data) => {
                const taskId = ++nextId;

                return new Promise((resolve, reject) => {
                    _map.set(taskId, { resolve, reject });

                    sendMessage(type, {
                        ...data,
                        taskId
                    });
                });
            }
        };
    })();

    const createScript = script => {
        if (document.head) {
            try {
                const e = document.createElement("script");

                e.textContent = script;
                document.head.appendChild(e);
            } catch (e) {
                console.err(e.message);
            }
        }
    };

    const createStyle = style => {
        if (document.head) {
            const e = document.createElement("style");

            e.textContent = style;
            document.head.appendChild(e);
        }
    };

    const sendMessage = (type, data) =>
        window.postMessage({
            ...data,
            source: "__TEST_EXTENSION_PAGE__",
            type: type,
        });

    window.addEventListener("message", async e => {
        if (e.data?.source !== "__TEST_EXTENSION_SERVICE__") return;

        const message = e.data?.message;

        try {
            if (!_taskRunner.isTask(message)) {
                switch (message.type) {
                    case "injectCSS":
                        const result1 = await _taskRunner.run("fetch", {
                            href: "https://localhost/home/test/test.css"
                        });

                        createStyle(result1.text);
                        break;
                    case "injectScript":
                        const result2 = await _taskRunner.run("fetch", {
                            href: "https://localhost/home/test/test.js"
                        });

                        createScript(result2.text);
                        break;
                }
            }
        } catch (e) {
            alert(e.message);
        }
    });

    window.addEventListener("DOMContentLoaded", async () => {
        await (async () => { /**/ })();
    });
})();