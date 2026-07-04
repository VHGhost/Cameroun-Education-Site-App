const storageKeys = {
    users: "camereduUsers",
    currentUser: "camereduCurrentUser",
    followers: "camereduFollowers",
    messages: "camereduMessages",
    news: "camereduNews",
    progress: "camereduProgress",
};

function getStored(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
}

function setStored(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

function getCurrentUser() { return getStored(storageKeys.currentUser, null); }

function saveUsers(users) { setStored(storageKeys.users, users); }

const profileForm = document.getElementById("profileForm");
const notLogged = document.getElementById("notLogged");
const profileHeader = document.getElementById("profileHeader");
const profilePhotoPreview = document.getElementById("profilePhotoPreview");
const profilePhotoPlaceholder = document.getElementById("profilePhotoPlaceholder");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profilePhotoInput = document.getElementById("profilePhotoInput");
const profileDescription = document.getElementById("profileDescription");
const profileBranch = document.getElementById("profileBranch");
const profileStrong = document.getElementById("profileStrong");
const profileWeak = document.getElementById("profileWeak");
const profileBioText = document.getElementById("profileBioText");
const profilePassword = document.getElementById("profilePassword");
const myPosts = document.getElementById("myPosts");
const myMessages = document.getElementById("myMessages");
const myFollowers = document.getElementById("myFollowers");
const saveProfile = document.getElementById("saveProfile");
const deleteAccount = document.getElementById("deleteAccount");
const dashboardForm = document.getElementById("dashboardForm");
const subjectName = document.getElementById("subjectName");
const subjectScore = document.getElementById("subjectScore");
const progressSummary = document.getElementById("progressSummary");
const scoresList = document.getElementById("scoresList");

function readImageFile(file, callback) {
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
}

function updateProfilePreview(user) {
    if (!user || !profileHeader) return;
    if (user.photo) {
        profilePhotoPreview.src = user.photo;
        profilePhotoPreview.classList.remove('hidden');
        profilePhotoPlaceholder.classList.add('hidden');
    } else {
        profilePhotoPreview.classList.add('hidden');
        profilePhotoPlaceholder.classList.remove('hidden');
    }
    profileBioText.textContent = user.description || 'Ajoute une description pour mieux te présenter.';
}

function renderProfile() {
    const user = getCurrentUser();
    if (!user) {
        profileForm.classList.add("hidden");
        notLogged.style.display = "block";
        profileHeader.classList.add('hidden');
        return;
    }
    notLogged.style.display = "none";
    profileForm.classList.remove("hidden");
    profileHeader.classList.remove('hidden');
    profileName.value = user.name;
    profileEmail.value = user.email;
    profileDescription.value = user.description || '';
    profileBranch.value = user.branch || '';
    profileStrong.value = user.strongDomain || '';
    profileWeak.value = user.weakDomain || '';
    updateProfilePreview(user);

    // posts
    const posts = getStored(storageKeys.news, []).filter(p => p.author === user.name);
    myPosts.innerHTML = posts.length ? posts.map(p => `<article class="card"><h4>${p.title}</h4><p>${p.text}</p></article>`).join('') : '<p>Aucune publication</p>';

    // messages
    const messages = getStored(storageKeys.messages, []).filter(m => m.from === user.name);
    myMessages.innerHTML = messages.length ? messages.map(m => `<div class="message-item"><p>${m.text}</p><time>${new Date(m.date).toLocaleString()}</time></div>`).join('') : '<p>Aucun message envoyé</p>';

    // followers
    const followers = getStored(storageKeys.followers, []);
    myFollowers.innerHTML = '';
    if (followers.length === 0) myFollowers.innerHTML = '<li>Aucun abonné</li>';
    else followers.forEach(f => { const li = document.createElement('li'); li.textContent = f; myFollowers.appendChild(li); });
    renderDashboard();
}

function renderDashboard() {
    const user = getCurrentUser();
    if (!user) return;
    const progress = getStored(storageKeys.progress, {});
    const userProgress = progress[user.email] || {};
    const subjects = Object.keys(userProgress);
    // summary
    if (subjects.length === 0) {
        progressSummary.innerHTML = '<p>Aucune note enregistrée.</p>';
        scoresList.innerHTML = '';
        return;
    }
    const avg = Math.round(subjects.reduce((s, k) => s + Number(userProgress[k] || 0), 0) / subjects.length);
    progressSummary.innerHTML = `<p>Moyenne: <strong>${avg}%</strong> sur ${subjects.length} matière(s).</p>`;
    scoresList.innerHTML = subjects.map(s => `<div class="score-item"><strong>${s}:</strong> ${userProgress[s]}%</div>`).join('');
}

if (dashboardForm) {
    dashboardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user) return alert('Connecte-toi depuis la page principale.');
        const name = subjectName.value.trim();
        const score = Number(subjectScore.value);
        if (!name || Number.isNaN(score)) return alert('Sujet et note valides requis.');
        const progress = getStored(storageKeys.progress, {});
        if (!progress[user.email]) progress[user.email] = {};
        progress[user.email][name] = Math.max(0, Math.min(100, score));
        setStored(storageKeys.progress, progress);
        subjectName.value = '';
        subjectScore.value = '';
        renderDashboard();
    });
}

if (saveProfile) {
    saveProfile.addEventListener('click', (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user) return alert('Connecte-toi depuis la page principale.');
        const users = getStored(storageKeys.users, []);
        const idx = users.findIndex(u => u.email === user.email);
        if (idx === -1) return alert('Utilisateur introuvable.');
        const newName = profileName.value.trim();
        const newEmail = profileEmail.value.trim();
        const newPass = profilePassword.value;
        if (!newName || !newEmail) return alert('Nom et email requis.');

        const updateUser = (photoData) => {
            users[idx].name = newName;
            users[idx].email = newEmail;
            users[idx].description = profileDescription.value.trim();
            users[idx].branch = profileBranch.value.trim();
            users[idx].strongDomain = profileStrong.value.trim();
            users[idx].weakDomain = profileWeak.value.trim();
            if (newPass) users[idx].password = newPass;
            if (photoData) users[idx].photo = photoData;
            saveUsers(users);
            setStored(storageKeys.currentUser, { name: newName, email: newEmail, region: users[idx].region || '' });
            alert('Profil mis à jour.');
            profilePassword.value = '';
            renderProfile();
        };

        const file = profilePhotoInput?.files?.[0];
        if (file) {
            readImageFile(file, (dataUrl) => updateUser(dataUrl));
        } else {
            updateUser();
        }
    });
}

if (deleteAccount) {
    deleteAccount.addEventListener('click', (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user) return;
        if (!confirm('Supprimer définitivement votre compte ? Cette action est irréversible.')) return;
        let users = getStored(storageKeys.users, []);
        users = users.filter(u => u.email !== user.email);
        saveUsers(users);
        // remove current user and related data
        localStorage.removeItem(storageKeys.currentUser);
        // optionally remove their posts
        const news = getStored(storageKeys.news, []).filter(n => n.author !== user.name);
        setStored(storageKeys.news, news);
        alert('Compte supprimé.');
        window.location.href = 'index.html';
    });
}

renderProfile();
