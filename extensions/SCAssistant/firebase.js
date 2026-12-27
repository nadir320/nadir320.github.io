"use strict";

globalThis.__S_FIREBASE = globalThis.__S_FIREBASE || {
    create: async () => {
        //const Defaults = await import ("./defaults.js");
        const Defaults = await import (chrome.runtime.getURL("defaults.js"));

        const Firebase = {
            App: await import(chrome.runtime.getURL("firebase/firebase-app.js")),
            Auth: await import(chrome.runtime.getURL("firebase/firebase-auth.js")),
            Database: await import(chrome.runtime.getURL("firebase/firebase-database.js"))
        };

        const app = Firebase.App.initializeApp({
            apiKey: Defaults.CLOUD_SYNC.API_KEY,
            appId: Defaults.CLOUD_SYNC.APP_ID,
            authDomain: `${Defaults.CLOUD_SYNC.PROJECT_ID}.firebaseapp.com`,
            databaseURL: Defaults.CLOUD_SYNC.DATABASE,
            projectId: Defaults.CLOUD_SYNC.PROJECT_ID

            /* _messagingSenderId: Defaults.CLOUD_SYNC.MESSAGING_SENDER_ID */
            /* _storageBucket: `${Defaults.CLOUD_SYNC.PROJECT_ID}.firebasestorage.app` */
        });

        const auth = Firebase.Auth.getAuth(app);

        Firebase.Database.forceWebSockets();

        const database = Firebase.Database.getDatabase(app);

        let unsubscribe;

        return {
            connect: async function() {
                const $this = this;

                Firebase.Auth.onAuthStateChanged(auth, async user => {
                    user = user || auth.currentUser;

                    if (typeof $this.currentUserChanged === "function") {
                        await $this.currentUserChanged(user);
                    }
                    if (user) {
                        unsubscribe = Firebase.Database.onValue(Firebase.Database.ref(database, `users/${user.uid}`), async snapshot => {
                            console.log(Date.now());
                            console.log(snapshot.val());
                            if (typeof $this.dataChanged === "function") {
                                await $this.dataChanged(snapshot.val());
                            }
                        });

                        if (typeof $this.connected === "function") {
                            await $this.connected(user);
                        }
                    } else if (unsubscribe) {
                        unsubscribe();
                    }
                });

                await auth.authStateReady();
            },
            connected: undefined,
            get currentUser() { return auth.currentUser; },
            currentUserChanged: undefined,
            dataChanged: undefined,
            runTransaction: async (ref, callback) => {
                if (typeof ref === "string") {
                    ref = Firebase.Database.ref(database, ref);
                }
                await Firebase.Database.runTransaction(ref, callback);
            },
            signIn: async (username, password) => await Firebase.Auth.signInWithEmailAndPassword(auth,
                username, password),
            signOut: async () => await await Firebase.Auth.signOut(auth),
            signUp: async (username, password) => await Firebase.Auth.createUserWithEmailAndPassword(auth,
                username, password)
        }
    }
};
