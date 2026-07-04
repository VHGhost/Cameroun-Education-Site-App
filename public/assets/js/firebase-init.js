// Optional Firebase initializer.
// To enable Firebase, create a small inline script before this file that sets
// `window.FIREBASE_CONFIG` to your Firebase config object, for example:
// <script>window.FIREBASE_CONFIG = { apiKey: '...', authDomain: '...', projectId: '...' };</script>
// Then include the Firebase SDK scripts (already added in index.html) and this file.

if (typeof window !== 'undefined' && window.FIREBASE_CONFIG) {
    try {
        // `firebase` global is provided by the compat SDK loaded in index.html
        firebase.initializeApp(window.FIREBASE_CONFIG);
        window.FIREBASE_INITIALIZED = true;
        console.info('Firebase initialized');
    } catch (err) {
        console.error('Firebase init error', err);
        window.FIREBASE_INITIALIZED = false;
    }
} else {
    window.FIREBASE_INITIALIZED = false;
}
