"use strict";

(() => {
    document.addEventListener("DOMContentLoaded", () => {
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
                alert(`${name} failed: ${message}`);
            } finally {
                document.body.classList.remove("loading");
            }
        };

        const getValue = id => (typeof id === "string" ? document.getElementById(id) : id).value;

        const setValue = (id, value) => (typeof id === "string" ? document.getElementById(id) : id).value = value;

        (async () => {
            const Firebase = {
                App: await import("./firebase/firebase-app.js"),
                Auth: await import("./firebase/firebase-auth.js"),
                Database: await import("./firebase/firebase-database.js")
            };

            const project = getValue("project");

            const app = Firebase.App.initializeApp({
                apiKey: getValue("apikey"),
                appId: getValue("appid"),
                authDomain: `${project}.firebaseapp.com`,
                databaseURL: getValue("database"),
                projectId: project

                /* _messagingSenderId: "76324841615" */
                /* _storageBucket: `${project}.firebasestorage.app` */
            });

            const auth = Firebase.Auth.getAuth(app),
                database = Firebase.Database.getDatabase(app);

            let unsubscribe;

            const refreshCurrentUser = () => {
                const user = auth.currentUser;

                if (user) {
                    setValue("current", `${user.email} (${user.uid})`);
                } else {
                    setValue("current", "<No user>");
                }
            };

            Firebase.Auth.onAuthStateChanged(auth, async user => {
                refreshCurrentUser();

                user = user || auth.currentUser;

                if (user) {
                    unsubscribe = Firebase.Database.onValue(Firebase.Database.ref(database, `users/${user.uid}`), snapshot => {
                        console.log(Date.now());
                        console.log(snapshot.val());
                    });

                    await execute(async () => {
                        const userRef = Firebase.Database.ref(database, `users/${auth.currentUser.uid}`);

                        await Firebase.Database.runTransaction(userRef, currentData => {
                            if (currentData === null) {
                                return {
                                    created: Date.now()/*,
                                    settings: {},
                                    data: {}*/
                                };
                            }
                        });
                    }, "Initialization");
                } else if (unsubscribe) {
                    unsubscribe();
                }
            });

            await auth.authStateReady();

            bindButton("signin", async () => await execute(async () => {
                const result = await Firebase.Auth.signInWithEmailAndPassword(auth, getValue("username"), getValue("password"));

                alert(`Login successful: ${result.user.uid}`);
            }, "Login"));

            bindButton("signup", async () => await execute(async () => {
                const result = await Firebase.Auth.createUserWithEmailAndPassword(auth, getValue("username"), getValue("password"));

                alert(`User created: ${result.user.uid} (${result.user.email})`);
            }, "Sign up"));

            bindButton("signout", async () => await execute(async () => {
                const result = await Firebase.Auth.signOut(auth);

                alert("Sign out successful");
            }, "Sign out"));
        })();
    });
})();