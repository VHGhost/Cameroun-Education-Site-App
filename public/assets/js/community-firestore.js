(() => {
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
  }

  function toDate(value) {
    return value?.toDate ? value.toDate() : new Date(0);
  }

  function subscribeProfiles(user, onProfiles, onError) {
    requireUser(user);
    return getDb().collection('profiles').where('discoverable', '==', true)
      .onSnapshot((snapshot) => {
        onProfiles(snapshot.docs.map((document) => ({ uid: document.id, ...document.data() })));
      }, onError);
  }

  function subscribeConversations(user, onConversations, onError) {
    requireUser(user);
    return getDb().collection('conversations')
      .where('participantUids', 'array-contains', user.uid)
      .onSnapshot((snapshot) => {
        const conversations = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
        conversations.sort((a, b) => toDate(b.lastMessageAt) - toDate(a.lastMessageAt));
        onConversations(conversations);
      }, onError);
  }

  function subscribeMessages(user, conversationId, onMessages, onError) {
    requireUser(user);
    return getDb().collection('conversations').doc(conversationId).collection('messages')
      .orderBy('createdAt', 'desc').limit(100)
      .onSnapshot((snapshot) => {
        onMessages(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })).reverse());
      }, onError);
  }

  async function sendDirectMessage(user, recipientUid, text) {
    requireUser(user);
    const messageText = String(text || '').trim();
    if (!recipientUid || recipientUid === user.uid) throw new Error('Choisis un autre membre.');
    if (!messageText || messageText.length > 2000) throw new Error('Le message doit contenir entre 1 et 2 000 caractères.');

    const db = getDb();
    const recipientProfile = await db.collection('profiles').doc(recipientUid).get();
    if (!recipientProfile.exists || recipientProfile.data().discoverable !== true) {
      throw new Error('Ce membre n’est pas disponible pour les messages.');
    }
    const participantUids = [user.uid, recipientUid].sort();
    const conversationId = participantUids.map((uid) => encodeURIComponent(uid)).join('::');
    const conversationRef = db.collection('conversations').doc(conversationId);
    const messageRef = conversationRef.collection('messages').doc();
    const notificationRef = db.collection('notifications').doc(recipientUid).collection('items').doc(messageRef.id);
    const now = window.firebase.firestore.FieldValue.serverTimestamp();
    await db.runTransaction(async (transaction) => {
      const conversationSnapshot = await transaction.get(conversationRef);
      const message = {
        senderUid: user.uid,
        recipientUid,
        text: messageText,
        createdAt: now,
      };
      if (conversationSnapshot.exists) {
        transaction.update(conversationRef, { lastMessage: messageText.slice(0, 120), lastMessageAt: now });
      } else {
        transaction.set(conversationRef, {
          participantUids,
          createdAt: now,
          lastMessage: messageText.slice(0, 120),
          lastMessageAt: now,
        });
      }
      transaction.set(messageRef, message);
      transaction.set(notificationRef, {
        type: 'message',
        senderUid: user.uid,
        senderName: String(user.name || 'Membre CamerEdu').slice(0, 60),
        conversationId: conversationRef.id,
        messageId: messageRef.id,
        text: messageText.slice(0, 120),
        read: false,
        createdAt: now,
      });
    });
    return conversationRef.id;
  }

  function subscribeNotifications(user, onNotifications, onError) {
    requireUser(user);
    return getDb().collection('notifications').doc(user.uid).collection('items')
      .orderBy('createdAt', 'desc').limit(50)
      .onSnapshot((snapshot) => {
        onNotifications(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
      }, onError);
  }

  async function markNotificationsRead(user, notifications) {
    requireUser(user);
    const unread = notifications.filter((notification) => !notification.read).slice(0, 400);
    if (!unread.length) return;
    const batch = getDb().batch();
    unread.forEach((notification) => {
      const ref = getDb().collection('notifications').doc(user.uid).collection('items').doc(notification.id);
      batch.update(ref, { read: true });
    });
    await batch.commit();
  }

  async function markConversationNotificationsRead(user, conversationId) {
    requireUser(user);
    const snapshot = await getDb().collection('notifications').doc(user.uid).collection('items')
      .orderBy('createdAt', 'desc').limit(50).get();
    const matching = snapshot.docs
      .map((document) => ({ id: document.id, ...document.data() }))
      .filter((notification) => notification.conversationId === conversationId && !notification.read);
    await markNotificationsRead(user, matching);
  }

  async function reportPost(user, postId, reason) {
    requireUser(user);
    const reportReason = String(reason || '').trim();
    if (!postId || !reportReason || reportReason.length > 300) {
      throw new Error('Indique un motif de signalement de 1 à 300 caractères.');
    }
    await getDb().collection('reports').add({
      reporterUid: user.uid,
      postId: String(postId),
      reason: reportReason,
      status: 'open',
      createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    });
  }

  window.CamerEduCommunity = {
    subscribeProfiles,
    subscribeConversations,
    subscribeMessages,
    sendDirectMessage,
    subscribeNotifications,
    markNotificationsRead,
    markConversationNotificationsRead,
    reportPost,
  };
})();
