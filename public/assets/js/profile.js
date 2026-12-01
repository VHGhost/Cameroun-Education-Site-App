(async function () {
const storageKeys = {
    users: "camereduUsers",
    currentUser: "camereduCurrentUser",
    followers: "camereduFollowers",
    messages: "camereduMessages",
    news: "camereduNews",
    posts: "camereduPosts",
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

function formatPostDate(dateString) {
    const date = new Date(dateString);
    if (!dateString || Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    if (diff < 60) return 'À l’instant';
    if (diff < 3600) return `${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

const profileForm = document.getElementById("profileForm");
const profileBannerName = document.getElementById("profileBannerName");
const profileBannerSubtitle = document.getElementById("profileBannerSubtitle");
const profileAvatarBanner = document.getElementById("profileAvatarBanner");
const profilePostCount = document.getElementById("profilePostCount");
const profileMessageCount = document.getElementById("profileMessageCount");
const profileProgressCount = document.getElementById("profileProgressCount");
const profileFollowerCount = document.getElementById("profileFollowerCount");

let currentSessionUser = await requireLogin('login.html');
if (!currentSessionUser) return;
try {
    if (window.CamerEduAccountData) {
        currentSessionUser = await window.CamerEduAccountData.syncProfile(currentSessionUser);
    }
    await window.CamerEduSocial?.prepareUser(currentSessionUser);
} catch (error) {
    console.error('Synchronisation du profil ou des publications impossible :', error);
}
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
const profileLogoutButton = document.getElementById("profileLogoutButton");
const postForm = document.getElementById("postForm");
const postTitle = document.getElementById("postTitle");
const postType = document.getElementById("postType");
const postText = document.getElementById("postText");
const postMedia = document.getElementById("postMedia");
const postMediaPreview = document.getElementById("postMediaPreview");
const postPublishStatus = document.getElementById("postPublishStatus");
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

async function renderProfile() {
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
    if (profileBannerName) profileBannerName.textContent = user.name || 'Utilisateur';
    if (profileBannerSubtitle) profileBannerSubtitle.textContent = user.description || 'Découvre tes messages, notifications et conseils';
    if (profileAvatarBanner) profileAvatarBanner.textContent = user.name ? user.name.charAt(0).toUpperCase() : 'U';
    profileName.value = user.name;
    profileEmail.value = user.email;
    profileDescription.value = user.description || '';
    profileBranch.value = user.branch || '';
    profileStrong.value = user.strongDomain || '';
    profileWeak.value = user.weakDomain || '';
    updateProfilePreview(user);

    // posts
    let posts = [];
    let postsError = null;
    try {
        posts = window.CamerEduSocial
            ? await window.CamerEduSocial.getUserPosts(user)
            : getStored(storageKeys.posts, []).filter(p =>
                p.authorEmail === user.email || (!p.authorEmail && p.author === user.name)
            );
    } catch (error) {
        postsError = error;
        console.error('Chargement des publications du profil impossible :', error);
    }
    myPosts.replaceChildren();
    if (postsError) {
        const message = document.createElement('p');
        message.className = 'small-muted';
        message.textContent = 'Les publications synchronisées ne peuvent pas être chargées pour le moment.';
        myPosts.append(message);
    } else if (posts.length) {
        posts.forEach((post) => {
            const card = document.createElement('article');
            card.className = 'post-card';
            const header = document.createElement('div');
            header.className = 'post-header';
            const avatar = document.createElement('span');
            avatar.className = 'post-avatar';
            avatar.textContent = (post.author || user.name || 'M').charAt(0).toUpperCase();
            const details = document.createElement('div');
            const author = document.createElement('strong');
            author.textContent = post.author || user.name;
            const meta = document.createElement('span');
            meta.className = 'post-meta';
            meta.textContent = `${post.type === 'announcement' ? 'Annonce' : 'Publication'} · ${formatPostDate(post.date)}`;
            details.append(author, meta);
            header.append(avatar, details);
            card.append(header);
            if (post.title) {
                const title = document.createElement('h4');
                title.textContent = post.title;
                card.append(title);
            }
            if (post.text) {
                const text = document.createElement('p');
                text.textContent = post.text;
                card.append(text);
            }
            if (post.mediaName) {
                const mediaLabel = document.createElement('p');
                mediaLabel.className = 'small-muted';
                mediaLabel.textContent = post.mediaLocalOnly
                    ? `📎 Média joint, conservé sur cet appareil : ${post.mediaName}`
                    : `📎 Média joint : ${post.mediaName}`;
                card.append(mediaLabel);
            }
            myPosts.append(card);
        });
    } else {
        const empty = document.createElement('p');
        empty.textContent = 'Aucune publication';
        myPosts.append(empty);
    }

    // messages
    const messages = getStored(storageKeys.messages, []).filter(m => m.from === user.name);
    myMessages.innerHTML = messages.length ? messages.map(m => `<div class="message-item"><p>${m.text}</p><time>${new Date(m.date).toLocaleString()}</time></div>`).join('') : '<p>Aucun message envoyé</p>';

    // followers
    const followers = getStored(storageKeys.followers, []);
    myFollowers.innerHTML = '';
    if (followers.length === 0) myFollowers.innerHTML = '<li>Aucun abonné</li>';
    else followers.forEach(f => { const li = document.createElement('li'); li.textContent = f; myFollowers.appendChild(li); });

    if (profilePostCount) profilePostCount.textContent = posts.length;
    if (profileMessageCount) profileMessageCount.textContent = messages.length;
    if (profileProgressCount) profileProgressCount.textContent = Object.keys(getStored(storageKeys.progress, {})[user.email] || {}).length;
    if (profileFollowerCount) profileFollowerCount.textContent = followers.length;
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
        progressSummary.textContent = 'Aucune note enregistrée.';
        scoresList.replaceChildren();
        return;
    }
    const avg = Math.round(subjects.reduce((s, k) => s + Number(userProgress[k] || 0), 0) / subjects.length);
    progressSummary.textContent = `Moyenne: ${avg}% sur ${subjects.length} matière(s).`;
    scoresList.replaceChildren(...subjects.map((subject) => {
        const item = document.createElement('div');
        item.className = 'score-item';
        item.textContent = `${subject}: ${userProgress[subject]}%`;
        return item;
    }));
}

if (dashboardForm) {
    dashboardForm.addEventListener('submit', async (e) => {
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
        if (window.CamerEduAccountData) {
            try {
                await window.CamerEduAccountData.saveProgress(user, progress[user.email]);
            } catch (error) {
                console.error('Synchronisation de la note impossible :', error);
                alert('La note est enregistrée sur cet appareil, mais ne peut pas être synchronisée pour le moment.');
            }
        }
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

        const updateUser = async (photoData) => {
            users[idx].name = newName;
            users[idx].email = newEmail;
            users[idx].description = profileDescription.value.trim();
            users[idx].branch = profileBranch.value.trim();
            users[idx].strongDomain = profileStrong.value.trim();
            users[idx].weakDomain = profileWeak.value.trim();
            if (newPass) users[idx].password = newPass;
            if (photoData) users[idx].photo = photoData;
            saveUsers(users);
            const updatedUser = {
                uid: user.uid,
                name: users[idx].name,
                email: users[idx].email,
                region: users[idx].region || '',
                photo: users[idx].photo || '',
                description: users[idx].description || '',
                branch: users[idx].branch || '',
                strongDomain: users[idx].strongDomain || '',
                weakDomain: users[idx].weakDomain || '',
            };
            setStored(storageKeys.currentUser, updatedUser);
            if (window.CamerEduAccountData) {
                try {
                    await window.CamerEduAccountData.saveProfile(updatedUser, updatedUser);
                } catch (error) {
                    console.error('Synchronisation du profil impossible :', error);
                    alert('Le profil est enregistré sur cet appareil, mais ne peut pas être synchronisé pour le moment.');
                }
            }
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

if (postForm) {
    let postPreviewUrl = '';
    const showPostStatus = (message, isError = false) => {
        if (!postPublishStatus) return;
        postPublishStatus.textContent = message;
        postPublishStatus.className = isError ? 'form-status error show' : 'form-status success show';
    };

    postMedia?.addEventListener('change', () => {
        const file = postMedia.files?.[0];
        postMediaPreview?.replaceChildren();
        if (postPreviewUrl) URL.revokeObjectURL(postPreviewUrl);
        postPreviewUrl = '';
        if (!file) {
            postMediaPreview?.classList.add('hidden');
            return;
        }
        const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
        const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type);
        if ((!isImage && !isVideo) || file.size > (isVideo ? 25 : 8) * 1024 * 1024) {
            postMedia.value = '';
            postMediaPreview?.classList.add('hidden');
            showPostStatus(!isImage && !isVideo
                ? 'Format non pris en charge. Choisis une image JPG, PNG, WebP, GIF ou une vidéo MP4, WebM, MOV.'
                : `Le fichier dépasse la limite de ${isVideo ? '25 Mo' : '8 Mo'}.`, true);
            return;
        }
        postPreviewUrl = URL.createObjectURL(file);
        const media = document.createElement(isVideo ? 'video' : 'img');
        media.src = postPreviewUrl;
        media.controls = isVideo;
        media.alt = isImage ? 'Aperçu du média' : '';
        media.className = 'post-attachment';
        postMediaPreview?.append(media);
        postMediaPreview?.classList.remove('hidden');
        if (postPublishStatus) {
            postPublishStatus.textContent = '';
            postPublishStatus.className = 'form-status';
        }
    });

    postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user) {
            showPostStatus('Connecte-toi pour publier.', true);
            return;
        }
        const title = postTitle.value.trim();
        const text = postText.value.trim();
        const type = postType.value;
        const file = postMedia?.files?.[0];
        if (!title && !text && !file) {
            showPostStatus('Ajoute un titre, un texte ou un média avant de publier.', true);
            return;
        }

        const publishButton = document.getElementById('publishPost');
        if (publishButton) {
            publishButton.disabled = true;
            publishButton.textContent = 'Publication...';
        }
        const postId = `post-${window.crypto?.randomUUID ? window.crypto.randomUUID() : Date.now()}`;
        let mediaSaved = false;
        try {
            const post = {
                id: postId,
                author: user.name || user.email || 'Membre CamerEdu',
                authorEmail: user.email || '',
                title,
                text,
                type,
                date: new Date().toISOString(),
                likes: 0,
                likedBy: [],
                shares: 0,
                comments: [],
            };
            if (file) {
                if (!window.CamerEduMedia?.save) throw new Error('Le stockage des médias n’est pas disponible.');
                await window.CamerEduMedia.save(postId, file);
                mediaSaved = true;
                post.mediaId = postId;
                post.mediaType = file.type;
                post.mediaName = file.name;
            }
            if (!window.CamerEduSocial) {
                throw new Error('La synchronisation des publications n’est pas disponible.');
            }
            await window.CamerEduSocial.publishPost(user, post);
            postForm.reset();
            postMediaPreview?.replaceChildren();
            postMediaPreview?.classList.add('hidden');
            if (postPreviewUrl) URL.revokeObjectURL(postPreviewUrl);
            postPreviewUrl = '';
            showPostStatus('Ta publication a été ajoutée au fil CamerEdu. 🎉');
            renderProfile();
            window.renderCamerEduFeed?.();
        } catch (error) {
            if (mediaSaved) {
                try {
                    await window.CamerEduMedia.remove(postId);
                } catch (cleanupError) {
                    console.error('Nettoyage du média temporaire impossible :', cleanupError);
                }
            }
            console.error('Publication impossible :', error);
            showPostStatus(`La publication n’a pas pu être enregistrée : ${error.message}`, true);
        } finally {
            if (publishButton) {
                publishButton.disabled = false;
                publishButton.textContent = '📤 Publier';
            }
        }
    });
}

if (deleteAccount) {
    deleteAccount.addEventListener('click', async (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user) return;
        if (!confirm('Supprimer définitivement votre compte ? Cette action est irréversible.')) return;
        try {
            const firebaseUser = window.FIREBASE_AUTH?.currentUser;
            if (!firebaseUser || firebaseUser.uid !== user.uid) {
                throw new Error('Session Firebase introuvable. Reconnecte-toi puis réessaie.');
            }
            await firebaseUser.delete();
        } catch (error) {
            console.error('Suppression du compte Firebase impossible :', error);
            alert(`Le compte n’a pas été supprimé : ${error.message}`);
            return;
        }
        let users = getStored(storageKeys.users, []);
        users = users.filter(u => u.email !== user.email);
        saveUsers(users);
        // remove current user and related data
        localStorage.removeItem(storageKeys.currentUser);
        // optionally remove their posts
        const news = getStored(storageKeys.news, []).filter(n => n.author !== user.name);
        setStored(storageKeys.news, news);
        const posts = getStored(storageKeys.posts, []).filter(post => post.author !== user.name);
        setStored(storageKeys.posts, posts);
        const messages = getStored(storageKeys.messages, []).filter(msg => msg.from !== user.email && msg.to !== user.email);
        setStored(storageKeys.messages, messages);
        alert('Compte supprimé.');
        window.location.href = 'index.html';
    });
}

if (profileLogoutButton) {
    profileLogoutButton.addEventListener('click', () => {
        logout('login.html');
    });
}

function scrollToProfileCompletion() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('complete') === '1' && profileForm) {
        profileForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        profileForm.classList.add('highlight');
        window.setTimeout(() => profileForm.classList.remove('highlight'), 1800);
    }
}

renderProfile();
scrollToProfileCompletion();
})();
