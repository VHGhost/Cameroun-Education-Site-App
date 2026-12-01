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

  function cleanText(value, maxLength) {
    return String(value || '').trim().slice(0, maxLength);
  }

  function getLocalProgress(email) {
    try {
      const progress = JSON.parse(localStorage.getItem('camereduProgress') || '{}');
      return email && progress && !Array.isArray(progress)
        && progress[email] && typeof progress[email] === 'object' && !Array.isArray(progress[email])
        ? progress[email]
        : {};
    } catch (error) {
      console.error('Lecture de la progression locale impossible :', error);
      return {};
    }
  }

  function saveLocalUser(user) {
    localStorage.setItem('camereduCurrentUser', JSON.stringify(user));
    try {
      const users = JSON.parse(localStorage.getItem('camereduUsers') || '[]');
      if (Array.isArray(users)) {
        const index = users.findIndex((entry) => entry?.uid === user.uid);
        if (index >= 0) users[index] = { ...users[index], ...user };
        else users.push(user);
        localStorage.setItem('camereduUsers', JSON.stringify(users));
      }
    } catch (error) {
      console.error('Mise à jour du profil local impossible :', error);
    }
  }

  function publicProfile(user) {
    const photoURL = /^https:\/\//i.test(user.photoURL || '') ? user.photoURL.slice(0, 1000) : '';
    const candidateName = cleanText(user.name, 60);
    const displayName = user.email && candidateName.toLowerCase() === user.email.toLowerCase()
      ? 'Membre CamerEdu'
      : candidateName || 'Membre CamerEdu';
    return {
      displayName,
      description: cleanText(user.description, 500),
      branch: cleanText(user.branch, 100),
      photoURL,
      discoverable: true,
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    };
  }

  function privateProfile(user, progress = getLocalProgress(user.email)) {
    const safeProgress = {};
    Object.entries(progress).slice(0, 50).forEach(([subject, score]) => {
      const value = Number(score);
      if (subject.trim() && Number.isFinite(value)) {
        safeProgress[subject.trim().slice(0, 80)] = Math.max(0, Math.min(100, value));
      }
    });
    return {
      class: cleanText(user.class, 40),
      school: cleanText(user.school, 120),
      region: cleanText(user.region, 80),
      strongDomain: cleanText(user.strongDomain, 100),
      weakDomain: cleanText(user.weakDomain, 100),
      progress: safeProgress,
      updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    };
  }

  async function syncProfile(user) {
    requireUser(user);
    const db = getDb();
    const publicRef = db.collection('profiles').doc(user.uid);
    const privateRef = db.collection('privateUsers').doc(user.uid);
    const [publicSnapshot, privateSnapshot] = await Promise.all([publicRef.get(), privateRef.get()]);
    let updatedUser = { ...user };

    if (publicSnapshot.exists) {
      const profile = publicSnapshot.data();
      updatedUser = {
        ...updatedUser,
        name: profile.displayName || updatedUser.name,
        description: profile.description || '',
        branch: profile.branch || '',
        photoURL: profile.photoURL || '',
      };
    } else {
      await publicRef.set(publicProfile(user));
    }

    if (privateSnapshot.exists) {
      const privateData = privateSnapshot.data();
      updatedUser = {
        ...updatedUser,
        class: privateData.class || '',
        school: privateData.school || '',
        region: privateData.region || '',
        strongDomain: privateData.strongDomain || '',
        weakDomain: privateData.weakDomain || '',
      };
      let allProgress = {};
      try {
        allProgress = JSON.parse(localStorage.getItem('camereduProgress') || '{}');
      } catch (error) {
        console.error('Mise à jour de la progression locale impossible :', error);
      }
      if (!allProgress || Array.isArray(allProgress) || typeof allProgress !== 'object') allProgress = {};
      const cloudProgress = privateData.progress || {};
      if (user.email) {
        const localProgress = getLocalProgress(user.email);
        const mergedProgress = { ...localProgress, ...cloudProgress };
        allProgress[user.email] = mergedProgress;
        localStorage.setItem('camereduProgress', JSON.stringify(allProgress));
        const hasLocalChanges = Object.entries(localProgress)
          .some(([subject, score]) => cloudProgress[subject] !== score);
        if (hasLocalChanges) {
          await privateRef.set({
            progress: privateProfile(updatedUser, mergedProgress).progress,
            updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
          }, { merge: true });
        }
      }
    } else {
      await privateRef.set(privateProfile(user));
    }

    saveLocalUser(updatedUser);
    return updatedUser;
  }

  async function saveProfile(user, profile) {
    requireUser(user);
    const db = getDb();
    const privateRef = db.collection('privateUsers').doc(user.uid);
    const privateSnapshot = await privateRef.get();
    const progress = privateSnapshot.exists
      ? privateSnapshot.data().progress || {}
      : getLocalProgress(user.email);
    const batch = db.batch();
    batch.set(db.collection('profiles').doc(user.uid), publicProfile({ ...user, ...profile }), { merge: true });
    batch.set(privateRef, privateProfile({ ...user, ...profile }, progress), { merge: true });
    await batch.commit();
  }

  async function saveProgress(user, progress) {
    requireUser(user);
    const ref = getDb().collection('privateUsers').doc(user.uid);
    await ref.set(privateProfile(user, progress), { merge: true });
  }

  function normalizeQuizResult(result) {
    return {
      date: cleanText(result.date, 40) || new Date().toISOString(),
      primary: cleanText(result.primary, 100),
      categories: Array.isArray(result.categories) ? result.categories.slice(0, 6).map((value) => cleanText(value, 60)) : [],
      recommendations: Array.isArray(result.recommendations) ? result.recommendations.slice(0, 10).map((value) => cleanText(value, 200)) : [],
      summary: cleanText(result.summary, 300),
      class: cleanText(result.class, 40),
      region: cleanText(result.region, 80),
    };
  }

  async function saveQuizResult(user, result) {
    requireUser(user);
    await getDb().collection('privateUsers').doc(user.uid)
      .collection('quizResults').add({
        ...normalizeQuizResult(result),
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      });
  }

  async function loadQuizResults(user) {
    requireUser(user);
    const snapshot = await getDb().collection('privateUsers').doc(user.uid)
      .collection('quizResults').orderBy('date', 'desc').limit(50).get();
    return snapshot.docs.map((document) => document.data());
  }

  window.CamerEduAccountData = {
    syncProfile,
    saveProfile,
    saveProgress,
    saveQuizResult,
    loadQuizResults,
  };
})();
