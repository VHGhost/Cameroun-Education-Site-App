const sharedStorageKeys = window.storageKeys || {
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

function getSharedStored(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function setSharedStored(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getSharedCurrentUser() {
  if (typeof isFirebaseConfigured === 'function') {
    if (!isFirebaseConfigured()) return null;
    const firebaseUser = window.FIREBASE_AUTH.currentUser;
    if (!firebaseUser) return null;
    const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
    return user?.uid === firebaseUser.uid ? user : null;
  }
  if (typeof getCurrentUser === 'function') return getCurrentUser();
  return getSharedStored(sharedStorageKeys.currentUser, null);
}

function getSessionUser() {
  const user = getSharedCurrentUser();
  if (!user && typeof requireLogin === 'function') {
    return requireLogin('login.html');
  }
  return user;
}

function updateSharedPost(postId, updater) {
  const posts = getSharedStored(sharedStorageKeys.posts, []);
  const index = posts.findIndex((post) => post.id === postId);
  if (index !== -1) {
    posts[index] = updater(posts[index]);
    setSharedStored(sharedStorageKeys.posts, posts);
    return posts[index];
  }

  const news = getSharedStored(sharedStorageKeys.news, defaultCommunityNews());
  const newsIndex = news.findIndex((item) => item.id === postId);
  if (newsIndex === -1) return null;
  news[newsIndex] = updater(news[newsIndex]);
  setSharedStored(sharedStorageKeys.news, news);
  return news[newsIndex];
}

function formatPostDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return 'À l’instant';
  if (diff < 3600) return `${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function defaultCommunityNews() {
  return [
    {
      id: 'news-orientation-guide',
      type: 'news',
      author: 'Équipe CamerEdu',
      title: 'Guide de l’orientation 2026',
      text: 'Les fiches sur les filières et les universités du Cameroun sont là pour aider les élèves à explorer leurs possibilités.',
      date: new Date(Date.now() - 1800000).toISOString(),
      likes: 128,
      shares: 9,
      comments: [],
    },
    {
      id: 'news-choose-a-field',
      type: 'news',
      author: 'Ton mentor',
      title: 'Comment choisir une filière',
      text: 'Compare tes centres d’intérêt, tes points forts, les matières étudiées et les formations disponibles avant de finaliser ton choix.',
      date: new Date(Date.now() - 86400000).toISOString(),
      likes: 94,
      shares: 6,
      comments: [],
    },
    {
      id: 'news-admissions',
      type: 'news',
      author: 'Jeunes diplômés',
      title: 'Dates d’inscription à surveiller',
      text: 'Les établissements publient leurs critères d’admission et leurs dates. Prépare ton dossier et vérifie toujours les informations officielles.',
      date: new Date(Date.now() - 172800000).toISOString(),
      likes: 143,
      shares: 11,
      comments: [],
    },
  ];
}

const communityMediaDbName = 'camereduCommunityMedia';

function openCommunityMediaDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Le stockage des médias n’est pas pris en charge par ce navigateur.'));
      return;
    }

    const request = window.indexedDB.open(communityMediaDbName, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('attachments')) {
        database.createObjectStore('attachments', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Impossible d’ouvrir le stockage des médias.'));
  });
}

async function saveCommunityMedia(id, file) {
  const database = await openCommunityMediaDb();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('attachments', 'readwrite');
    transaction.objectStore('attachments').put({ id, blob: file, type: file.type, name: file.name });
    transaction.oncomplete = () => {
      database.close();
      resolve({ id, type: file.type, name: file.name });
    };
    transaction.onerror = () => {
      const error = transaction.error || new Error('Impossible d’enregistrer le média.');
      database.close();
      reject(error);
    };
    transaction.onabort = () => {
      const error = transaction.error || new Error('L’enregistrement du média a été interrompu.');
      database.close();
      reject(error);
    };
  });
}

async function getCommunityMediaUrl(id) {
  const database = await openCommunityMediaDb();
  return new Promise((resolve, reject) => {
    const request = database.transaction('attachments', 'readonly').objectStore('attachments').get(id);
    request.onsuccess = () => {
      database.close();
      resolve(request.result?.blob ? URL.createObjectURL(request.result.blob) : null);
    };
    request.onerror = () => {
      const error = request.error || new Error('Impossible de charger le média.');
      database.close();
      reject(error);
    };
  });
}

async function deleteCommunityMedia(id) {
  const database = await openCommunityMediaDb();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('attachments', 'readwrite');
    transaction.objectStore('attachments').delete(id);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      const error = transaction.error || new Error('Impossible de supprimer le média.');
      database.close();
      reject(error);
    };
  });
}

window.CamerEduMedia = {
  save: saveCommunityMedia,
  loadUrl: getCommunityMediaUrl,
  remove: deleteCommunityMedia,
};
window.renderCamerEduFeed = renderNewsFeed;
const communityObjectUrls = new Set();
let communityCloudPosts = [];
let communityPostsUnsubscribe = null;
let communityPostsUid = null;

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function recordCommunityShare(post, shareButton) {
  if (post.isCloudPost) {
    const user = getSharedCurrentUser();
    if (!user || !window.CamerEduSocial) {
      showSocialNotice('Connecte-toi pour partager cette publication.');
      return;
    }
    window.CamerEduSocial.incrementShare(post.id, user).then(() => {
      if (shareButton) shareButton.textContent = `↗️ Partager · ${(post.shareCount || 0) + 1}`;
    }).catch((error) => {
      console.error('Comptabilisation du partage impossible :', error);
      showSocialNotice('Le partage a eu lieu, mais son compteur n’a pas pu être mis à jour.');
    });
    return;
  }
  const updated = updateSharedPost(post.id, (current) => ({ ...current, shares: (current.shares || 0) + 1 }));
  if (shareButton) shareButton.textContent = `↗️ Partager · ${updated?.shares || post.shares || 0}`;
}

async function shareCommunityPost(post, method, shareButton) {
  const shareUrl = new URL(`actualites.html#${encodeURIComponent(post.id)}`, window.location.href).href;
  const title = post.title || `Publication de ${post.author || 'CamerEdu'}`;
  const text = post.text || 'Découvre cette publication sur CamerEdu.';

  if (method === 'system') {
    if (!navigator.share) {
      showSocialNotice('Le partage entre amis dépend du navigateur. Essaie WhatsApp ou copie le lien.');
      return;
    }
    try {
      await navigator.share({ title, text, url: shareUrl });
      recordCommunityShare(post, shareButton);
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Le partage a échoué :', error);
        showSocialNotice('Le partage a échoué. Essaie de copier le lien.');
      }
    }
    return;
  }

  if (method === 'copy') {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        recordCommunityShare(post, shareButton);
        showSocialNotice('Lien copié. Tu peux maintenant le partager avec tes amis.');
      } catch (error) {
        console.error('Impossible de copier le lien :', error);
        window.prompt('Copie ce lien pour le partager :', shareUrl);
      }
    } else {
      window.prompt('Copie ce lien pour le partager :', shareUrl);
    }
    return;
  }

  if (method === 'instagram') {
    const shareText = `${title}\n${text}\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(shareText);
      recordCommunityShare(post, shareButton);
      showSocialNotice('Lien et texte copiés. Colle-les dans Instagram pour partager ; la publication automatique n’est pas disponible.');
    } catch (error) {
      console.error('Impossible de copier le lien Instagram :', error);
      window.prompt('Copie ce texte pour le partager dans Instagram :', shareText);
    }
    return;
  }

  const shareText = `${text}\n${shareUrl}`;
  const target = method === 'whatsapp'
    ? `https://wa.me/?text=${encodeURIComponent(shareText)}`
    : method === 'telegram'
      ? `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`
      : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  window.open(target, '_blank', 'noopener,noreferrer');
  recordCommunityShare(post, shareButton);
}

function showSocialNotice(message) {
  let notice = document.getElementById('socialNotice');
  if (!notice) {
    notice = makeElement('div', 'educia-toast');
    notice.id = 'socialNotice';
    notice.setAttribute('role', 'status');
    document.body.appendChild(notice);
  }
  notice.textContent = message;
  notice.classList.add('show');
  window.clearTimeout(notice.hideTimer);
  notice.hideTimer = window.setTimeout(() => notice.classList.remove('show'), 3500);
}

function makeShareLink(label, method, post, shareButton) {
  const link = makeElement('a', 'share-option', label);
  const shareUrl = new URL(`actualites.html#${encodeURIComponent(post.id)}`, window.location.href).href;
  const text = post.text || 'Découvre cette publication sur CamerEdu.';
  if (method === 'whatsapp') {
    link.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${shareUrl}`)}`;
  } else if (method === 'telegram') {
    link.href = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
  } else {
    link.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  }
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.addEventListener('click', () => recordCommunityShare(post, shareButton));
  return link;
}

function createCommunityPostCard(post, user, container) {
  const card = makeElement('article', 'post-card social-post-card');
  card.dataset.postId = post.id;
  const header = makeElement('div', 'post-header');
  const avatar = makeElement('span', 'post-avatar', (post.author || 'C').charAt(0).toUpperCase());
  header.append(avatar);
  const authorBlock = makeElement('div');
  authorBlock.append(
    makeElement('strong', '', post.author || 'CamerEdu'),
    makeElement('span', 'post-meta', `${post.type === 'announcement' ? 'Annonce' : 'Publication'} · ${formatPostDate(post.date || post.createdAt || '')}`)
  );
  header.append(authorBlock);
  card.append(header);

  if (post.title) card.append(makeElement('h3', '', post.title));
  if (post.text) card.append(makeElement('p', 'post-text', post.text));

  if (post.mediaId && post.mediaType) {
    const mediaHolder = makeElement('div', 'post-media');
    mediaHolder.setAttribute('aria-label', post.mediaType.startsWith('video/') ? 'Vidéo de la publication' : 'Photo de la publication');
    const mediaElement = document.createElement(post.mediaType.startsWith('video/') ? 'video' : 'img');
    mediaElement.controls = post.mediaType.startsWith('video/');
    mediaElement.alt = post.mediaType.startsWith('image/') ? `Image publiée par ${post.author || 'un membre'}` : '';
    mediaElement.loading = 'lazy';
    mediaElement.className = 'post-attachment';
    mediaElement.dataset.mediaId = post.mediaId;
    mediaHolder.append(mediaElement);
    card.append(mediaHolder);
    getCommunityMediaUrl(post.mediaId).then((url) => {
      if (url && mediaElement.isConnected) {
        communityObjectUrls.add(url);
        mediaElement.src = url;
      } else if (url) URL.revokeObjectURL(url);
      else if (mediaHolder.isConnected) {
        mediaHolder.append(makeElement(
          'p',
          'small-muted',
          post.mediaLocalOnly
            ? 'Ce média est conservé sur l’appareil de son auteur et n’est pas encore partagé en ligne.'
            : 'Ce média n’est pas disponible sur cet appareil.'
        ));
      }
    }).catch((error) => {
      console.error('Chargement du média de publication impossible :', error);
      mediaHolder.append(makeElement(
        'p',
        'small-muted',
        post.mediaLocalOnly
          ? 'Ce média est conservé sur l’appareil de son auteur et n’est pas encore partagé en ligne.'
          : 'Ce média ne peut pas être chargé sur cet appareil.'
      ));
    });
  } else if (post.mediaLocalOnly) {
    card.append(makeElement('p', 'small-muted', 'Média joint non synchronisé : le stockage cloud des fichiers n’est pas activé.'));
  }

  const actions = makeElement('div', 'post-actions');
  const isInteractivePost = Boolean(post.isCloudPost && user?.uid && window.CamerEduSocial);
  const likeCount = post.isCloudPost ? post.likeCount : post.likes;
  const likeButton = makeElement('button', 'button tertiary post-like-button', `❤️ J’aime · ${likeCount || 0}`);
  likeButton.type = 'button';
  likeButton.disabled = !isInteractivePost;
  likeButton.title = isInteractivePost ? '' : 'Les interactions sont disponibles sur les publications des membres connectés.';
  likeButton.setAttribute('aria-pressed', 'false');
  if (isInteractivePost) {
    window.CamerEduSocial.hasLiked(post.id, user).then((liked) => {
      if (!likeButton.isConnected) return;
      likeButton.classList.toggle('is-liked', liked);
      likeButton.setAttribute('aria-pressed', String(liked));
    }).catch((error) => {
      console.error('État du J’aime indisponible :', error);
    });
  }
  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;
    try {
      await window.CamerEduSocial.toggleLike(post.id, user);
    } catch (error) {
      console.error('Mise à jour du J’aime impossible :', error);
      showSocialNotice('Le J’aime n’a pas pu être enregistré. Réessaie.');
    } finally {
      likeButton.disabled = false;
    }
  });

  const commentCount = Array.isArray(post.comments) ? post.comments.length : 0;
  const commentButton = makeElement(
    'button',
    'button tertiary post-comment-button',
    `💬 Commenter${!post.isCloudPost && commentCount ? ` · ${commentCount}` : ''}`
  );
  commentButton.type = 'button';
  commentButton.disabled = !isInteractivePost;
  commentButton.title = isInteractivePost ? '' : 'Les interactions sont disponibles sur les publications des membres connectés.';
  const shareButton = makeElement('button', 'button tertiary post-share-button', `↗️ Partager · ${post.shareCount ?? post.shares ?? 0}`);
  shareButton.type = 'button';
  actions.append(likeButton, commentButton, shareButton);
  card.append(actions);

  const shareMenu = makeElement('div', 'share-options hidden');
  shareMenu.setAttribute('aria-label', 'Choisir une plateforme de partage');
  const shareWithFriends = makeElement('button', 'share-option', '👥 Amis / applications');
  shareWithFriends.type = 'button';
  shareWithFriends.addEventListener('click', () => shareCommunityPost(post, 'system', shareButton));
  const copyLink = makeElement('button', 'share-option', '🔗 Copier le lien');
  copyLink.type = 'button';
  copyLink.addEventListener('click', () => shareCommunityPost(post, 'copy', shareButton));
  const instagramLink = makeElement('button', 'share-option', '📸 Instagram · Copier le lien');
  instagramLink.type = 'button';
  instagramLink.addEventListener('click', () => shareCommunityPost(post, 'instagram', shareButton));
  const reportButton = makeElement('button', 'share-option', '🚩 Signaler cette publication');
  reportButton.type = 'button';
  reportButton.disabled = !isInteractivePost;
  reportButton.addEventListener('click', async () => {
    const reason = window.prompt('Pourquoi souhaites-tu signaler cette publication ?');
    if (!reason?.trim()) return;
    try {
      await window.CamerEduCommunity.reportPost(user, post.id, reason);
      showSocialNotice('Le signalement a été transmis à la modération.');
    } catch (error) {
      console.error('Signalement impossible :', error);
      showSocialNotice('Le signalement n’a pas pu être envoyé. Réessaie plus tard.');
    }
  });
  shareMenu.append(
    shareWithFriends,
    copyLink,
    instagramLink,
    makeShareLink('WhatsApp', 'whatsapp', post, shareButton),
    makeShareLink('Telegram', 'telegram', post, shareButton),
    makeShareLink('Facebook', 'facebook', post, shareButton),
    reportButton
  );
  shareButton.addEventListener('click', () => shareMenu.classList.toggle('hidden'));
  card.append(shareMenu);

  const commentsSection = makeElement('div', 'post-comments hidden');
  commentsSection.id = `comments-${post.id}`;
  const commentsList = makeElement('div', 'comments-list');
  commentsSection.append(commentsList);
  const commentForm = makeElement('form', 'comment-form');
  const commentInput = document.createElement('input');
  commentInput.type = 'text';
  commentInput.maxLength = 500;
  commentInput.className = 'comment-input';
  commentInput.placeholder = 'Écrire un commentaire...';
  commentInput.setAttribute('aria-label', 'Écrire un commentaire');
  const commentSubmit = makeElement('button', 'button primary comment-submit', 'Commenter');
  commentSubmit.type = 'submit';
  commentInput.disabled = !isInteractivePost;
  commentSubmit.disabled = !isInteractivePost;
  commentForm.append(commentInput, commentSubmit);
  commentsSection.append(commentForm);

  async function loadComments() {
    commentsList.replaceChildren(makeElement('p', 'small-muted', 'Chargement des commentaires…'));
    try {
      const { comments, hasMore } = await window.CamerEduSocial.getComments(post.id, user);
      commentsList.replaceChildren();
      comments.forEach((comment) => {
        const item = makeElement('div', 'comment-item');
        item.append(makeElement('strong', '', comment.authorName || 'Membre'), makeElement('span', '', comment.text || ''));
        commentsList.append(item);
      });
      if (!comments.length) commentsList.append(makeElement('p', 'small-muted', 'Aucun commentaire pour le moment.'));
      if (hasMore) commentsList.prepend(makeElement('p', 'small-muted', 'Les 50 commentaires les plus récents sont affichés.'));
      commentButton.textContent = `💬 Commenter · ${hasMore ? '50+' : comments.length}`;
    } catch (error) {
      console.error('Chargement des commentaires impossible :', error);
      commentsList.replaceChildren(makeElement('p', 'small-muted', 'Les commentaires ne peuvent pas être chargés pour le moment.'));
    }
  }

  commentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = commentInput.value.trim();
    if (!text) {
      commentInput.focus();
      return;
    }
    commentSubmit.disabled = true;
    try {
      await window.CamerEduSocial.addComment(post.id, user, text);
      commentInput.value = '';
      await loadComments();
      commentInput.focus();
    } catch (error) {
      console.error('Enregistrement du commentaire impossible :', error);
      showSocialNotice('Le commentaire n’a pas pu être enregistré. Réessaie.');
    } finally {
      commentSubmit.disabled = false;
    }
  });

  commentButton.addEventListener('click', async () => {
    commentsSection.classList.toggle('hidden');
    if (!commentsSection.classList.contains('hidden')) {
      await loadComments();
      commentInput.focus();
    }
  });
  card.append(commentsSection);
  return card;
}

function renderNewsFeed() {
  const feedContainers = [newsFeed, homeNewsFeed].filter(Boolean);
  if (!feedContainers.length) return;
  communityObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  communityObjectUrls.clear();
  const user = getSharedCurrentUser();
  const news = getSharedStored(sharedStorageKeys.news, defaultCommunityNews())
    .map((post) => ({ ...post, isCloudPost: false }));
  const feedItems = [...communityCloudPosts, ...news]
    .sort((a, b) => new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0));
  feedContainers.forEach((container) => {
    container.replaceChildren();
    feedItems.forEach((post) => container.append(createCommunityPostCard(post, user, container)));
    if (!feedItems.length) {
      container.append(makeElement('p', 'small-muted', 'Aucune publication pour le moment. Sois le premier à partager une idée !'));
    }
  });
  if (window.location.hash && window.location.hash.length > 1) {
    window.setTimeout(() => document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' }), 100);
  }
}

async function startCommunityFeed(firebaseUser) {
  if (communityPostsUnsubscribe) {
    communityPostsUnsubscribe();
    communityPostsUnsubscribe = null;
  }
  communityPostsUid = firebaseUser?.uid || null;
  communityCloudPosts = [];
  renderNewsFeed();
  if (!firebaseUser || (!newsFeed && !homeNewsFeed) || !window.CamerEduSocial) return;

  const user = syncCurrentUser(firebaseUser);
  try {
    await window.CamerEduSocial.prepareUser(user);
    if (window.FIREBASE_AUTH.currentUser?.uid !== user.uid || communityPostsUid !== user.uid) return;
    communityPostsUnsubscribe = window.CamerEduSocial.subscribePosts(user, (posts) => {
      communityCloudPosts = posts;
      renderNewsFeed();
    }, (error) => {
      console.error('Synchronisation du fil impossible :', error);
      showSocialNotice('Le fil synchronisé est indisponible. Vérifie la configuration Firestore.');
    });
  } catch (error) {
    console.error('Préparation du fil synchronisé impossible :', error);
    showSocialNotice('Les publications locales n’ont pas pu être synchronisées.');
  }
}

function initializePostComposer() {
  const openButtons = document.querySelectorAll('[data-post-composer]');
  if (!openButtons.length) return;

  const overlay = makeElement('div', 'composer-overlay hidden');
  overlay.id = 'postComposer';
  const dialog = makeElement('section', 'composer-dialog');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'composerTitle');
  const header = makeElement('div', 'composer-header');
  const heading = makeElement('h2', '', 'Créer une publication');
  heading.id = 'composerTitle';
  const closeButton = makeElement('button', 'button tertiary', 'Fermer');
  closeButton.type = 'button';
  header.append(heading, closeButton);

  const form = makeElement('form', 'community-form');
  const titleLabel = makeElement('label', '', 'Titre (facultatif)');
  titleLabel.htmlFor = 'composerPostTitle';
  const titleInput = document.createElement('input');
  titleInput.id = 'composerPostTitle';
  titleInput.type = 'text';
  titleInput.maxLength = 100;
  titleInput.placeholder = 'Donne un titre à ta publication';

  const typeLabel = makeElement('label', '', 'Type de publication');
  typeLabel.htmlFor = 'composerPostType';
  const typeSelect = document.createElement('select');
  typeSelect.id = 'composerPostType';
  [['post', 'Publication'], ['announcement', 'Annonce']].forEach(([value, text]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    typeSelect.append(option);
  });

  const textLabel = makeElement('label', '', 'Ton message');
  textLabel.htmlFor = 'composerPostText';
  const textInput = document.createElement('textarea');
  textInput.id = 'composerPostText';
  textInput.rows = 4;
  textInput.maxLength = 2000;
  textInput.placeholder = 'Partage une idée, un conseil ou une question...';

  const mediaLabel = makeElement('label', '', 'Ajouter une photo ou une vidéo');
  mediaLabel.htmlFor = 'composerPostMedia';
  const mediaInput = document.createElement('input');
  mediaInput.id = 'composerPostMedia';
  mediaInput.type = 'file';
  mediaInput.accept = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';
  const mediaHelp = makeElement('p', 'small-muted', 'Photo : 8 Mo maximum · Vidéo : 25 Mo maximum. Les publications se synchronisent, mais les médias restent sur cet appareil (Firebase Storage nécessite le forfait Blaze).');
  const preview = makeElement('div', 'composer-media-preview hidden');
  const status = makeElement('p', 'form-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const actions = makeElement('div', 'form-actions');
  const publishButton = makeElement('button', 'button primary', 'Publier');
  publishButton.type = 'submit';
  actions.append(publishButton);
  form.append(titleLabel, titleInput, typeLabel, typeSelect, textLabel, textInput, mediaLabel, mediaInput, mediaHelp, preview, status, actions);
  dialog.append(header, form);
  overlay.append(dialog);
  document.body.append(overlay);

  let previewUrl = '';
  function showStatus(message, isError = false) {
    status.textContent = message;
    status.className = isError ? 'form-status error show' : 'form-status success show';
  }

  function updatePreview(file) {
    preview.replaceChildren();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    if (!file) {
      preview.classList.add('hidden');
      return;
    }
    previewUrl = URL.createObjectURL(file);
    const media = document.createElement(file.type.startsWith('video/') ? 'video' : 'img');
    media.src = previewUrl;
    media.controls = file.type.startsWith('video/');
    media.alt = file.type.startsWith('image/') ? 'Aperçu de la photo' : '';
    media.className = 'post-attachment';
    preview.append(media);
    preview.classList.remove('hidden');
  }

  function closeComposer() {
    overlay.classList.add('hidden');
    document.body.classList.remove('no-scroll');
    preview.replaceChildren();
    preview.classList.add('hidden');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
  }

  openButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (!getSharedCurrentUser()) {
        window.location.href = 'login.html';
        return;
      }
      overlay.classList.remove('hidden');
      document.body.classList.add('no-scroll');
      titleInput.focus();
    });
  });
  closeButton.addEventListener('click', closeComposer);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeComposer();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.classList.contains('hidden')) closeComposer();
  });
  mediaInput.addEventListener('change', () => {
    const file = mediaInput.files?.[0];
    if (!file) {
      updatePreview(null);
      return;
    }
    const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
    const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type);
    if (!isImage && !isVideo) {
      mediaInput.value = '';
      updatePreview(null);
      showStatus('Format non pris en charge. Choisis une image JPG, PNG, WebP, GIF ou une vidéo MP4, WebM, MOV.', true);
      return;
    }
    const maxSize = isVideo ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxSize) {
      mediaInput.value = '';
      updatePreview(null);
      showStatus(isVideo ? 'Cette vidéo dépasse la limite de 25 Mo.' : 'Cette photo dépasse la limite de 8 Mo.', true);
      return;
    }
    updatePreview(file);
    status.textContent = '';
    status.className = 'form-status';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const user = getSharedCurrentUser();
    if (!user) {
      showStatus('Connecte-toi pour publier.', true);
      return;
    }
    const file = mediaInput.files?.[0];
    const title = titleInput.value.trim();
    const text = textInput.value.trim();
    if (!title && !text && !file) {
      showStatus('Ajoute un message, un titre ou un média avant de publier.', true);
      return;
    }

    publishButton.disabled = true;
    publishButton.textContent = 'Publication...';
    let mediaId = '';
    try {
      const post = {
        id: `post-${window.crypto?.randomUUID ? window.crypto.randomUUID() : Date.now()}`,
        author: user.name || user.email || 'Membre CamerEdu',
        authorEmail: user.email || '',
        title,
        text,
        type: typeSelect.value,
        date: new Date().toISOString(),
        likes: 0,
        likedBy: [],
        shares: 0,
        comments: [],
      };
      if (file) {
        mediaId = post.id;
        await saveCommunityMedia(mediaId, file);
        post.mediaId = mediaId;
        post.mediaType = file.type;
        post.mediaName = file.name;
      }
      if (!window.CamerEduSocial) {
        throw new Error('La synchronisation des publications n’est pas disponible.');
      }
      await window.CamerEduSocial.publishPost(user, post);
      form.reset();
      closeComposer();
      renderNewsFeed();
      showSocialNotice('Publication synchronisée avec la communauté CamerEdu. 🎉');
    } catch (error) {
      if (mediaId) {
        try {
          await deleteCommunityMedia(mediaId);
        } catch (cleanupError) {
          console.error('Nettoyage du média temporaire impossible :', cleanupError);
        }
      }
      console.error('Publication impossible :', error);
      showStatus(`La publication n’a pas pu être enregistrée : ${error.message}`, true);
    } finally {
      publishButton.disabled = false;
      publishButton.textContent = 'Publier';
    }
  });
}

function renderFriendRequests() {
  const friendRequestsList = document.getElementById('friendRequestsList');
  const offerList = document.getElementById('offerList');
  if (!friendRequestsList && !offerList) return;
  const requests = getSharedStored(sharedStorageKeys.friendRequests, [
    { id: 'req-1', name: 'Samuel', message: 'Veut rejoindre ton réseau pour parler des filières.' },
    { id: 'req-2', name: 'Amina', message: 'Intéressée par les mêmes universités que toi.' },
  ]);
  const offers = getSharedStored(sharedStorageKeys.offers, [
    { id: 'offer-1', title: 'Offre de stage', message: 'Stage disponible au campus local, à saisir rapidement.' },
  ]);
  if (friendRequestsList) {
    friendRequestsList.innerHTML = requests.map((req) => `
      <article class="friend-card">
        <h3>${req.name}</h3>
        <p>${req.message}</p>
        <div class="post-actions">
          <button class="button primary accept-request" data-id="${req.id}">Accepter</button>
          <button class="button tertiary refuse-request" data-id="${req.id}">Refuser</button>
        </div>
      </article>`).join('');
    friendRequestsList.querySelectorAll('.accept-request').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.id;
        const selected = requests.find((item) => item.id === id);
        if (!selected) return;
        const friends = getSharedStored(sharedStorageKeys.friends, []);
        setSharedStored(sharedStorageKeys.friends, [...friends, selected.name]);
        setSharedStored(sharedStorageKeys.friendRequests, requests.filter((item) => item.id !== id));
        renderFriendRequests();
      });
    });
    friendRequestsList.querySelectorAll('.refuse-request').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.id;
        setSharedStored(sharedStorageKeys.friendRequests, requests.filter((item) => item.id !== id));
        renderFriendRequests();
      });
    });
  }
  if (offerList) {
    offerList.innerHTML = offers.map((offer) => `
      <article class="friend-card">
        <h3>${offer.title}</h3>
        <p>${offer.message}</p>
        <div class="post-actions">
          <button class="button primary accept-offer" data-id="${offer.id}">Accepter</button>
          <button class="button tertiary refuse-offer" data-id="${offer.id}">Refuser</button>
        </div>
      </article>`).join('');
    offerList.querySelectorAll('.accept-offer').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.id;
        setSharedStored(sharedStorageKeys.offers, offers.filter((item) => item.id !== id));
        alert('Offre acceptée !');
        renderFriendRequests();
      });
    });
    offerList.querySelectorAll('.refuse-offer').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.id;
        setSharedStored(sharedStorageKeys.offers, offers.filter((item) => item.id !== id));
        renderFriendRequests();
      });
    });
  }
}

const navToggle = document.getElementById('navToggle');
const siteNav = document.getElementById('siteNav');
const startQuiz = document.getElementById('startQuiz');
const siteSearch = document.getElementById('siteSearch');
const levelFilter = document.getElementById('levelFilter');
const areaFilter = document.getElementById('areaFilter');
const languageFilter = document.getElementById('languageFilter');
const filiereCards = document.querySelectorAll('#filiere .card');
const quizPanel = document.getElementById('quizPanel');
const quizQuestionNumber = document.getElementById('quizQuestionNumber');
const quizQuestion = document.getElementById('quizQuestion');
const quizAnswers = document.getElementById('quizAnswers');
const nextQuizBtn = document.getElementById('nextQuizBtn');
const restartQuizBtn = document.getElementById('restartQuizBtn');
const quizResult = document.getElementById('quizResult');
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');
const newsFeed = document.getElementById('newsFeed');
const homeNewsFeed = document.getElementById('homeNewsFeed');

renderNewsFeed();
renderFriendRequests();

if (typeof isFirebaseConfigured === 'function' && isFirebaseConfigured()) {
  window.FIREBASE_AUTH.onAuthStateChanged((firebaseUser) => {
    if (firebaseUser) {
      const currentUser = syncCurrentUser(firebaseUser);
      if (window.CamerEduAccountData) {
        window.CamerEduAccountData.syncProfile(currentUser).catch((error) => {
          console.error('Synchronisation du profil impossible :', error);
        });
      }
    } else {
      localStorage.removeItem(sharedStorageKeys.currentUser);
    }
    startCommunityFeed(firebaseUser);
  }, (error) => {
    console.error('État de connexion Firebase indisponible :', error);
  });
}

if (navToggle && siteNav) {
  navToggle.addEventListener('click', () => {
    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!expanded));
    siteNav.classList.toggle('show');
    if (!expanded) {
      const first = siteNav.querySelector('a');
      if (first) first.focus();
    } else {
      navToggle.focus();
    }
  });
}

function setupPasswordToggles() {
  document.querySelectorAll('.password-toggle').forEach((button) => {
    const field = button.parentElement?.querySelector('input[type="password"], input[type="text"]');
    if (!field) return;
    button.addEventListener('click', () => {
      const isHidden = field.type === 'password';
      field.type = isHidden ? 'text' : 'password';
      button.textContent = isHidden ? 'Masquer' : 'Afficher';
      field.focus();
    });
  });
}

setupPasswordToggles();
initSettingsPanel();

function initSettingsPanel() {
  const settingsButton = document.getElementById('settingsOpen');
  if (settingsButton) {
    settingsButton.textContent = '💬';
    settingsButton.setAttribute('aria-label', 'Ouvrir la causerie avec EducIA');
    settingsButton.title = 'Discuter avec EducIA';
  }
  const overlay = document.createElement('div');
  overlay.className = 'settings-panel-overlay hidden';
  overlay.id = 'settingsOverlay';
  overlay.innerHTML = `
    <div class="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settingsPanelTitle">
      <div class="settings-panel-header">
        <div>
          <h3 id="settingsPanelTitle">💬 Causerie avec EducIA</h3>
          <p class="small-muted">Des repères d’orientation, à ton rythme.</p>
        </div>
        <div class="assistant-header-actions">
          <button type="button" class="button tertiary assistant-export" aria-label="Télécharger la discussion">⬇️</button>
          <button type="button" class="button tertiary assistant-clear" aria-label="Effacer la discussion">🗑️</button>
          <button type="button" class="button tertiary settings-close" aria-label="Fermer">✕</button>
        </div>
      </div>
      <div class="settings-panel-body">
        <div class="settings-section active" id="assistantSection">
          <p class="assistant-privacy-note">Mode guidé local gratuit : tes questions, ton historique et les informations de personnalisation restent dans ce navigateur. Aucun message n’est envoyé à OpenAI.</p>
          <div class="assistant-suggestions" aria-label="Questions suggérées">
            <button type="button" class="button tertiary" data-prompt="Je ne sais pas quelle filière choisir">🧭 M’aider à choisir</button>
            <button type="button" class="button tertiary" data-prompt="J’aime les sciences et les mathématiques, quelles pistes explorer ?">🔬 Explorer des filières</button>
            <button type="button" class="button tertiary" data-prompt="Comment fonctionne le quiz d’orientation ?">📝 Comprendre le quiz</button>
          </div>
          <div class="assistant-messages" id="assistantMessages" aria-live="polite" aria-label="Discussion avec EducIA"></div>
          <p class="assistant-typing hidden" id="assistantTyping" role="status">EducIA prépare une réponse…</p>
          <div class="assistant-input-row">
            <input id="assistantInput" type="text" maxlength="500" autocomplete="off" placeholder="Écris ta question..." aria-label="Ton message à EducIA" />
            <button id="assistantSend" class="button primary" type="button">Envoyer</button>
          </div>
          <p class="assistant-disclaimer">EducIA donne des pistes de réflexion, pas une décision définitive. Vérifie les conditions auprès des établissements concernés.</p>
        </div>
        <div class="settings-section" id="profileSection">
          <p>Complète ton profil pour recevoir des conseils personnalisés.</p>
          <div class="profile-complete-view">
            <h4>Accès direct au profil</h4>
            <p>Ton profil te permet de suivre ta progression, publier des conseils et recevoir des recommandations.</p>
            <div class="settings-actions">
              <button id="openProfilePage" class="button secondary">Compléter le profil</button>
              <button id="openDashboardPage" class="button secondary">Aller au tableau de bord</button>
              <button id="openSettingsPage" class="button secondary">Page Paramètres</button>
              <button id="showAssistant" class="button tertiary">Poser une question</button>
            </div>
          </div>
        </div>
      </div>
      <div class="settings-panel-footer">
        <button id="helpSectionButton" type="button" class="button tertiary">Aide</button>
        <button id="profileSectionButton" type="button" class="button secondary">Compléter le profil</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const assistantInput = overlay.querySelector('#assistantInput');
  const assistantSend = overlay.querySelector('#assistantSend');
  const assistantMessages = overlay.querySelector('#assistantMessages');
  const assistantTyping = overlay.querySelector('#assistantTyping');
  const assistantSection = overlay.querySelector('#assistantSection');
  const profileSection = overlay.querySelector('#profileSection');
  const closeButton = overlay.querySelector('.settings-close');
  const clearChatButton = overlay.querySelector('.assistant-clear');
  const exportChatButton = overlay.querySelector('.assistant-export');
  const helpSectionButton = overlay.querySelector('#helpSectionButton');
  const profileSectionButton = overlay.querySelector('#profileSectionButton');
  const openProfilePage = overlay.querySelector('#openProfilePage');
  const openSettingsPage = overlay.querySelector('#openSettingsPage');
  const showAssistant = overlay.querySelector('#showAssistant');
  const CHAT_STORAGE_KEY = 'camereduEducIAChat';
  const MAX_CHAT_MESSAGES = 80;
  const chatUser = typeof getSharedCurrentUser === 'function' ? getSharedCurrentUser() : null;
  const chatStorageKey = chatUser?.email
    ? `${CHAT_STORAGE_KEY}:${encodeURIComponent(chatUser.email.toLowerCase())}`
    : `${CHAT_STORAGE_KEY}:guest`;
  let conversationHistory = loadConversation();

  function openPanel() {
    overlay.classList.remove('hidden');
    document.body.classList.add('no-scroll');
    assistantInput?.focus();
  }

  function closePanel() {
    overlay.classList.add('hidden');
    document.body.classList.remove('no-scroll');
  }

  function switchSection(section) {
    if (section === 'assistant') {
      assistantSection.classList.add('active');
      profileSection.classList.remove('active');
      assistantInput?.focus();
    } else {
      assistantSection.classList.remove('active');
      profileSection.classList.add('active');
    }
  }

  function loadConversation() {
    try {
      const saved = JSON.parse(localStorage.getItem(chatStorageKey) || '[]');
      return Array.isArray(saved)
        ? saved.filter((item) => item && ['user', 'bot'].includes(item.role) && typeof item.text === 'string').slice(-MAX_CHAT_MESSAGES)
        : [];
    } catch (error) {
      console.error('Impossible de lire la discussion EducIA :', error);
      return [];
    }
  }

  function saveConversation() {
    try {
      localStorage.setItem(chatStorageKey, JSON.stringify(conversationHistory.slice(-MAX_CHAT_MESSAGES)));
    } catch (error) {
      console.error('Impossible d’enregistrer la discussion EducIA :', error);
      if (assistantTyping) {
        assistantTyping.textContent = 'La discussion ne peut pas être enregistrée dans ce navigateur.';
        assistantTyping.classList.remove('hidden');
      }
    }
  }

  function renderAssistantMessage(message, isUser = false) {
    if (!assistantMessages) return;
    const item = document.createElement('div');
    item.className = `assistant-message ${isUser ? 'user' : 'bot'}`;
    item.textContent = isUser ? message : `EducIA : ${message}`;
    assistantMessages.appendChild(item);
    assistantMessages.scrollTop = assistantMessages.scrollHeight;
  }

  function addAssistantMessage(message, role = 'bot') {
    const entry = { role, text: message, date: new Date().toISOString() };
    conversationHistory.push(entry);
    conversationHistory = conversationHistory.slice(-MAX_CHAT_MESSAGES);
    saveConversation();
    renderAssistantMessage(entry.text, role === 'user');
  }

  function normalizeAssistantText(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function detectInterest(text) {
    const areas = [
      {
        id: 'numerique',
        terms: ['informatique', 'programmation', 'programmer', 'code', 'logiciel', 'numerique', 'cybersecurite', 'data', 'ordinateur'],
        label: 'le numérique et la résolution de problèmes',
        paths: 'génie logiciel, informatique, réseaux ou analyse de données',
        question: 'Préfères-tu créer des applications, comprendre les réseaux ou analyser des données ?',
      },
      {
        id: 'sante',
        terms: ['medecine', 'sante', 'soigner', 'pharmacie', 'infirmier', 'biologie medicale', 'patient'],
        label: 'la santé et l’accompagnement des personnes',
        paths: 'médecine, pharmacie, soins infirmiers ou sciences biomédicales',
        question: 'Es-tu surtout attiré par les soins, la biologie ou la recherche en santé ?',
      },
      {
        id: 'ingenierie',
        terms: ['ingenierie', 'ingenieur', 'construction', 'batiment', 'mecanique', 'electronique', 'technologie'],
        label: 'la conception et les solutions techniques',
        paths: 'génie civil, génie mécanique, électronique ou formations technologiques',
        question: 'Aimes-tu davantage construire, réparer ou concevoir des systèmes ?',
      },
      {
        id: 'sciences',
        terms: ['mathematique', 'maths', 'physique', 'chimie', 'sciences', 'recherche', 'laboratoire'],
        label: 'les sciences et le raisonnement analytique',
        paths: 'sciences expérimentales, physique, chimie ou domaines d’ingénierie',
        question: 'Quelles matières scientifiques préfères-tu et dans lesquelles te sens-tu le plus à l’aise ?',
      },
      {
        id: 'gestion',
        terms: ['gestion', 'commerce', 'entreprise', 'economie', 'comptabilite', 'marketing', 'finance', 'business'],
        label: 'l’économie, les organisations et les projets',
        paths: 'gestion, comptabilité, commerce, économie ou marketing',
        question: 'Te vois-tu plutôt organiser une activité, analyser des chiffres ou vendre un produit ?',
      },
      {
        id: 'droit',
        terms: ['droit', 'justice', 'avocat', 'loi', 'juridique', 'politique', 'administration'],
        label: 'les règles, la justice et la vie publique',
        paths: 'droit, sciences politiques ou administration publique',
        question: 'Les questions de justice, de débat ou de service public t’intéressent-elles le plus ?',
      },
      {
        id: 'communication',
        terms: ['communication', 'journalisme', 'ecriture', 'langue', 'litterature', 'media', 'parler'],
        label: 'les langues, l’expression et la communication',
        paths: 'communication, journalisme, lettres ou métiers des médias',
        question: 'Préfères-tu écrire, prendre la parole ou créer des contenus visuels ?',
      },
      {
        id: 'creation',
        terms: ['art', 'dessin', 'design', 'creatif', 'creation', 'musique', 'architecture'],
        label: 'la création et la conception visuelle',
        paths: 'arts, design, architecture ou communication visuelle',
        question: 'Aimes-tu surtout dessiner, concevoir des espaces ou créer des contenus ?',
      },
      {
        id: 'agriculture',
        terms: ['agriculture', 'agronomie', 'environnement', 'nature', 'elevage', 'foret'],
        label: 'l’agriculture, le vivant et l’environnement',
        paths: 'agronomie, sciences de la vie, environnement ou métiers agricoles',
        question: 'Es-tu davantage intéressé par les cultures, les animaux ou la protection de l’environnement ?',
      },
    ];
    return areas.find((area) => area.terms.some((term) => text.includes(term))) || null;
  }

  function getAssistantReply(question) {
    const text = normalizeAssistantText(question.trim());
    const siteSettings = getSiteSettings();
    const isEnglish = siteSettings.language === 'en';

    if (!text) {
      return isEnglish ? 'Write your question, for example “How do I complete my profile?”' : 'Écris ta question, par exemple “Comment compléter mon profil ?”.';
    }

    if (isEnglish) {
      return 'EducIA currently provides guidance in French. Please switch the site language to French for orientation support.';
    }

    const user = siteSettings.allowPersonalization && typeof getSharedCurrentUser === 'function'
      ? getSharedCurrentUser()
      : null;
    const todayResult = user?.email && typeof getTodayQuizResult === 'function'
      ? getTodayQuizResult(user.email)
      : null;
    const previousUserMessage = [...conversationHistory.slice(0, -1)].reverse().find((item) => item.role === 'user')?.text || '';
    const interest = detectInterest(text) || detectInterest(normalizeAssistantText(previousUserMessage));

    if (/^(bonjour|bonsoir|salut|hello|coucou|hey)\b/.test(text)) {
      return `Bonjour${user?.name ? ` ${user.name}` : ''} ! 😊 Dis-moi ce qui t’intéresse, les matières que tu aimes ou ce qui te préoccupe. On va explorer des pistes ensemble.`;
    }

    if (text.includes('merci')) {
      return 'Avec plaisir 😊 Tu peux me parler de tes matières préférées, de tes résultats ou d’une filière que tu veux mieux connaître.';
    }

    if (text.includes('profil') || text.includes('compte')) {
      return 'Pour compléter ton profil, ouvre « Mon profil » depuis le menu ou le tableau de bord. Ajoute ta classe, tes matières fortes et tes centres d’intérêt : ces éléments aident à réfléchir à ton orientation. 🔎';
    }

    if (text.includes('parametre') || text.includes('theme') || text.includes('notification') || text.includes('confidentialite')) {
      return 'Dans ⚙️ Paramètres, tu peux choisir le thème, la langue, les notifications, l’usage du profil pour les recommandations et les options d’accessibilité. La discussion reste enregistrée dans ce navigateur jusqu’à ce que tu l’effaces.';
    }

    if (text.includes('aide') || text.includes('site') || text.includes('fonctionne')) {
      return 'Je peux t’aider à explorer les filières, réfléchir à partir de tes matières préférées, comprendre le quiz et préparer les prochaines étapes. Tu peux aussi utiliser les raccourcis au-dessus de la discussion. ✨';
    }

    if (text.includes('quiz') || text.includes('test') || text.includes('resultat') || text.includes('score')) {
      if (todayResult) {
        return `Ton dernier résultat de quiz indique « ${todayResult.primary} » comme piste principale${todayResult.summary ? `, avec des points forts en ${todayResult.summary}` : ''}. C’est un point de départ, pas une décision définitive. Tu peux refaire le quiz et comparer ce résultat à tes intérêts. 📝`;
      }
      return 'Le quiz d’orientation comporte 15 questions sur tes intérêts et tes préférences. À la fin, il propose une piste à explorer ; il ne remplace ni tes recherches ni un échange avec un conseiller. Tu peux le démarrer avec le bouton « Lancer le quiz EducIA ». 🎯';
    }

    if (text.includes('debouche') || text.includes('emploi') || text.includes('salaire') || text.includes('recrute')) {
      return interest
        ? `Pour ${interest.paths}, les débouchés varient selon le diplôme, l’expérience et les besoins locaux. Compare les programmes, les stages et les métiers proposés par plusieurs établissements, puis vérifie leurs informations officielles. Quelle formation précise veux-tu examiner ?`
        : 'Les débouchés dépendent du diplôme, de l’expérience et du marché local. Donne-moi le nom d’une filière ou d’un domaine et je t’aiderai à préparer une comparaison des formations, stages et métiers possibles.';
    }

    if (text.includes('stress') || text.includes('peur') || text.includes('perdu') || text.includes('decourage') || text.includes('pression')) {
      return 'C’est normal d’hésiter : une orientation se construit en plusieurs étapes. Commence par noter trois matières que tu apprécies, deux activités qui te motivent et les contraintes importantes pour toi. Ensuite, on pourra comparer quelques parcours sans chercher une réponse parfaite tout de suite. 🌱';
    }

    if (text.includes('comparer') || text.includes('difference') || text.includes('entre ') || text.includes('ou bien')) {
      return 'Pour comparer deux filières, regarde les matières étudiées, les compétences demandées, la durée et le coût de la formation, les établissements accessibles et les métiers possibles. Écris les deux filières qui t’intéressent et ton niveau, et je t’aiderai à établir une comparaison.';
    }

    if (text.includes('plan') || text.includes('preparer') || text.includes('commencer') || text.includes('prochaine etape')) {
      return `Voici une première démarche : 1) note tes matières fortes et tes intérêts ; 2) choisis deux ou trois filières à explorer ; 3) compare leurs programmes et conditions d’admission ; 4) vérifie les informations auprès des établissements. ${user?.['class'] || user?.class ? `Tu es en ${user['class'] || user.class} : garde ce niveau en tête pour cibler les prochaines démarches.` : 'Indique-moi ta classe pour adapter les prochaines étapes.'}`;
    }

    if (interest) {
      return `Tu évoques ${interest.label} 😊 Des pistes à explorer : ${interest.paths}. Ces domaines regroupent des formations différentes, donc vérifie les matières, les conditions d’admission et les établissements disponibles. ${todayResult ? `Ton quiz suggère aussi « ${todayResult.primary} » : compare cette piste avec tes intérêts plutôt que de la considérer comme un verdict. ` : ''}${interest.question}`;
    }

    if (text.includes('orientation') || text.includes('filiere') || text.includes('choisir') || text.includes('recommandation') || text.includes('conseil')) {
      if (todayResult) {
        return `Ton quiz propose « ${todayResult.primary} » comme piste${todayResult.summary ? ` (points forts : ${todayResult.summary})` : ''}. Pour affiner, dis-moi les matières que tu préfères et ce que tu aimerais faire plus tard.`;
      }
      return `On peut commencer par tes intérêts 😊 ${user?.['class'] || user?.class ? `Je vois que tu es en ${user['class'] || user.class}. ` : ''}Quelles matières aimes-tu le plus, et préfères-tu travailler avec des personnes, des idées, des chiffres ou des outils techniques ? Le quiz de 15 questions peut aussi t’aider à clarifier tes préférences.`;
    }

    return 'Je veux bien t’aider 😊 Pour te répondre utilement, dis-moi ta classe, les matières ou activités que tu apprécies, et ce que tu aimerais faire après tes études. Tu peux aussi poser une question précise sur une filière, le quiz ou le site.';
  }

  if (assistantMessages) {
    if (conversationHistory.length) {
      conversationHistory.forEach((entry) => renderAssistantMessage(entry.text, entry.role === 'user'));
    } else {
      addAssistantMessage('Salut ! Je suis EducIA en mode guidé local. Je peux t’aider à explorer les filières et réfléchir à ton projet sans envoyer tes questions à un service externe. Quelles matières ou activités t’intéressent ? 😊');
    }
  }

  settingsButton?.addEventListener('click', openPanel);
  document.querySelectorAll('#settingsChatOpen, #settingsChatOpenCard').forEach((button) => {
    button.addEventListener('click', openPanel);
  });

  closeButton?.addEventListener('click', closePanel);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePanel();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.classList.contains('hidden')) closePanel();
  });

  function sendAssistantMessage(question) {
    const text = question.trim();
    if (!text || assistantSend?.disabled) return;
    addAssistantMessage(text, 'user');
    assistantInput.value = '';
    assistantSend.disabled = true;
    assistantTyping?.classList.remove('hidden');
    assistantTyping?.scrollIntoView({ block: 'nearest' });
    try {
      const reply = getAssistantReply(text);
      if (typeof reply !== 'string' || !reply.trim()) throw new Error('EducIA n’a pas généré de réponse guidée.');
      addAssistantMessage(reply.trim());
    } catch (error) {
      console.error('La réponse guidée EducIA est indisponible :', error);
      if (assistantMessages) {
        const item = document.createElement('div');
        item.className = 'assistant-message bot';
        item.textContent = 'EducIA : Je n’ai pas pu préparer une réponse. Réessaie avec une question plus courte.';
        assistantMessages.appendChild(item);
        assistantMessages.scrollTop = assistantMessages.scrollHeight;
      }
    } finally {
      assistantTyping?.classList.add('hidden');
      assistantSend.disabled = false;
      assistantInput?.focus();
    }
  }

  assistantSend?.addEventListener('click', () => {
    const question = assistantInput?.value || '';
    sendAssistantMessage(question);
  });

  assistantInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      sendAssistantMessage(assistantInput.value);
    }
  });

  overlay.querySelectorAll('[data-prompt]').forEach((button) => {
    button.addEventListener('click', () => sendAssistantMessage(button.dataset.prompt || ''));
  });

  clearChatButton?.addEventListener('click', () => {
    if (!window.confirm('Effacer définitivement cette discussion de ce navigateur ?')) return;
    conversationHistory = [];
    assistantMessages.replaceChildren();
    try {
      localStorage.removeItem(chatStorageKey);
      addAssistantMessage('Discussion effacée. Bonjour ! Par quoi veux-tu commencer ? 😊');
    } catch (error) {
      console.error('Impossible d’effacer la discussion EducIA :', error);
      addAssistantMessage('La discussion n’a pas pu être effacée. Vérifie les paramètres de stockage de ton navigateur.');
    }
  });

  exportChatButton?.addEventListener('click', () => {
    const transcript = conversationHistory.map((entry) => {
      const speaker = entry.role === 'user' ? 'Moi' : 'EducIA';
      return `${speaker} : ${entry.text}`;
    }).join('\n\n');
    const file = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `discussion-educia-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  helpSectionButton?.addEventListener('click', () => {
    switchSection('assistant');
  });

  profileSectionButton?.addEventListener('click', () => {
    switchSection('profile');
  });

  openProfilePage?.addEventListener('click', () => {
    if (window.location.pathname.endsWith('profile.html')) {
      const profileForm = document.getElementById('profileForm');
      profileForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      closePanel();
      return;
    }
    window.location.href = 'profile.html?complete=1';
  });

  const openDashboardPage = overlay.querySelector('#openDashboardPage');
  openDashboardPage?.addEventListener('click', () => {
    window.location.href = 'dashboard.html';
  });

  openSettingsPage?.addEventListener('click', () => {
    window.location.href = 'settings.html';
  });

  showAssistant?.addEventListener('click', () => {
    switchSection('assistant');
  });
}

function updateSearchResults() {
  const query = siteSearch ? siteSearch.value.trim().toLowerCase() : '';
  const searchItems = Array.from(document.querySelectorAll('.card, .feature, .orientation-item, .quiz-card, .news-item, .contact-card, .hero-content'));
  let visibleCount = 0;

  searchItems.forEach((item) => {
    const text = item.textContent.toLowerCase();
    const matches = query === '' || text.includes(query);
    item.style.display = matches ? 'block' : 'none';
    if (matches) visibleCount += 1;
  });

  const sections = Array.from(document.querySelectorAll('.section, .hero'));
  sections.forEach((section) => {
    const sectionText = section.textContent.toLowerCase();
    const sectionMatches = query === '' || sectionText.includes(query);
    const childItems = Array.from(section.querySelectorAll('.card, .feature, .orientation-item, .quiz-card, .news-item, .contact-card, .hero-content'));
    const hasVisibleChild = childItems.some((child) => child.style.display !== 'none');
    section.style.display = sectionMatches || hasVisibleChild ? 'block' : 'none';
  });
}

if (siteSearch) {
  siteSearch.addEventListener('input', updateSearchResults);
}

function filterFiliere() {
  if (!levelFilter || !areaFilter || !languageFilter) return;
  const level = levelFilter.value;
  const area = areaFilter.value;
  const language = languageFilter.value;

  filiereCards.forEach((card) => {
    const cardLevel = card.dataset.level || 'all';
    const cardArea = card.dataset.area || 'all';
    const cardLanguage = card.dataset.lang || 'all';
    const showLevel = level === 'all' || cardLevel === level;
    const showArea = area === 'all' || cardArea === area;
    const showLanguage = language === 'all' || cardLanguage === language;
    card.style.display = showLevel && showArea && showLanguage ? 'block' : 'none';
  });
}

if (levelFilter) levelFilter.addEventListener('change', filterFiliere);
if (areaFilter) areaFilter.addEventListener('change', filterFiliere);
if (languageFilter) languageFilter.addEventListener('change', filterFiliere);
filterFiliere();

const heroPhrases = [
  'Ressources gratuites pour réussir le BAC.',
  'Orientation claire pour ton avenir au Cameroun.',
  'Découvre les filières et les universités qui te correspondent.'
];
let heroPhraseIndex = 0;
let heroAnimationTimer = null;

function startHeroAnimation() {
  const heroParagraph = document.querySelector('.hero p');
  if (!heroParagraph) return;
  heroParagraph.textContent = heroPhrases[heroPhraseIndex];
  heroAnimationTimer = window.setInterval(() => {
    heroPhraseIndex = (heroPhraseIndex + 1) % heroPhrases.length;
    heroParagraph.classList.add('fade-out');
    setTimeout(() => {
      heroParagraph.textContent = heroPhrases[heroPhraseIndex];
      heroParagraph.classList.remove('fade-out');
    }, 400);
  }, 5000);
}

const quizQuestions = [
  {
    question: 'Quelles matières te motivent le plus ?',
    answers: [
      { text: 'Maths, Physique et Chimie', scores: { math: 2, science: 2, engineering: 1, practical: 1 } },
      { text: 'Biologie, Santé et SVT', scores: { biology: 2, health: 2, research: 1 } },
      { text: 'Économie, Droit et Gestion', scores: { business: 2, law: 2, people: 1 } },
      { text: 'Informatique, code et numérique', scores: { computer: 2, engineering: 1, digital: 2 } },
    ],
  },
  {
    question: 'Quel type de travail t’attire le plus ?',
    answers: [
      { text: 'Résoudre des problèmes et faire des calculs', scores: { math: 2, engineering: 1, research: 1 } },
      { text: 'Aider les autres et travailler en santé', scores: { health: 2, people: 2, service: 1 } },
      { text: 'Créer, dessiner ou imaginer des projets', scores: { creative: 2, architecture: 1, communication: 1 } },
      { text: 'Diriger, organiser ou gérer une équipe', scores: { business: 2, management: 2, communication: 1 } },
    ],
  },
  {
    question: 'Dans quel environnement préfères-tu apprendre ?',
    answers: [
      { text: 'En laboratoire et sur le terrain', scores: { science: 2, engineering: 1, practical: 1 } },
      { text: 'Devant un écran et avec des logiciels', scores: { computer: 2, digital: 2, engineering: 1 } },
      { text: 'En salle de classe, lecture et théorie', scores: { law: 2, business: 1, communication: 1 } },
      { text: 'En studio, avec des projets créatifs', scores: { creative: 2, architecture: 1, communication: 1 } },
    ],
  },
  {
    question: 'Quel objectif de carrière te parle le plus ?',
    answers: [
      { text: 'Soigner et travailler en santé', scores: { health: 3, biology: 1, service: 1 } },
      { text: 'Créer des applications et des services numériques', scores: { computer: 3, digital: 1, engineering: 1 } },
      { text: 'Conseiller, gérer ou défendre des personnes', scores: { law: 2, business: 2, communication: 1 } },
      { text: 'Imaginer des espaces, bâtiments ou objets', scores: { architecture: 3, practical: 1, creative: 1 } },
    ],
  },
  {
    question: 'Quelle qualité te décrit le mieux ?',
    answers: [
      { text: 'Très logique et rigoureux', scores: { math: 2, engineering: 2, research: 1 } },
      { text: 'Curieux des gens et de la communication', scores: { people: 2, communication: 2, business: 1 } },
      { text: 'Créatif et visuel', scores: { creative: 2, architecture: 1, digital: 1 } },
      { text: 'Pratique, manuel et orienté solutions', scores: { practical: 2, engineering: 2, service: 1 } },
    ],
  },
  {
    question: 'Quelle ambiance de travail te convient le mieux ?',
    answers: [
      { text: 'Calme, concentré et analytique', scores: { research: 2, science: 1, computer: 1 } },
      { text: 'Dynamique, en équipe et avec des clients', scores: { people: 2, business: 2, communication: 1 } },
      { text: 'Technique, terrain et concret', scores: { engineering: 2, practical: 2, architecture: 1 } },
      { text: 'Créatif, imaginatif et artistique', scores: { creative: 2, digital: 1, architecture: 1 } },
    ],
  },
  {
    question: 'Tu préfères travailler avec :',
    answers: [
      { text: 'Chiffres, formules et modèles', scores: { math: 2, science: 1, engineering: 1 } },
      { text: 'Règles, lois et politiques', scores: { law: 2, business: 1, communication: 1 } },
      { text: 'Machines, outils et prototypes', scores: { engineering: 2, practical: 2, architecture: 1 } },
      { text: 'Ordinateurs, données et programmation', scores: { computer: 3, digital: 2 } },
    ],
  },
  {
    question: 'Quel type de projet te motive le plus ?',
    answers: [
      { text: 'Développer un produit utile pour la société', scores: { service: 2, health: 1, business: 1 } },
      { text: 'Créer une entreprise ou un service', scores: { business: 3, management: 1, communication: 1 } },
      { text: 'Réparer, construire ou améliorer un système', scores: { engineering: 2, practical: 2, research: 1 } },
      { text: 'Concevoir une expérience visuelle ou sensorielle', scores: { creative: 2, architecture: 1, communication: 1 } },
    ],
  },
  {
    question: 'Quel domaine t’intéresse le plus pour l’après-bac ?',
    answers: [
      { text: 'Médecine, pharmacie, santé publique', scores: { health: 3, biology: 1, research: 1 } },
      { text: 'Informatique, data et cybersécurité', scores: { computer: 3, digital: 2, engineering: 1 } },
      { text: 'Sciences économiques, business ou gestion', scores: { business: 3, law: 1, communication: 1 } },
      { text: 'Architecture, design ou construction', scores: { architecture: 3, practical: 1, creative: 1 } },
    ],
  },
  {
    question: 'Quelle phrase décrit le mieux ton approche de l’apprentissage ?',
    answers: [
      { text: 'J’apprends en expérimentant et en testant', scores: { practical: 2, engineering: 1, research: 1 } },
      { text: 'J’aime comprendre et expliquer des concepts', scores: { communication: 2, law: 1, people: 1 } },
      { text: 'Je préfère les défis logiques et techniques', scores: { math: 2, computer: 2, engineering: 1 } },
      { text: 'J’apprécie les idées créatives et visuelles', scores: { creative: 2, architecture: 1, digital: 1 } },
    ],
  },
  {
    question: 'Quel impact veux-tu avoir avec ta future filière ?',
    answers: [
      { text: 'Améliorer la santé et le bien-être', scores: { health: 2, service: 1, biology: 1 } },
      { text: 'Créer des services numériques innovants', scores: { computer: 2, digital: 2, engineering: 1 } },
      { text: 'Soutenir l’économie et les organisations', scores: { business: 2, management: 1, communication: 1 } },
      { text: 'Changer le monde avec de l’architecture ou du design', scores: { architecture: 2, creative: 2, practical: 1 } },
    ],
  },
  {
    question: 'Quel format de travail te convient le mieux ?',
    answers: [
      { text: 'Travail indépendant, recherche et réflexion', scores: { research: 2, science: 1, law: 1 } },
      { text: 'Travail en équipe avec des interactions', scores: { people: 2, communication: 2, business: 1 } },
      { text: 'Projets concrets et livrables', scores: { engineering: 2, practical: 2, architecture: 1 } },
      { text: 'Création digitale et multimédia', scores: { digital: 2, creative: 2, computer: 1 } },
    ],
  },
  {
    question: 'Si tu devais choisir un projet scolaire, ce serait :',
    answers: [
      { text: 'Un exposé sur une découverte scientifique', scores: { research: 2, science: 1, health: 1 } },
      { text: 'Une application ou un site web fonctionnel', scores: { computer: 3, digital: 1, engineering: 1 } },
      { text: 'Un dossier sur une loi ou une politique', scores: { law: 2, communication: 1, business: 1 } },
      { text: 'Une maquette ou une œuvre visuelle', scores: { architecture: 2, creative: 2, practical: 1 } },
    ],
  },
  {
    question: 'Quelle ressource utilises-tu le plus pour apprendre ?',
    answers: [
      { text: 'Manuels et démonstrations scientifiques', scores: { science: 2, research: 1, math: 1 } },
      { text: 'Tutoriels numériques et vidéos', scores: { digital: 2, computer: 1, creative: 1 } },
      { text: 'Cas pratiques et simulations', scores: { engineering: 2, practical: 2, research: 1 } },
      { text: 'Discussions, débats et présentations', scores: { communication: 2, people: 1, law: 1 } },
    ],
  },
  {
    question: 'Quelle phrase correspond le mieux à ton style ? ',
    answers: [
      { text: 'Je veux comprendre comment les choses fonctionnent', scores: { research: 2, engineering: 1, science: 1 } },
      { text: 'Je veux construire quelque chose de concret', scores: { practical: 2, engineering: 2, architecture: 1 } },
      { text: 'Je veux créer un service utile pour les autres', scores: { service: 2, business: 1, people: 1 } },
      { text: 'Je veux innover avec du numérique et de la créativité', scores: { digital: 2, computer: 1, creative: 1 } },
    ],
  },
  {
    question: 'Quel mot résume le mieux ta vision ?',
    answers: [
      { text: 'Soin', scores: { health: 2, service: 1, biology: 1 } },
      { text: 'Technologie', scores: { computer: 2, digital: 1, engineering: 1 } },
      { text: 'Justice', scores: { law: 2, communication: 1, business: 1 } },
      { text: 'Création', scores: { creative: 2, architecture: 1, practical: 1 } },
    ],
  },
];

let quizState = { current: 0, selected: null, profile: { math: 0, science: 0, engineering: 0, biology: 0, health: 0, law: 0, business: 0, computer: 0, creative: 0, architecture: 0, digital: 0, practical: 0, people: 0, research: 0, service: 0, communication: 0, management: 0 } };

function mergeScores(scores) {
  Object.keys(scores).forEach((key) => {
    quizState.profile[key] = (quizState.profile[key] || 0) + scores[key];
  });
}

function getTopCategory() {
  return Object.entries(quizState.profile)
    .sort((a, b) => b[1] - a[1])
    .filter(([, value]) => value > 0)
    .map(([key]) => key);
}

function getLabel(key) {
  const labels = {
    math: 'Mathématiques',
    science: 'Sciences expérimentales',
    engineering: 'Génie',
    biology: 'Biologie',
    health: 'Santé',
    law: 'Droit',
    business: 'Gestion & économie',
    computer: 'Informatique',
    creative: 'Créativité',
    architecture: 'Architecture / Topographie',
    digital: 'Numérique',
    practical: 'Pratique',
    people: 'Relationnel',
    research: 'Recherche',
    service: 'Service',
    communication: 'Communication',
    management: 'Management',
  };
  return labels[key] || key;
}

const QUIZ_RESULTS_KEY = 'camereduDailyQuizResults';

function getStoredQuizResults() {
  const raw = localStorage.getItem(QUIZ_RESULTS_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveDailyQuizResult(email, result) {
  if (!email) return;
  const all = getStoredQuizResults();
  all[email] = all[email] || [];
  all[email].push(result);
  localStorage.setItem(QUIZ_RESULTS_KEY, JSON.stringify(all));
}

function getTodayQuizResult(email) {
  if (!email) return null;
  const all = getStoredQuizResults();
  const today = new Date().toISOString().slice(0, 10);
  return (all[email] || []).reverse().find((item) => item.date && item.date.startsWith(today)) || null;
}

const SITE_SETTINGS_KEY = 'camereduSiteSettings';

function getSiteSettings() {
  const defaults = {
    allowPersonalization: true,
    language: 'fr',
    allowNotifications: true,
    learningMode: true,
    largerText: false,
    reduceMotion: false,
  };
  const raw = localStorage.getItem(SITE_SETTINGS_KEY);
  if (!raw) return defaults;
  try {
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

function saveSiteSettings(settings) {
  localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(settings));
}

function applyAccessibilitySettings(settings) {
  document.body.classList.toggle('larger-text', Boolean(settings.largerText));
  document.body.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
}

function applySiteLanguage(language) {
  const selectedLanguage = language === 'en' ? 'en' : 'fr';
  document.documentElement.lang = selectedLanguage;
  document.body.dataset.lang = selectedLanguage;

  const titleMap = {
    fr: 'Paramètres — CamerEdu',
    en: 'Settings — CamerEdu',
  };

  if (document.title && document.location.pathname.endsWith('settings.html')) {
    document.title = titleMap[selectedLanguage];
  }

  const textMap = {
    settingsPageTitle: {
      fr: 'Paramètres CamerEdu & EducIA',
      en: 'CamerEdu & EducIA Settings',
    },
    settingsPageDescription: {
      fr: 'Personnalise ton expérience et choisis comment EducIA utilise ton profil et ton quiz pour t’orienter.',
      en: 'Customize your experience and choose how EducIA uses your profile and quiz to guide your orientation.',
    },
    settingsHeroQuiz: {
      fr: 'Lancer le quiz EducIA',
      en: 'Launch EducIA quiz',
    },
    settingsHeroProfile: {
      fr: 'Mon profil',
      en: 'My profile',
    },
    settingsHeroAdvice: {
      fr: 'Voir les conseils',
      en: 'View advice',
    },
  };

  Object.entries(textMap).forEach(([id, labels]) => {
    const node = document.getElementById(id);
    if (node) {
      node.textContent = labels[selectedLanguage];
    }
  });

  const statusText = document.getElementById('settingsStatus');
  if (statusText && statusText.dataset.langMessage) {
    statusText.textContent = statusText.dataset.langMessage;
  }
}

function showEducIAToast(message, messageEn) {
  const settings = getSiteSettings();
  if (!settings.allowNotifications) return;

  let toast = document.getElementById('educiaToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'educiaToast';
    toast.className = 'educia-toast';
    document.body.appendChild(toast);
  }

  const finalMessage = settings.language === 'en' ? (messageEn || message) : message;
  toast.textContent = finalMessage;
  toast.classList.add('show');

  window.clearTimeout(toast.hideTimer);
  toast.hideTimer = window.setTimeout(() => {
    toast.classList.remove('show');
  }, 4200);
}

function initializeSettingsPage() {
  const page = document.getElementById('settingsPage');
  if (!page) return;

  const themeRadios = document.querySelectorAll('input[name="siteTheme"]');
  const languageSelect = document.getElementById('siteLanguage');
  const personalizationToggle = document.getElementById('sitePersonalization');
  const notificationsToggle = document.getElementById('siteNotifications');
  const learningModeToggle = document.getElementById('siteLearningMode');
  const largerTextToggle = document.getElementById('siteLargerText');
  const reduceMotionToggle = document.getElementById('siteReduceMotion');
  const statusText = document.getElementById('settingsStatus');
  const settings = getSiteSettings();
  const currentTheme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  applyAccessibilitySettings(settings);

  themeRadios.forEach((radio) => {
    radio.checked = radio.value === currentTheme;
    radio.addEventListener('change', () => {
      localStorage.setItem('theme', radio.value);
      window.location.reload();
    });
  });

  if (languageSelect) {
    languageSelect.value = settings.language || 'fr';
    languageSelect.addEventListener('change', () => {
      settings.language = languageSelect.value;
      saveSiteSettings(settings);
      applySiteLanguage(settings.language);
      if (statusText) {
        statusText.textContent = settings.language === 'en'
          ? `Site language set to ${languageSelect.selectedOptions[0].textContent}.`
          : `Langue du site définie sur ${languageSelect.selectedOptions[0].textContent}.`;
      }
    });
  }

  if (personalizationToggle) {
    personalizationToggle.checked = settings.allowPersonalization;
    personalizationToggle.addEventListener('change', () => {
      settings.allowPersonalization = personalizationToggle.checked;
      saveSiteSettings(settings);
      updateSettingsStatus(statusText, settings);
    });
  }

  if (notificationsToggle) {
    notificationsToggle.checked = settings.allowNotifications;
    notificationsToggle.addEventListener('change', () => {
      settings.allowNotifications = notificationsToggle.checked;
      saveSiteSettings(settings);
      updateSettingsStatus(statusText, settings);
      if (settings.allowNotifications) {
        showEducIAToast(
          'EducIA est prêt à te guider avec de nouveaux conseils.',
          'EducIA is ready to guide you with new advice.'
        );
      }
    });
  }

  if (learningModeToggle) {
    learningModeToggle.checked = settings.learningMode;
    learningModeToggle.addEventListener('change', () => {
      settings.learningMode = learningModeToggle.checked;
      saveSiteSettings(settings);
      updateSettingsStatus(statusText, settings);
    });
  }

  if (largerTextToggle) {
    largerTextToggle.checked = settings.largerText;
    largerTextToggle.addEventListener('change', () => {
      settings.largerText = largerTextToggle.checked;
      saveSiteSettings(settings);
      applyAccessibilitySettings(settings);
      updateSettingsStatus(statusText, settings);
    });
  }

  if (reduceMotionToggle) {
    reduceMotionToggle.checked = settings.reduceMotion;
    reduceMotionToggle.addEventListener('change', () => {
      settings.reduceMotion = reduceMotionToggle.checked;
      saveSiteSettings(settings);
      applyAccessibilitySettings(settings);
      updateSettingsStatus(statusText, settings);
    });
  }

  applySiteLanguage(settings.language || 'fr');
  updateSettingsStatus(statusText, settings);
}

function updateSettingsStatus(statusText, settings) {
  if (!statusText) return;
  const isEnglish = settings.language === 'en';
  const messages = [
    settings.allowPersonalization
      ? (isEnglish ? 'Personalized recommendations are enabled.' : 'Les recommandations personnalisées sont activées.')
      : (isEnglish ? 'Personalized recommendations are disabled.' : 'Les recommandations personnalisées sont désactivées.'),
    settings.allowNotifications
      ? (isEnglish ? 'EducIA notifications are enabled.' : 'Les notifications EducIA sont activées.')
      : (isEnglish ? 'EducIA notifications are disabled.' : 'Les notifications EducIA sont désactivées.'),
    settings.learningMode
      ? (isEnglish ? 'Learning mode is enabled.' : 'Le mode éducatif est activé.')
      : (isEnglish ? 'Learning mode is disabled.' : 'Le mode éducatif est désactivé.'),
    settings.largerText
      ? (isEnglish ? 'Larger text is enabled.' : 'Le texte agrandi est activé.')
      : (isEnglish ? 'Larger text is disabled.' : 'Le texte agrandi est désactivé.'),
    settings.reduceMotion
      ? (isEnglish ? 'Reduced motion is enabled.' : 'La réduction des animations est activée.')
      : (isEnglish ? 'Reduced motion is disabled.' : 'La réduction des animations est désactivée.'),
  ];
  statusText.textContent = messages.join(' ');
}

function formatQuizDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

function updateQuizStatus() {
  if (!quizQuestionNumber || !quizScore) return;
  quizQuestionNumber.textContent = `Question ${quizState.current + 1} / ${quizQuestions.length}`;
  quizScore.textContent = `Progression ${quizState.current} / ${quizQuestions.length}`;
}

const aiFieldProfiles = {
  health: ['Médecine', 'Pharmacie', 'Sciences de la santé', 'Biologie médicale'],
  computer: ['Informatique', 'Cybersécurité', 'Data science', 'Génie logiciel'],
  engineering: ['Génie civil', 'Technologie', 'Topographie', 'Génie mécanique'],
  law: ['Droit', 'Sciences politiques', 'Administration publique', 'Gestion juridique'],
  business: ['Gestion', 'Commerce', 'Économie', 'Marketing'],
  architecture: ['Architecture', 'Design d’intérieur', 'Topographie', 'BTP'],
  creative: ['Arts visuels', 'Communication', 'Journalisme', 'Design multimédia'],
  science: ['Physique', 'Chimie', 'Sciences expérimentales', 'Recherche'],
  biology: ['Biologie', 'Agronomie', 'Sciences de la vie', 'Nutrition'],
};

function getAiFieldSuggestion(categories, userClass) {
  const primary = categories[0];
  if (!primary) return 'Orientation personnalisée';
  const profiles = aiFieldProfiles[primary] || [];
  const prefix = userClass === 'terminale' ? 'Filière recommandée' : 'Voie conseillée';
  return `${prefix} : ${profiles.slice(0, 2).join(' / ')}`;
}

function getAiSummary(categories, user) {
  if (!categories.length) return 'Ton profil nécessite encore quelques réponses pour être détaillé.';
  const top = categories.slice(0, 3).map((item) => getLabel(item));
  const branch = getAiFieldSuggestion(categories, user?.class || user?.['class']);
  return `Ton profil montre un fort intérêt pour ${top.join(', ')}. ${branch}. Tes réponses indiquent que tu es mieux orienté vers un parcours qui combine tes forces principales.`;
}

function getRecommendations() {
  const categories = getTopCategory();
  const recommendations = new Set();

  if (categories.includes('health')) recommendations.add('Médecine, pharmacie ou sciences de la santé');
  if (categories.includes('computer')) recommendations.add('Génie logiciel, sciences informatiques ou cybersécurité');
  if (categories.includes('engineering')) recommendations.add('Génie civil, topographie ou technologies de l’ingénieur');
  if (categories.includes('law')) recommendations.add('Droit, sciences politiques ou administration publique');
  if (categories.includes('business')) recommendations.add('Gestion, commerce et économie');
  if (categories.includes('architecture')) recommendations.add('Architecture, design et construction');
  if (categories.includes('creative')) recommendations.add('Arts, communication ou médias');
  if (categories.includes('science')) recommendations.add('Physique, chimie ou sciences de laboratoire');
  if (categories.includes('biology')) recommendations.add('Biologie, agronomie ou recherche en santé');

  return Array.from(recommendations).slice(0, 4);
}

function renderQuizQuestion() {
  const question = quizQuestions[quizState.current];
  if (!question || !quizQuestion || !quizAnswers) return;
  quizQuestionNumber.textContent = `Question ${quizState.current + 1} / ${quizQuestions.length}`;
  quizQuestion.textContent = question.question;
  quizAnswers.innerHTML = '';

  question.answers.forEach((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-choice';
    button.textContent = answer.text;
    button.addEventListener('click', () => chooseQuizAnswer(index));
    quizAnswers.appendChild(button);
  });

  if (nextQuizBtn) nextQuizBtn.classList.add('hidden');
  if (restartQuizBtn) restartQuizBtn.classList.add('hidden');
  updateQuizStatus();
}

function chooseQuizAnswer(index) {
  const question = quizQuestions[quizState.current];
  if (!question || !quizAnswers || !nextQuizBtn) return;
  quizState.selected = index;
  quizAnswers.querySelectorAll('button').forEach((button, btnIndex) => {
    button.classList.toggle('selected', btnIndex === index);
  });

  const isLast = quizState.current === quizQuestions.length - 1;
  nextQuizBtn.textContent = isLast ? 'Voir le résultat' : 'Question suivante';
  nextQuizBtn.classList.remove('hidden');
  nextQuizBtn.onclick = isLast ? showQuizResult : nextQuizStep;
}

function showQuizResult() {
  if (quizState.selected === null) return;
  const question = quizQuestions[quizState.current];
  const answer = question.answers[quizState.selected];
  if (answer && answer.scores) mergeScores(answer.scores);

  if (!quizResult) return;
  const categories = getTopCategory();
  const strongest = categories[0] ? getLabel(categories[0]) : 'Ton domaine principal';
  const recommendations = getRecommendations();
  const description = categories.slice(0, 3).map(getLabel).join(', ');

  quizResult.innerHTML = `
    <h3>Ton profil d’orientation</h3>
    <p>Le quiz intelligent du site a analysé tes réponses et te propose comme meilleure filière :</p>
    <p><strong>${strongest}</strong></p>
    <p><strong>Axes forts :</strong> ${description}.</p>
    <p><strong>Recommandations personnalisées :</strong></p>
    <ul>${recommendations.map((item) => `<li>${item}</li>`).join('')}</ul>
    <p class="small-muted">Ce diagnostic est généré par EducIA en fonction de tes préférences, de ta classe et de ton profil.</p>
  `;

  const currentUser = getSessionUser();
  if (currentUser?.email) {
    const result = {
      date: new Date().toISOString(),
      primary: strongest,
      categories,
      recommendations,
      summary: description,
      class: currentUser['class'] || currentUser.class || '',
      region: currentUser.region || '',
    };
    saveDailyQuizResult(currentUser.email, result);
    if (window.CamerEduAccountData && currentUser.uid) {
      window.CamerEduAccountData.saveQuizResult(currentUser, result).catch((error) => {
        console.error('Synchronisation du résultat du quiz impossible :', error);
        showSocialNotice('Le résultat est enregistré sur cet appareil, mais ne peut pas être synchronisé pour le moment.');
      });
    }
  }

  const settings = getSiteSettings();
  if (settings.allowNotifications) {
    showEducIAToast(
      `EducIA recommande de regarder les parcours liés à ${strongest}.`,
      `EducIA recommends checking the paths related to ${strongest}.`
    );
  }

  if (nextQuizBtn) nextQuizBtn.classList.add('hidden');
  if (restartQuizBtn) {
    restartQuizBtn.textContent = 'Recommencer le quiz';
    restartQuizBtn.classList.remove('hidden');
    restartQuizBtn.onclick = startQuizSession;
  }
}

function nextQuizStep() {
  if (quizState.selected === null) return;
  const question = quizQuestions[quizState.current];
  const answer = question.answers[quizState.selected];
  if (answer && answer.scores) mergeScores(answer.scores);
  quizState.current += 1;
  quizState.selected = null;
  renderQuizQuestion();
}

function showStoredQuizResult(result) {
  if (!quizPanel || !quizResult || !startQuiz) return;
  quizPanel.classList.remove('hidden');
  startQuiz.classList.add('hidden');
  quizResult.innerHTML = `
    <h3>Quiz du jour déjà complété</h3>
    <p>Dernière tentative : <strong>${formatQuizDate(result.date)}</strong>.</p>
    <p><strong>Filière recommandée :</strong> ${result.primary || 'Orientation personnalisée'}</p>
    <p><strong>Axes forts :</strong> ${result.summary || result.categories.join(', ')}</p>
    <p><strong>Recommandations :</strong></p>
    <ul>${(result.recommendations || []).map((item) => `<li>${item}</li>`).join('')}</ul>
    <p class="small-muted">Tu peux relancer le quiz pour affiner ton diagnostic, mais voici déjà une orientation personnalisée basée sur EducIA.</p>
  `;
}

async function initializeDailyQuizPage() {
  if (!startQuiz || !quizPanel) return;
  let user = await requireLogin('login.html');
  if (!user) return;
  if (window.CamerEduAccountData) {
    try {
      user = await window.CamerEduAccountData.syncProfile(user);
      const remoteResults = await window.CamerEduAccountData.loadQuizResults(user);
      const allResults = getStoredQuizResults();
      const localResults = Array.isArray(allResults[user.email]) ? allResults[user.email] : [];
      const knownDates = new Set(localResults.map((item) => item.date));
      allResults[user.email] = [
        ...localResults,
        ...remoteResults.filter((item) => item.date && !knownDates.has(item.date)),
      ].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-50);
      localStorage.setItem(QUIZ_RESULTS_KEY, JSON.stringify(allResults));
    } catch (error) {
      console.error('Chargement des résultats synchronisés impossible :', error);
    }
  }
  const todayResult = getTodayQuizResult(user.email);
  if (todayResult) {
    showStoredQuizResult(todayResult);
  }
}

function startQuizSession() {
  quizState = { current: 0, selected: null, profile: { math: 0, science: 0, engineering: 0, biology: 0, health: 0, law: 0, business: 0, computer: 0, creative: 0, architecture: 0, digital: 0, practical: 0, people: 0, research: 0, service: 0, communication: 0, management: 0 } };
  if (quizPanel) quizPanel.classList.remove('hidden');
  if (quizResult) quizResult.textContent = '';
  if (startQuiz) startQuiz.classList.add('hidden');
  renderQuizQuestion();
}

if (startQuiz) {
  startQuiz.addEventListener('click', startQuizSession);
}

initializeDailyQuizPage();
initializeSettingsPage();
applyAccessibilitySettings(getSiteSettings());

if (contactForm) {
  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!contactForm.checkValidity()) {
      contactForm.reportValidity();
      return;
    }

    const submitButton = contactForm.querySelector('button[type="submit"]');
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Envoi...';
      submitButton.setAttribute('aria-busy', 'true');
    }

    if (formStatus) {
      formStatus.textContent = 'Préparation du message...';
      formStatus.className = 'form-status show';
    }

    const name = contactForm.querySelector('#name')?.value || '';
    const email = contactForm.querySelector('#email')?.value || '';
    const messageText = contactForm.querySelector('#message')?.value || '';
    const subject = 'Nouveau message CamerEdu';
    const mailto = `mailto:camereduc@outlook.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Nom: ${name}\nEmail: ${email}\n\n${messageText}`)}`;

    window.location.href = mailto;

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Envoyer';
      submitButton.removeAttribute('aria-busy');
    }

    if (formStatus) {
      formStatus.textContent = 'Client mail ouvert pour envoyer votre message.';
      formStatus.className = 'form-status success show';
    }

    setTimeout(() => {
      if (formStatus) {
        formStatus.classList.remove('show');
      }
    }, 5000);
  });
}

startHeroAnimation();
renderNewsFeed();
initializePostComposer();
renderFriendRequests();

window.addEventListener('storage', (event) => {
  if ([sharedStorageKeys.posts, sharedStorageKeys.news].includes(event.key)) renderNewsFeed();
});
