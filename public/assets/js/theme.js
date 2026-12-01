// Central theme toggle + page transition manager
(function () {
    const THEME_KEY = 'theme';
    const btn = document.getElementById('themeToggle');
    const settingsButton = document.getElementById('settingsOpen');
    const stored = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = stored || (prefersDark ? 'dark' : 'light');

    function updateButton(theme) {
        if (!btn) return;
        btn.textContent = theme === 'dark' ? '☀️' : '🌙';
        btn.setAttribute('aria-pressed', String(theme === 'dark'));
    }

    function applyTheme(theme) {
        document.body.classList.remove('light', 'dark');
        document.body.classList.add(theme);
        updateButton(theme);
        applyAccessibilityPreferences();
    }

    function applyAccessibilityPreferences() {
        let settings = {};
        try {
            settings = JSON.parse(localStorage.getItem('camereduSiteSettings') || '{}');
        } catch (error) {
            console.error('Impossible de lire les préférences d’accessibilité :', error);
        }
        document.body.classList.toggle('larger-text', Boolean(settings.largerText));
        document.body.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
    }

    const authPages = ['login.html', 'signup.html'];

    function isAuthPage() {
        const page = window.location.pathname.split('/').pop();
        return authPages.includes(page);
    }

    function getCurrentUserFromStorage() {
        try {
            const raw = localStorage.getItem('camereduCurrentUser');
            if (!raw) return null;
            return JSON.parse(raw);
        } catch {
            return null;
        }
    }

    function logoutUser(redirectUrl = 'login.html') {
        localStorage.removeItem('camereduCurrentUser');
        if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
            renderSessionHeader();
            return;
        }
        window.location.href = redirectUrl;
    }

    function renderSessionHeader() {
        const user = getCurrentUserFromStorage();
        const loginLink = document.querySelector('.login-link');
        const signupLink = document.querySelector('.signup-link');
        const existingControls = document.querySelector('.session-controls');
        const hasNativeLogout = document.querySelector('#profileLogoutButton') || document.querySelector('#logoutButton');

        if (existingControls && !user) {
            existingControls.remove();
        }

        if (!user || isAuthPage()) {
            if (signupLink) signupLink.classList.remove('hidden');
            if (loginLink) loginLink.classList.remove('hidden');
            return;
        }

        if (existingControls || hasNativeLogout) {
            return;
        }

        const welcomeName = user.name || user.email || 'Étudiant';
        const controls = document.createElement('div');
        controls.className = 'session-controls';
        controls.innerHTML = `
          <span class="session-welcome">Bonjour, ${welcomeName}</span>
          <a class="button secondary" href="profile.html">Mon profil</a>
          <button class="button tertiary session-logout" type="button">🚪 Déconnexion</button>
        `;

        if (loginLink) {
            loginLink.replaceWith(controls);
        } else {
            const header = document.querySelector('.header-inner');
            if (header) header.appendChild(controls);
        }

        if (signupLink) signupLink.classList.add('hidden');
        attachLogoutButtons();
    }

    function attachLogoutButtons() {
        document.querySelectorAll('.session-logout, #logoutButton, #profileLogoutButton').forEach((button) => {
            if (button.dataset.listenerAttached) return;
            button.addEventListener('click', () => logoutUser('login.html'));
            button.dataset.listenerAttached = 'true';
        });
    }

    function createProgressBar() {
        const bar = document.createElement('div');
        bar.className = 'page-progress';
        document.body.appendChild(bar);
        return bar;
    }

    function createSplashOverlay() {
        const splash = document.createElement('div');
        splash.className = 'page-splash';
        splash.innerHTML = `
            <div class="page-splash-inner">
                <div class="page-splash-spinner" aria-hidden="true"></div>
                <div class="page-splash-text">Chargement...</div>
            </div>
        `;
        document.body.appendChild(splash);
        return splash;
    }

    function isInternalLink(anchor) {
        if (!anchor.href) return false;
        if (anchor.target && anchor.target !== '_self') return false;
        if (anchor.hasAttribute('download')) return false;
        if (anchor.href.startsWith('mailto:') || anchor.href.startsWith('tel:')) return false;
        try {
            const url = new URL(anchor.href, window.location.href);
            return url.origin === window.location.origin && url.pathname !== window.location.pathname;
        } catch {
            return false;
        }
    }

    function setTransitionReady() {
        document.body.classList.add('page-transition-ready');
        document.body.classList.remove('page-transition-exit');
    }

    function setTransitionExit() {
        document.body.classList.add('page-transition-exit');
        document.body.classList.remove('page-transition-ready');
    }

    function attachLinkHandlers(progressBar, splashOverlay) {
        document.querySelectorAll('a[href]').forEach((link) => {
            if (!isInternalLink(link)) return;
            link.addEventListener('click', (event) => {
                event.preventDefault();
                const href = link.href;
                setTransitionExit();
                splashOverlay.classList.remove('hidden');
                progressBar.classList.add('active');
                window.setTimeout(() => {
                    progressBar.classList.add('done');
                }, 100);
                window.setTimeout(() => {
                    window.location.href = href;
                }, 280);
            });
        });
    }

    function initPageTransition() {
        const progressBar = createProgressBar();
        const splashOverlay = createSplashOverlay();
        document.body.style.opacity = '';
        document.body.style.transform = '';

        document.addEventListener('DOMContentLoaded', () => {
            applyTheme(initial);
            renderSessionHeader();
            attachLogoutButtons();
            window.requestAnimationFrame(() => setTransitionReady());
            window.setTimeout(() => {
                progressBar.classList.add('done');
                splashOverlay.classList.add('hidden');
            }, 250);
            attachLinkHandlers(progressBar, splashOverlay);
        });
    }

    if (document.readyState === 'loading') {
        initPageTransition();
    } else {
        applyTheme(initial);
        renderSessionHeader();
        if (isAuthPage()) {
            attachLogoutButtons();
        }
        const progressBar = createProgressBar();
        const splashOverlay = createSplashOverlay();
        setTransitionReady();
        attachLinkHandlers(progressBar, splashOverlay);
    }

    if (btn) {
        btn.addEventListener('click', () => {
            const next = document.body.classList.contains('dark') ? 'light' : 'dark';
            applyTheme(next);
            localStorage.setItem(THEME_KEY, next);
        });
    }

    if (settingsButton) {
        settingsButton.addEventListener('click', () => {
            if (!document.getElementById('settingsOverlay')) {
                window.location.href = 'settings.html';
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        renderSessionHeader();
        attachLogoutButtons();
    });
})();
