function showAuthStatus(element, message, type = '') {
    if (!element) return;
    element.textContent = message;
    element.className = `form-status${type ? ` ${type}` : ''} show`;
}

function firebaseErrorMessage(error) {
    const messages = {
        'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse email.',
        'auth/invalid-email': 'Cette adresse email n’est pas valide.',
        'auth/invalid-credential': 'Email ou mot de passe invalide.',
        'auth/user-not-found': 'Un lien sera envoyé uniquement si cette adresse est associée à un compte.',
        'auth/user-disabled': 'Ce compte a été désactivé.',
        'auth/too-many-requests': 'Trop de tentatives. Réessaie plus tard.',
        'auth/weak-password': 'Le mot de passe doit contenir au moins 8 caractères.',
        'auth/network-request-failed': 'Connexion impossible. Vérifie ta connexion Internet.',
        'auth/popup-closed-by-user': 'La fenêtre de connexion a été fermée.',
        'auth/operation-not-allowed': 'Ce mode de connexion n’est pas activé dans Firebase.',
        'auth/unauthorized-domain': 'Ce domaine n’est pas autorisé dans les paramètres Firebase.'
    };
    return messages[error.code] || `Une erreur est survenue (${error.code || 'inconnue'}).`;
}

function requireFirebase(status) {
    if (isFirebaseConfigured()) return true;
    let setupMessage = 'Firebase n’est pas configuré. Ajoute les identifiants de ton projet dans assets/js/firebase-config.js et active Email/Mot de passe dans Firebase Authentication.';
    if (window.FIREBASE_INIT_ERROR) {
        setupMessage = `Firebase n’a pas pu démarrer : ${window.FIREBASE_INIT_ERROR.message}`;
    } else if (typeof window.firebase === 'undefined') {
        setupMessage = 'Le SDK Firebase n’a pas pu être chargé. Vérifie ta connexion Internet et réessaie.';
    }
    showAuthStatus(status, setupMessage, 'error');
    return false;
}

function saveAuthenticatedUser(firebaseUser, profile = {}) {
    const user = {
        ...profile,
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || profile.name || firebaseUser.email || 'Membre CamerEdu',
        email: firebaseUser.email || profile.email || ''
    };
    saveCurrentUser(user);

    const storedUsers = getStored(storageKeys.users, []);
    const users = Array.isArray(storedUsers)
        ? storedUsers.filter(savedUser => savedUser && typeof savedUser === 'object')
            .map(({ password, ...savedUser }) => savedUser)
        : [];
    const index = users.findIndex((savedUser) => savedUser.uid === user.uid || savedUser.email === user.email);
    if (index === -1) {
        users.push(user);
    } else {
        users[index] = { ...users[index], ...user };
    }
    saveUsers(users);
    return user;
}

function setSubmitting(form, isSubmitting) {
    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = isSubmitting;
}

const loginForm = document.getElementById('loginForm');
const loginStatus = document.getElementById('loginStatus');

if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!loginForm.checkValidity()) {
            loginForm.reportValidity();
            return;
        }
        if (!requireFirebase(loginStatus)) return;

        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const rememberMe = document.getElementById('rememberMe')?.checked;
        setSubmitting(loginForm, true);
        showAuthStatus(loginStatus, 'Connexion en cours...');

        try {
            const persistence = rememberMe
                ? firebase.auth.Auth.Persistence.LOCAL
                : firebase.auth.Auth.Persistence.SESSION;
            await window.FIREBASE_AUTH.setPersistence(persistence);
            const result = await window.FIREBASE_AUTH.signInWithEmailAndPassword(email, password);
            saveAuthenticatedUser(result.user);
            window.location.assign('dashboard.html');
        } catch (error) {
            showAuthStatus(loginStatus, firebaseErrorMessage(error), 'error');
        } finally {
            setSubmitting(loginForm, false);
        }
    });
}

const signupForm = document.getElementById('signupForm');
const signupStatus = document.getElementById('signupStatus');

if (signupForm) {
    signupForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!signupForm.checkValidity()) {
            signupForm.reportValidity();
            return;
        }
        if (!requireFirebase(signupStatus)) return;

        const profile = {
            name: document.getElementById('signupName').value.trim(),
            email: document.getElementById('signupEmail').value.trim(),
            class: document.getElementById('signupClass').value,
            school: document.getElementById('signupSchool').value.trim(),
            region: document.getElementById('signupRegion').value.trim()
        };
        const password = document.getElementById('signupPassword').value;
        setSubmitting(signupForm, true);
        showAuthStatus(signupStatus, 'Création du compte en cours...');

        try {
            const result = await window.FIREBASE_AUTH.createUserWithEmailAndPassword(profile.email, password);
            await result.user.updateProfile({ displayName: profile.name });
            saveAuthenticatedUser(result.user, profile);
            window.location.assign('daily-quiz.html');
        } catch (error) {
            showAuthStatus(signupStatus, firebaseErrorMessage(error), 'error');
        } finally {
            setSubmitting(signupForm, false);
        }
    });
}

document.getElementById('forgotPasswordBtn')?.addEventListener('click', async () => {
    if (!requireFirebase(loginStatus)) return;
    const email = document.getElementById('loginEmail').value.trim();
    if (!email) {
        showAuthStatus(loginStatus, 'Saisis ton adresse email pour recevoir un lien de réinitialisation.', 'error');
        document.getElementById('loginEmail').focus();
        return;
    }

    try {
        await window.FIREBASE_AUTH.sendPasswordResetEmail(email);
        showAuthStatus(loginStatus, 'Un lien de réinitialisation a été envoyé si cette adresse est associée à un compte.', 'success');
    } catch (error) {
        showAuthStatus(loginStatus, firebaseErrorMessage(error), 'error');
    }
});

document.querySelectorAll('[data-auth-provider]').forEach((button) => {
    button.addEventListener('click', async () => {
        const status = loginStatus || signupStatus;
        if (!requireFirebase(status)) return;

        const provider = button.dataset.authProvider === 'apple'
            ? new firebase.auth.OAuthProvider('apple.com')
            : new firebase.auth.GoogleAuthProvider();
        button.disabled = true;
        showAuthStatus(status, 'Connexion en cours...');

        try {
            const result = await window.FIREBASE_AUTH.signInWithPopup(provider);
            saveAuthenticatedUser(result.user);
            window.location.assign('dashboard.html');
        } catch (error) {
            showAuthStatus(status, firebaseErrorMessage(error), 'error');
        } finally {
            button.disabled = false;
        }
    });
});

const query = new URLSearchParams(window.location.search);
if (query.get('setup') === 'firebase') {
    requireFirebase(loginStatus || signupStatus);
}
