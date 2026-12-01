const storageKeys = {
    users: 'camereduUsers',
    currentUser: 'camereduCurrentUser',
    followers: 'camereduFollowers',
    friends: 'camereduFriends',
    friendRequests: 'camereduFriendRequests',
    offers: 'camereduOffers',
    messages: 'camereduMessages',
    news: 'camereduNews',
    posts: 'camereduPosts',
    progress: 'camereduProgress',
};

function getStored(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    try {
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

function setStored(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function getCurrentUser() {
    return getStored(storageKeys.currentUser, null);
}

function saveCurrentUser(user) {
    setStored(storageKeys.currentUser, user);
}

function saveUsers(users) {
    const safeUsers = Array.isArray(users)
        ? users.filter(user => user && typeof user === 'object').map(({ password, ...user }) => user)
        : [];
    setStored(storageKeys.users, safeUsers);
}

function isFirebaseConfigured() {
    return Boolean(window.FIREBASE_INITIALIZED && window.FIREBASE_AUTH);
}

function waitForFirebaseUser() {
    if (!isFirebaseConfigured()) {
        return Promise.reject(new Error('Firebase n’est pas configuré.'));
    }

    return new Promise((resolve, reject) => {
        const unsubscribe = window.FIREBASE_AUTH.onAuthStateChanged(
            (user) => {
                unsubscribe();
                resolve(user);
            },
            (error) => {
                unsubscribe();
                reject(error);
            }
        );
    });
}

function syncCurrentUser(firebaseUser) {
    if (!firebaseUser) {
        localStorage.removeItem(storageKeys.currentUser);
        return null;
    }

    const cachedUser = getCurrentUser();
    const savedUser = cachedUser && typeof cachedUser === 'object' ? cachedUser : {};
    const user = {
        ...savedUser,
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || savedUser.name || firebaseUser.email || 'Membre CamerEdu',
        email: firebaseUser.email || '',
    };
    saveCurrentUser(user);
    return user;
}

async function requireLogin(redirectUrl = 'login.html') {
    if (!isFirebaseConfigured()) {
        localStorage.removeItem(storageKeys.currentUser);
        window.location.replace(`${redirectUrl}?setup=firebase`);
        return null;
    }

    try {
        const firebaseUser = await waitForFirebaseUser();
        if (!firebaseUser) {
            localStorage.removeItem(storageKeys.currentUser);
            window.location.replace(redirectUrl);
            return null;
        }
        return syncCurrentUser(firebaseUser);
    } catch (error) {
        console.error('Unable to verify Firebase session:', error);
        window.location.replace(`${redirectUrl}?setup=firebase`);
        return null;
    }
}

const storedUsers = getStored(storageKeys.users, []);
if (Array.isArray(storedUsers) && storedUsers.some(user => user && Object.prototype.hasOwnProperty.call(user, 'password'))) {
    saveUsers(storedUsers);
}

function redirectIfLoggedIn(destination = 'dashboard.html') {
    if (!isFirebaseConfigured()) return;

    waitForFirebaseUser().then((firebaseUser) => {
        if (firebaseUser) {
            syncCurrentUser(firebaseUser);
            window.location.replace(destination);
        } else {
            localStorage.removeItem(storageKeys.currentUser);
        }
    }).catch((error) => {
        console.error('Unable to verify Firebase session:', error);
    });
}

function logout(redirectUrl = 'login.html') {
    if (!isFirebaseConfigured()) {
        window.location.replace(`${redirectUrl}?setup=firebase`);
        return Promise.resolve();
    }

    return window.FIREBASE_AUTH.signOut().then(() => {
        localStorage.removeItem(storageKeys.currentUser);
        window.location.replace(redirectUrl);
    }).catch((error) => {
        console.error('Firebase sign-out failed:', error);
        window.alert('La déconnexion a échoué. Vérifie ta connexion et réessaie.');
        throw error;
    });
}
