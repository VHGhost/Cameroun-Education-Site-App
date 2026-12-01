window.FIREBASE_INITIALIZED = false;
window.FIREBASE_INIT_ERROR = null;
window.FIREBASE_FIRESTORE_ERROR = null;
window.FIREBASE_ANALYTICS_ERROR = null;
window.FIREBASE_DB = null;

const firebaseConfig = window.FIREBASE_CONFIG;
const hasFirebaseConfig = firebaseConfig
    && firebaseConfig.apiKey
    && firebaseConfig.authDomain
    && firebaseConfig.projectId
    && firebaseConfig.appId
    && !Object.values(firebaseConfig).some(value => typeof value === 'string' && value.startsWith('YOUR_'));

if (hasFirebaseConfig && window.firebase) {
    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        window.FIREBASE_AUTH = firebase.auth();
        window.FIREBASE_INITIALIZED = true;
        if (typeof firebase.firestore === 'function') {
            try {
                window.FIREBASE_DB = firebase.firestore();
            } catch (error) {
                window.FIREBASE_FIRESTORE_ERROR = error;
                console.error('Firebase Firestore initialization failed:', error);
            }
        }
        if (firebaseConfig.measurementId && typeof firebase.analytics === 'function') {
            try {
                window.FIREBASE_ANALYTICS = firebase.analytics();
            } catch (error) {
                window.FIREBASE_ANALYTICS_ERROR = error;
                console.error('Firebase Analytics initialization failed:', error);
            }
        }
    } catch (error) {
        window.FIREBASE_INIT_ERROR = error;
        console.error('Firebase initialization failed:', error);
    }
}
