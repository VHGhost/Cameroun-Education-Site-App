(() => {
  const status = document.getElementById('moderationStatus');
  const reportsContainer = document.getElementById('moderationReports');
  let unsubscribe = null;

  function formatDate(timestamp) {
    const date = timestamp?.toDate ? timestamp.toDate() : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
      : 'Date indisponible';
  }

  function createReportCard(report, user) {
    const card = document.createElement('article');
    card.className = 'settings-card moderation-report';

    const heading = document.createElement('h2');
    heading.textContent = `Publication ${report.postId}`;
    card.append(heading);

    const metadata = document.createElement('p');
    metadata.className = 'small-muted';
    metadata.textContent = `Signalé le ${formatDate(report.createdAt)} · Compte signalant : ${report.reporterUid}`;
    card.append(metadata);

    const reason = document.createElement('p');
    reason.className = 'moderation-report-reason';
    reason.textContent = report.reason || 'Aucun motif fourni.';
    card.append(reason);

    const postLink = document.createElement('a');
    postLink.className = 'button tertiary';
    postLink.href = `actualites.html#${encodeURIComponent(report.postId)}`;
    postLink.textContent = 'Voir dans le fil';
    card.append(postLink);

    const actions = document.createElement('div');
    actions.className = 'moderation-actions';
    const redactButton = document.createElement('button');
    redactButton.className = 'button primary';
    redactButton.type = 'button';
    redactButton.textContent = 'Masquer la publication';
    const dismissButton = document.createElement('button');
    dismissButton.className = 'button secondary';
    dismissButton.type = 'button';
    dismissButton.textContent = 'Classer sans suite';
    actions.append(redactButton, dismissButton);
    card.append(actions);

    async function applyAction(action) {
      if (action === 'redact' && !window.confirm('Masquer le titre et le texte de cette publication pour la communauté ?')) {
        return;
      }

      redactButton.disabled = true;
      dismissButton.disabled = true;
      status.textContent = 'Enregistrement de la décision…';
      try {
        await window.CamerEduCommunity.moderateReport(user, report.id, action);
        status.textContent = action === 'redact'
          ? 'Publication masquée et signalement traité.'
          : 'Signalement classé sans suite.';
      } catch (error) {
        console.error('Traitement du signalement impossible :', error);
        status.textContent = error.message || 'Le signalement n’a pas pu être traité.';
        redactButton.disabled = false;
        dismissButton.disabled = false;
      }
    }

    redactButton.addEventListener('click', () => applyAction('redact'));
    dismissButton.addEventListener('click', () => applyAction('dismiss'));
    return card;
  }

  function renderReports(reports, user) {
    reportsContainer.replaceChildren();
    if (!reports.length) {
      const empty = document.createElement('p');
      empty.className = 'small-muted';
      empty.textContent = 'Aucun signalement ouvert pour le moment.';
      reportsContainer.append(empty);
      status.textContent = 'Modération active.';
      return;
    }

    reports.forEach((report) => reportsContainer.append(createReportCard(report, user)));
    status.textContent = `${reports.length} signalement(s) ouvert(s).`;
  }

  async function initializeModeration() {
    try {
      const user = await requireLogin('login.html');
      if (!user) return;
      if (!window.CamerEduCommunity?.subscribeModerationReports) {
        throw new Error('Le service de modération n’est pas disponible.');
      }

      unsubscribe = await window.CamerEduCommunity.subscribeModerationReports(
        user,
        (reports) => renderReports(reports, user),
        (error) => {
          console.error('Chargement des signalements impossible :', error);
          status.textContent = 'Les signalements ne peuvent pas être chargés. Vérifie les règles Firestore et l’accès modérateur.';
        }
      );
    } catch (error) {
      console.error('Accès à la modération impossible :', error);
      status.textContent = error.message || 'Accès réservé aux modérateurs CamerEdu.';
    }
  }

  window.addEventListener('pagehide', () => unsubscribe?.());
  initializeModeration();
})();
