const navToggle = document.getElementById('navToggle');
const siteNav = document.getElementById('siteNav');
const startQuiz = document.getElementById('startQuiz');
const themeToggle = document.getElementById('themeToggle');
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

const storedTheme = localStorage.getItem('theme');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const initialTheme = storedTheme || (prefersDark ? 'dark' : 'light');

document.body.classList.add(initialTheme);

function applyTheme(theme) {
  document.body.classList.remove('light', 'dark');
  document.body.classList.add(theme);
  localStorage.setItem('theme', theme);
  if (themeToggle) {
    themeToggle.innerText = theme === 'dark' ? '☀️' : '🌙';
    themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }
}

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const nextTheme = document.body.classList.contains('dark') ? 'light' : 'dark';
    applyTheme(nextTheme);
  });
  applyTheme(initialTheme);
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
      { text: 'Résoudre des problèmes et faire des calculs', scores: { math: 2, engineering: 1, logic: 2 } },
      { text: 'Aider les autres et travailler en santé', scores: { health: 2, people: 2, service: 1 } },
      { text: 'Créer, dessiner ou imaginer des projets', scores: { creative: 2, architecture: 1, design: 2 } },
      { text: 'Diriger, organiser ou gérer une équipe', scores: { business: 2, management: 2, people: 1 } },
    ],
  },
  {
    question: 'Dans quel domaine te sens-tu le plus à l’aise ?',
    answers: [
      { text: 'Sciences et laboratoire', scores: { science: 2, research: 1, medicine: 1 } },
      { text: 'Technologie et informatique', scores: { computer: 2, engineering: 2, digital: 1 } },
      { text: 'Droit, économie et gestion', scores: { law: 2, business: 2, communication: 1 } },
      { text: 'Arts, langues ou lettres', scores: { literature: 2, creative: 2, communication: 1 } },
    ],
  },
  {
    question: 'Quel domaine te semble le plus faible aujourd’hui ?',
    answers: [
      { text: 'Maths et logique', scores: { math: 0, science: 0 } },
      { text: 'Langues et dissertation', scores: { literature: 0, creative: 0 } },
      { text: 'Organisation et gestion', scores: { business: 0, management: 0 } },
      { text: 'Travail pratique et technique', scores: { engineering: 0, practical: 0 } },
    ],
  },
  {
    question: 'Quelle filière t’intéresse le plus ?',
    answers: [
      { text: 'Médecine et santé', scores: { health: 3, biology: 2, service: 1 } },
      { text: 'Génie logiciel / informatique', scores: { computer: 3, engineering: 2, digital: 1 } },
      { text: 'Droit / sciences sociales', scores: { law: 3, business: 1, communication: 1 } },
      { text: 'Architecture / topographie', scores: { architecture: 3, engineering: 2, design: 1 } },
    ],
  },
  {
    question: 'Quel objectif t’importe le plus ?',
    answers: [
      { text: 'Avoir un métier stable et respecté', scores: { law: 2, health: 2, business: 1 } },
      { text: 'Créer des projets technologiques', scores: { computer: 2, engineering: 2, creative: 1 } },
      { text: 'Travailler dans un environnement pratique', scores: { practical: 2, engineering: 1, health: 1 } },
      { text: 'Étudier pour aider ma communauté', scores: { service: 2, health: 1, business: 1 } },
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
    <p><strong>Domaine le plus fort :</strong> ${strongest}</p>
    <p><strong>Domaines les plus alignés avec tes réponses :</strong> ${description}.</p>
    <p><strong>Branches recommandées :</strong> ${recommendations.join(' / ')}.</p>
    <p>Ton quiz montre que tu as un intérêt marqué pour les filières qui correspondent à tes matières et à tes objectifs.</p>
  `;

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

const newsItems = [
  {
    title: 'Nouvelles bourses 2026',
    author: 'CamerEdu',
    text: 'Des bourses sont ouvertes pour les meilleurs élèves de terminale et les étudiants motivés du Cameroun.',
    date: 'Publié aujourd’hui',
  },
  {
    title: 'Salon universitaire à Douala',
    author: 'CamerEdu',
    text: 'Retrouve les dates du salon des formations et prépare ton orientation en rencontrant des établissements.',
    date: 'Publié hier',
  },
];

function renderNews() {
  if (!newsFeed) return;
  newsFeed.innerHTML = newsItems
    .map(
      (item) => `
      <article class="news-item">
        <div class="news-header">
          <strong>${item.title}</strong>
          <time>${item.date}</time>
        </div>
        <p>${item.text}</p>
        <div class="news-actions">
          <span>${item.author}</span>
        </div>
      </article>`
    )
    .join('');
}

if (newsFeed) renderNews();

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
