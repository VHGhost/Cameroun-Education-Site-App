(() => {
  const collectionName = 'posts';
  const migrations = new Map();

  function getDb() {
    if (!window.FIREBASE_DB) {
      throw new Error('Cloud Firestore n’est pas disponible. Vérifie sa configuration Firebase.');
    }
    return window.FIREBASE_DB;
  }

  function requireUser(user) {
    const firebaseUser = window.FIREBASE_AUTH?.currentUser;
    if (!user?.uid || !firebaseUser || firebaseUser.uid !== user.uid) {
      throw new Error('Connecte-toi avec ton compte CamerEdu pour continuer.');
    }
    return user;
  }

  function getPublicName(user, candidate) {
    const name = String(candidate || '').trim();
    if (!name || (user.email && name.toLowerCase() === user.email.toLowerCase())) {
      return 'Membre CamerEdu';
    }
    return name.slice(0, 60);
  }

  function toPost(snapshot) {
    const data = snapshot.data();
    const date = data.createdAt?.toDate
      ? data.createdAt.toDate().toISOString()
      : new Date().toISOString();
    return { ...data, author: data.authorName, id: snapshot.id, date, isCloudPost: true };
  }

  async function migrateLegacyPosts(user) {
    const posts = JSON.parse(localStorage.getItem('camereduPosts') || '[]');
    if (!Array.isArray(posts)) return;

    const ownedPosts = posts.filter((post) => {
      if (!post || typeof post !== 'object') return false;
      return post.authorUid === user.uid
        || (typeof post.authorEmail === 'string'
          && user.email
          && post.authorEmail.toLowerCase() === user.email.toLowerCase());
    });

    for (const post of ownedPosts) {
      const postId = typeof post.id === 'string' ? post.id : '';
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(postId)) continue;
      const ref = getDb().collection(collectionName).doc(postId);
      const rawDate = post.date || post.createdAt;
      const date = rawDate ? new Date(rawDate) : new Date();
      const createdAt = window.firebase.firestore.Timestamp.fromDate(
        Number.isNaN(date.getTime()) ? new Date() : date
      );
      const mediaId = post.mediaId === postId ? postId : '';
      const mediaType = typeof post.mediaType === 'string' ? post.mediaType.slice(0, 100) : '';
      const mediaName = typeof post.mediaName === 'string' ? post.mediaName.slice(0, 200) : '';
      const migratedPost = {
        authorUid: user.uid,
        authorName: getPublicName(user, post.author || user.name),
        title: String(post.title || '').slice(0, 100),
        text: String(post.text || '').slice(0, 2000),
        type: post.type === 'announcement' ? 'announcement' : 'post',
        createdAt,
        likeCount: 0,
        shareCount: 0,
        mediaId,
        mediaType,
        mediaName,
        mediaLocalOnly: Boolean(mediaId),
      };

      await getDb().runTransaction(async (transaction) => {
        const existing = await transaction.get(ref);
        if (!existing.exists) transaction.set(ref, migratedPost);
      });
    }
  }

  function prepareUser(user) {
    requireUser(user);
    if (!migrations.has(user.uid)) {
      const migration = migrateLegacyPosts(user).catch((error) => {
        migrations.delete(user.uid);
        throw error;
      });
      migrations.set(user.uid, migration);
    }
    return migrations.get(user.uid);
  }

  function subscribePosts(user, onPosts, onError) {
    requireUser(user);
    return getDb().collection(collectionName)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .onSnapshot((snapshot) => onPosts(snapshot.docs.map(toPost)), onError);
  }

  async function getUserPosts(user) {
    requireUser(user);
    const snapshot = await getDb().collection(collectionName)
      .where('authorUid', '==', user.uid)
      .get();
    return snapshot.docs.map(toPost).sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  async function publishPost(user, post) {
    requireUser(user);
    const postId = /^[A-Za-z0-9_-]{1,128}$/.test(post.id || '') ? post.id : null;
    const posts = getDb().collection(collectionName);
    const ref = postId ? posts.doc(postId) : posts.doc();
    const mediaId = post.mediaId === ref.id ? ref.id : '';
    await ref.set({
      authorUid: user.uid,
      authorName: getPublicName(user, user.name),
      title: String(post.title || '').trim().slice(0, 100),
      text: String(post.text || '').trim().slice(0, 2000),
      type: post.type === 'announcement' ? 'announcement' : 'post',
      createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      likeCount: 0,
      shareCount: 0,
      mediaId,
      mediaType: mediaId ? String(post.mediaType || '').slice(0, 100) : '',
      mediaName: mediaId ? String(post.mediaName || '').slice(0, 200) : '',
      mediaLocalOnly: Boolean(mediaId),
    });
    return ref.id;
  }

  async function hasLiked(postId, user) {
    requireUser(user);
    const snapshot = await getDb().collection(collectionName).doc(postId)
      .collection('likes').doc(user.uid).get();
    return snapshot.exists;
  }

  async function toggleLike(postId, user) {
    requireUser(user);
    const db = getDb();
    const postRef = db.collection(collectionName).doc(postId);
    const likeRef = postRef.collection('likes').doc(user.uid);
    const notificationId = db.collection('notifications').doc().id;
    return db.runTransaction(async (transaction) => {
      const [postSnapshot, likeSnapshot] = await Promise.all([
        transaction.get(postRef),
        transaction.get(likeRef),
      ]);
      if (!postSnapshot.exists) throw new Error('Cette publication n’existe plus.');
      const currentCount = Number(postSnapshot.data().likeCount) || 0;
      if (likeSnapshot.exists) {
        transaction.delete(likeRef);
        transaction.update(postRef, { likeCount: Math.max(0, currentCount - 1) });
        return false;
      }
      transaction.set(likeRef, {
        uid: user.uid,
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      });
      transaction.update(postRef, { likeCount: currentCount + 1 });
      const authorUid = postSnapshot.data().authorUid;
      if (authorUid !== user.uid) {
        const actualNotificationRef = db.collection('notifications').doc(authorUid)
          .collection('items').doc(notificationId);
        transaction.set(actualNotificationRef, {
          type: 'like',
          senderUid: user.uid,
          senderName: getPublicName(user, user.name),
          postId,
          sourceId: user.uid,
          text: 'a aimé ta publication.',
          read: false,
          createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
        });
      }
      return true;
    });
  }

  async function getComments(postId, user) {
    requireUser(user);
    const snapshot = await getDb().collection(collectionName).doc(postId)
      .collection('comments').orderBy('createdAt', 'desc').limit(50).get();
    const comments = snapshot.docs.map((document) => {
      const data = document.data();
      const date = data.createdAt?.toDate
        ? data.createdAt.toDate().toISOString()
        : new Date().toISOString();
      return { ...data, id: document.id, date };
    }).reverse();
    return { comments, hasMore: snapshot.size === 50 };
  }

  async function addComment(postId, user, text) {
    requireUser(user);
    const comment = String(text || '').trim();
    if (!comment || comment.length > 500) {
      throw new Error('Le commentaire doit contenir entre 1 et 500 caractères.');
    }
    const postRef = getDb().collection(collectionName).doc(postId);
    const post = await postRef.get();
    if (!post.exists) throw new Error('Cette publication n’existe plus.');
    const postData = post.data();
    const commentRef = postRef.collection('comments').doc();
    const batch = getDb().batch();
    batch.set(commentRef, {
      authorUid: user.uid,
      authorName: getPublicName(user, user.name),
      text: comment,
      createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    });
    if (postData.authorUid !== user.uid) {
      const notificationRef = getDb().collection('notifications').doc(postData.authorUid)
        .collection('items').doc(commentRef.id);
      batch.set(notificationRef, {
        type: 'comment',
        senderUid: user.uid,
        senderName: getPublicName(user, user.name),
        postId,
        sourceId: commentRef.id,
        text: comment.slice(0, 120),
        read: false,
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  async function incrementShare(postId, user) {
    requireUser(user);
    const ref = getDb().collection(collectionName).doc(postId);
    await getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error('Cette publication n’existe plus.');
      transaction.update(ref, { shareCount: (Number(snapshot.data().shareCount) || 0) + 1 });
    });
  }

  window.CamerEduSocial = {
    prepareUser,
    subscribePosts,
    getUserPosts,
    publishPost,
    hasLiked,
    toggleLike,
    getComments,
    addComment,
    incrementShare,
  };
})();
