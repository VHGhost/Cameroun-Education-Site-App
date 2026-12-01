document.addEventListener('DOMContentLoaded', async () => {
  const contactsContainer = document.getElementById('chatContacts');
  const chatWindow = document.getElementById('chatWindow');
  const conversationTitle = document.getElementById('activeConversationTitle');
  const conversationSubtitle = document.getElementById('activeConversationSubtitle');
  const chatInput = document.getElementById('chatInput');
  const sendButton = document.getElementById('sendMessageBtn');
  if (!contactsContainer || !chatWindow || !chatInput || !sendButton) return;

  const status = document.getElementById('messagesStatus');
  const setStatus = (message, isError = false) => {
    if (!status) return;
    status.textContent = message;
    status.className = `form-status${isError ? ' error' : ' success'} show`;
  };
  const setEmptyState = (message) => {
    const paragraph = document.createElement('p');
    paragraph.className = 'small-muted';
    paragraph.textContent = message;
    chatWindow.replaceChildren(paragraph);
  };

  let user = await requireLogin('login.html');
  if (!user || !window.CamerEduCommunity || !window.CamerEduAccountData) return;

  let profiles = [];
  let conversations = [];
  let activeContact = null;
  let activeConversationId = null;
  let stopMessages = null;

  function getContact(uid) {
    return profiles.find((profile) => profile.uid === uid);
  }

  function conversationFor(uid) {
    return conversations.find((conversation) => conversation.participantUids?.includes(uid));
  }

  function renderContacts() {
    contactsContainer.replaceChildren();
    const visibleProfiles = profiles
      .filter((profile) => profile.uid !== user.uid)
      .sort((a, b) => String(a.displayName || '').localeCompare(String(b.displayName || ''), 'fr'));
    if (!visibleProfiles.length) {
      setEmptyState('Aucun autre profil n’est disponible pour démarrer une discussion.');
      contactsContainer.textContent = 'Aucun autre membre pour le moment.';
      return;
    }

    visibleProfiles.forEach((profile) => {
      const conversation = conversationFor(profile.uid);
      const contact = document.createElement('button');
      contact.type = 'button';
      contact.className = 'chat-item';
      contact.dataset.uid = profile.uid;
      contact.classList.toggle('active', activeContact?.uid === profile.uid);
      const avatar = document.createElement('span');
      avatar.className = 'post-avatar';
      avatar.textContent = String(profile.displayName || 'M').charAt(0).toUpperCase();
      const details = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = profile.displayName || 'Membre CamerEdu';
      const preview = document.createElement('span');
      preview.textContent = conversation?.lastMessage || profile.branch || 'Membre CamerEdu';
      details.append(name, preview);
      contact.append(avatar, details);
      contact.addEventListener('click', () => selectContact(profile));
      contactsContainer.append(contact);
    });
  }

  function renderMessages(messages) {
    chatWindow.replaceChildren();
    if (!messages.length) {
      setEmptyState('Aucun message pour le moment. Écris le premier !');
      return;
    }
    messages.forEach((message) => {
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble${message.senderUid === user.uid ? ' me' : ''}`;
      bubble.textContent = message.text || '';
      chatWindow.append(bubble);
    });
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }

  async function selectContact(profile) {
    activeContact = profile;
    const conversation = conversationFor(profile.uid);
    activeConversationId = conversation?.id || null;
    if (stopMessages) {
      stopMessages();
      stopMessages = null;
    }
    conversationTitle.textContent = profile.displayName || 'Membre CamerEdu';
    conversationSubtitle.textContent = profile.branch || 'Discussion privée CamerEdu';
    renderContacts();

    if (!activeConversationId) {
      setEmptyState('Aucun message pour le moment. Écris le premier !');
      return;
    }

    window.CamerEduCommunity.markConversationNotificationsRead(user, activeConversationId).catch((error) => {
      console.error('Mise à jour des notifications de conversation impossible :', error);
    });
    stopMessages = window.CamerEduCommunity.subscribeMessages(user, activeConversationId, renderMessages, (error) => {
      console.error('Chargement des messages impossible :', error);
      setEmptyState('Les messages ne peuvent pas être chargés. Vérifie ta connexion.');
    });
  }

  async function sendMessage() {
    const text = chatInput.value.trim();
    if (!text || !activeContact || sendButton.disabled) return;
    sendButton.disabled = true;
    try {
      const conversationId = await window.CamerEduCommunity.sendDirectMessage(user, activeContact.uid, text);
      chatInput.value = '';
      if (conversationId !== activeConversationId) {
        activeConversationId = conversationId;
        if (stopMessages) stopMessages();
        stopMessages = window.CamerEduCommunity.subscribeMessages(user, conversationId, renderMessages, (error) => {
          console.error('Chargement des messages impossible :', error);
          setEmptyState('Le message est envoyé, mais la discussion ne peut pas être actualisée.');
        });
      }
    } catch (error) {
      console.error('Envoi du message impossible :', error);
      setStatus(error.message || 'Le message n’a pas pu être envoyé. Réessaie.', true);
    } finally {
      sendButton.disabled = false;
      chatInput.focus();
    }
  }

  try {
    user = await window.CamerEduAccountData.syncProfile(user);
    const stopProfiles = window.CamerEduCommunity.subscribeProfiles(user, (items) => {
      profiles = items;
      renderContacts();
      const requestedUid = new URLSearchParams(window.location.search).get('with');
      const requested = requestedUid && getContact(requestedUid);
      if (requested && requested.uid !== activeContact?.uid) selectContact(requested);
      else if (!activeContact && profiles.some((profile) => profile.uid !== user.uid)) {
        selectContact(profiles.find((profile) => profile.uid !== user.uid));
      }
    }, (error) => {
      console.error('Chargement des contacts impossible :', error);
      setStatus('Les membres CamerEdu ne peuvent pas être chargés pour le moment.', true);
    });
    const stopConversations = window.CamerEduCommunity.subscribeConversations(user, (items) => {
      conversations = items;
      renderContacts();
      const conversation = activeContact && conversationFor(activeContact.uid);
      if (conversation && conversation.id !== activeConversationId) {
        selectContact(activeContact);
      }
    }, (error) => {
      console.error('Chargement des conversations impossible :', error);
      setStatus('Les conversations ne peuvent pas être chargées pour le moment.', true);
    });
    window.addEventListener('pagehide', () => {
      stopProfiles();
      stopConversations();
      if (stopMessages) stopMessages();
    }, { once: true });
  } catch (error) {
    console.error('Initialisation des messages impossible :', error);
    setStatus('La messagerie n’est pas disponible. Vérifie la configuration Firestore.', true);
  }

  sendButton.addEventListener('click', sendMessage);
  chatInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      sendMessage();
    }
  });
});
