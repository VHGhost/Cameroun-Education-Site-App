document.addEventListener('DOMContentLoaded', async () => {
  const list = document.getElementById('notificationsList');
  const badge = document.getElementById('notificationCount');
  const markAllButton = document.getElementById('markNotificationsRead');
  const status = document.getElementById('notificationsStatus');
  if (!list) return;

  const setStatus = (message, isError = false) => {
    if (!status) return;
    status.textContent = message;
    status.className = `form-status${isError ? ' error' : ' success'} show`;
  };
  let user = await requireLogin('login.html');
  if (!user || !window.CamerEduCommunity || !window.CamerEduAccountData) return;

  let notifications = [];
  function render() {
    list.replaceChildren();
    const unreadCount = notifications.filter((notification) => !notification.read).length;
    if (badge) badge.textContent = unreadCount ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'À jour';
    if (markAllButton) markAllButton.disabled = unreadCount === 0;
    if (!notifications.length) {
      const empty = document.createElement('p');
      empty.className = 'small-muted';
      empty.textContent = 'Tu n’as pas encore de notification.';
      list.append(empty);
      return;
    }

    notifications.forEach((notification) => {
      const card = document.createElement('article');
      card.className = 'notif-card notification-card';
      card.classList.toggle('is-unread', !notification.read);
      const heading = document.createElement('div');
      heading.className = 'notif-heading';
      const icon = document.createElement('span');
      icon.className = 'notif-icon';
      icon.textContent = '💬';
      const details = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = notification.type === 'message'
        ? `${notification.senderName || 'Un membre'} t’a envoyé un message`
        : notification.type === 'like'
          ? `${notification.senderName || 'Un membre'} a aimé ta publication`
          : `${notification.senderName || 'Un membre'} a commenté ta publication`;
      const time = document.createElement('small');
      const date = notification.createdAt?.toDate ? notification.createdAt.toDate() : null;
      time.textContent = date ? date.toLocaleString('fr-FR') : 'À l’instant';
      details.append(title, time);
      heading.append(icon, details);
      const message = document.createElement('p');
      message.textContent = notification.text || 'Ouvre la discussion pour lire le message.';
      const openButton = document.createElement('a');
      openButton.className = 'button secondary';
      openButton.href = notification.type === 'message'
        ? `messages.html?with=${encodeURIComponent(notification.senderUid || '')}`
        : `actualites.html#${encodeURIComponent(notification.postId || '')}`;
      openButton.textContent = notification.type === 'message' ? 'Ouvrir la discussion' : 'Voir la publication';
      if (!notification.read) {
        openButton.addEventListener('click', () => {
          window.CamerEduCommunity.markNotificationsRead(user, [notification]).catch((error) => {
            console.error('Mise à jour de la notification impossible :', error);
          });
        });
      }
      card.append(heading, message, openButton);
      list.append(card);
    });
  }

  try {
    user = await window.CamerEduAccountData.syncProfile(user);
    const stop = window.CamerEduCommunity.subscribeNotifications(user, (items) => {
      notifications = items;
      render();
    }, (error) => {
      console.error('Chargement des notifications impossible :', error);
      setStatus('Les notifications ne peuvent pas être chargées pour le moment.', true);
    });
    window.addEventListener('pagehide', stop, { once: true });
  } catch (error) {
    console.error('Initialisation des notifications impossible :', error);
    setStatus('Les notifications ne sont pas disponibles. Vérifie la configuration Firestore.', true);
  }

  markAllButton?.addEventListener('click', async () => {
    markAllButton.disabled = true;
    try {
      await window.CamerEduCommunity.markNotificationsRead(user, notifications);
      setStatus('Toutes les notifications sont marquées comme lues.');
    } catch (error) {
      console.error('Mise à jour des notifications impossible :', error);
      setStatus('Les notifications n’ont pas pu être mises à jour.', true);
      markAllButton.disabled = false;
    }
  });
});
