(function (global) {
  function normalize(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function hasTerm(text, terms) {
    const normalizedText = ` ${text} `;
    return terms.some((term) => normalizedText.includes(` ${normalize(term)} `));
  }

  const interests = [
    {
      terms: ['informatique', 'programmation', 'programmer', 'code', 'logiciel', 'numerique', 'cybersecurite', 'data', 'ordinateur', 'reseaux'],
      label: 'le numérique et la résolution de problèmes',
      paths: 'informatique, génie logiciel, réseaux ou analyse de données',
      question: 'Préfères-tu créer des applications, comprendre les réseaux ou analyser des données ?',
    },
    {
      terms: ['medecine', 'sante', 'soigner', 'pharmacie', 'infirmier', 'biologie medicale', 'patient', 'veterinaire'],
      label: 'la santé et l’accompagnement des personnes',
      paths: 'médecine, pharmacie, soins infirmiers, sciences biomédicales ou santé animale',
      question: 'Es-tu surtout attiré par les soins, la biologie ou la recherche en santé ?',
    },
    {
      terms: ['ingenierie', 'ingenieur', 'construction', 'batiment', 'mecanique', 'electronique', 'technologie', 'electricite', 'robotique'],
      label: 'la conception et les solutions techniques',
      paths: 'génie civil, génie mécanique, électronique ou formations technologiques',
      question: 'Aimes-tu davantage construire, réparer ou concevoir des systèmes ?',
    },
    {
      terms: ['mathematique', 'mathematiques', 'maths', 'physique', 'chimie', 'sciences', 'recherche', 'laboratoire', 'geologie'],
      label: 'les sciences et le raisonnement analytique',
      paths: 'sciences expérimentales, physique, chimie ou domaines d’ingénierie',
      question: 'Quelles matières scientifiques préfères-tu et dans lesquelles te sens-tu le plus à l’aise ?',
    },
    {
      terms: ['enseignement', 'enseignant', 'professeur', 'education', 'enseigner', 'pedagogie'],
      label: 'l’éducation et la transmission des connaissances',
      paths: 'enseignement, sciences de l’éducation ou formation professionnelle',
      question: 'Quelle matière aimerais-tu transmettre, et à quel public ?',
    },
    {
      terms: ['gestion', 'commerce', 'entreprise', 'economie', 'comptabilite', 'marketing', 'finance', 'business', 'entreprendre'],
      label: 'l’économie, les organisations et les projets',
      paths: 'gestion, comptabilité, commerce, économie ou marketing',
      question: 'Te vois-tu plutôt organiser une activité, analyser des chiffres ou développer un projet ?',
    },
    {
      terms: ['droit', 'justice', 'avocat', 'loi', 'juridique', 'politique', 'administration'],
      label: 'les règles, la justice et la vie publique',
      paths: 'droit, sciences politiques ou administration publique',
      question: 'Les questions de justice, de débat ou de service public t’intéressent-elles le plus ?',
    },
    {
      terms: ['communication', 'journalisme', 'ecriture', 'langue', 'litterature', 'media', 'parler'],
      label: 'les langues, l’expression et la communication',
      paths: 'communication, journalisme, lettres ou métiers des médias',
      question: 'Préfères-tu écrire, prendre la parole ou créer des contenus ?',
    },
    {
      terms: ['art', 'dessin', 'design', 'creatif', 'creation', 'musique', 'architecture'],
      label: 'la création et la conception visuelle',
      paths: 'arts, design, architecture ou communication visuelle',
      question: 'Aimes-tu surtout dessiner, concevoir des espaces ou créer des contenus ?',
    },
    {
      terms: ['agriculture', 'agronomie', 'environnement', 'nature', 'elevage', 'foret', 'culture agricole'],
      label: 'l’agriculture, le vivant et l’environnement',
      paths: 'agronomie, sciences de la vie, environnement ou métiers agricoles',
      question: 'Es-tu davantage intéressé par les cultures, les animaux ou la protection de l’environnement ?',
    },
    {
      terms: ['tourisme', 'hotel', 'hotellerie', 'restauration', 'voyage', 'accueil'],
      label: 'le tourisme, l’accueil et les services',
      paths: 'tourisme, hôtellerie, restauration ou gestion des services',
      question: 'Préfères-tu organiser des séjours, accueillir des personnes ou gérer un établissement ?',
    },
    {
      terms: ['transport', 'logistique', 'approvisionnement', 'supply chain'],
      label: 'le transport et l’organisation des flux',
      paths: 'logistique, transport, gestion des opérations ou approvisionnement',
      question: 'T’intéresses-tu davantage à l’organisation, aux véhicules ou à la gestion des stocks ?',
    },
  ];

  function detectInterest(text) {
    return interests.find((interest) => hasTerm(text, interest.terms)) || null;
  }

  function getReply(question, context) {
    const text = normalize(question);
    const details = context && typeof context === 'object' ? context : {};
    const isEnglish = details.language === 'en';

    if (!text) {
      return isEnglish
        ? 'Write your question, for example “How do I compare two study paths?”'
        : 'Écris ta question, par exemple « Comment comparer deux filières ? ».';
    }

    if (isEnglish) {
      return 'EducIA propose actuellement ses repères d’orientation en français. Choisis le français dans les paramètres pour continuer.';
    }

    const user = details.user && typeof details.user === 'object' ? details.user : null;
    const displayName = String(user?.name || '').trim().slice(0, 60);
    const className = String(user?.class || user?.['class'] || '').trim().slice(0, 40);
    const result = details.todayResult && typeof details.todayResult === 'object' ? details.todayResult : null;
    const previousInterest = detectInterest(normalize(details.previousQuestion));
    const interest = detectInterest(text) || previousInterest;

    if (/^(bonjour|bonsoir|salut|hello|coucou|hey)( |$)/.test(text)) {
      return `Bonjour${displayName ? ` ${displayName}` : ''} ! 😊 Dis-moi les matières que tu aimes ou ce qui te préoccupe. On peut explorer plusieurs pistes ensemble.`;
    }

    if (hasTerm(text, ['merci'])) {
      return 'Avec plaisir 😊 Tu peux me parler de tes matières préférées, de tes résultats ou d’une filière que tu veux mieux connaître.';
    }

    if (hasTerm(text, ['bourse', 'bourses', 'frais', 'cout', 'financement', 'aide financiere'])) {
      return 'Pour chercher une bourse ou estimer le coût d’une formation, vérifie les informations de l’établissement et de l’organisme qui finance : critères, dates, pièces demandées, frais obligatoires et contacts officiels. Les offres changent; je ne peux pas confirmer une bourse précise sans source à jour. Quel niveau et quelle formation vises-tu ?';
    }

    if (hasTerm(text, ['admission', 'inscription', 'concours', 'prerequis', 'dossier', 'conditions entree'])) {
      return `Les conditions d’admission dépendent de l’établissement, de la formation et de l’année. Vérifie l’avis officiel : diplôme accepté, matières ou notes requises, calendrier, frais et pièces du dossier. ${className ? `Tu es en ${className} : ` : ''}Quelle formation, quel établissement et quelle année t’intéressent ?`;
    }

    if (hasTerm(text, ['bac', 'probatoire', 'bepc', 'examen', 'revision', 'sujet examen'])) {
      return 'Pour préparer un examen, choisis une matière, repère les chapitres à revoir, travaille avec des sujets correspondant à ta série et corrige tes erreurs. Les programmes et calendriers peuvent varier : vérifie les consignes officielles de ton établissement. Quel examen et quelle matière prépares-tu ?';
    }

    if (hasTerm(text, ['profil', 'compte'])) {
      return 'Pour compléter ton profil, ouvre « Mon profil » depuis le menu ou le tableau de bord. Ajoute ta classe, tes matières fortes et tes centres d’intérêt : ces éléments aident à réfléchir à ton orientation. 🔎';
    }

    if (hasTerm(text, ['parametre', 'theme', 'notification', 'confidentialite'])) {
      return 'Dans ⚙️ Paramètres, tu peux choisir le thème, la langue, les notifications, l’usage du profil pour les recommandations et les options d’accessibilité. La discussion reste enregistrée dans ce navigateur jusqu’à ce que tu l’effaces.';
    }

    if (hasTerm(text, ['aide', 'site', 'fonctionne'])) {
      return 'Je peux t’aider à explorer les filières, réfléchir à partir de tes matières préférées, comprendre le quiz et préparer les prochaines étapes. Tu peux aussi utiliser les raccourcis au-dessus de la discussion. ✨';
    }

    if (hasTerm(text, ['quiz', 'test', 'resultat', 'score'])) {
      if (result) {
        return `Ton dernier résultat de quiz indique « ${String(result.primary || 'une piste à explorer').slice(0, 100)} » comme piste principale${result.summary ? `, avec des points forts en ${String(result.summary).slice(0, 300)}` : ''}. C’est un point de départ, pas une décision définitive. Compare-le à tes intérêts et aux programmes officiels. 📝`;
      }
      return 'Le quiz d’orientation comporte 15 questions sur tes intérêts et tes préférences. À la fin, il propose une piste à explorer ; il ne remplace ni tes recherches ni un échange avec un conseiller. Tu peux le démarrer avec le bouton « Lancer le quiz EducIA ». 🎯';
    }

    if (hasTerm(text, ['comparer', 'difference', 'entre', 'ou bien'])) {
      return 'Pour comparer deux filières, regarde les matières étudiées, les compétences demandées, la durée et le coût de la formation, les établissements accessibles et les métiers possibles. Les conditions exactes varient : consulte les programmes officiels. Quelles sont les deux filières et ta classe ?';
    }

    if (hasTerm(text, ['debouche', 'debouches', 'emploi', 'salaire', 'recrute', 'metier', 'metiers'])) {
      return interest
        ? `Pour ${interest.paths}, les débouchés varient selon le diplôme, l’expérience et le marché local. Compare les programmes, les stages et les métiers proposés par plusieurs établissements, puis vérifie leurs informations officielles. Quel métier précis veux-tu examiner ?`
        : 'Les débouchés dépendent du diplôme, de l’expérience et du marché local. Donne-moi une filière ou un domaine et je t’aiderai à préparer une comparaison des formations, stages et métiers possibles.';
    }

    if (hasTerm(text, ['stress', 'peur', 'perdu', 'decourage', 'pression'])) {
      return 'C’est normal d’hésiter : une orientation se construit en plusieurs étapes. Note trois matières que tu apprécies, deux activités qui te motivent et les contraintes importantes pour toi. Ensuite, on pourra comparer quelques parcours sans chercher une réponse parfaite tout de suite. 🌱';
    }

    if (hasTerm(text, ['plan', 'preparer', 'commencer', 'prochaine etape'])) {
      return `Voici une première démarche : 1) note tes matières fortes et tes intérêts ; 2) choisis deux ou trois filières ; 3) compare leurs programmes et conditions d’admission ; 4) vérifie les informations auprès des établissements. ${className ? `Tu es en ${className} : garde ce niveau en tête pour cibler les prochaines démarches.` : 'Indique-moi ta classe pour adapter les prochaines étapes.'}`;
    }

    if (interest) {
      return `Tu évoques ${interest.label} 😊 Des pistes à explorer : ${interest.paths}. Les formations diffèrent selon les établissements; vérifie les matières, les conditions d’admission et les débouchés auprès de sources officielles. ${result?.primary ? `Ton quiz suggère aussi « ${String(result.primary).slice(0, 100)} » : compare cette piste avec tes intérêts, sans la considérer comme un verdict. ` : ''}${interest.question}`;
    }

    if (hasTerm(text, ['orientation', 'filiere', 'choisir', 'recommandation', 'conseil'])) {
      if (result?.primary) {
        return `Ton quiz propose « ${String(result.primary).slice(0, 100)} » comme piste${result.summary ? ` (points forts : ${String(result.summary).slice(0, 300)})` : ''}. Pour affiner, dis-moi les matières que tu préfères et ce que tu aimerais faire plus tard.`;
      }
      return `On peut commencer par tes intérêts 😊 ${className ? `Je vois que tu es en ${className}. ` : ''}Quelles matières aimes-tu le plus, et préfères-tu travailler avec des personnes, des idées, des chiffres ou des outils techniques ? Le quiz de 15 questions peut aussi t’aider à clarifier tes préférences.`;
    }

    return 'Je veux bien t’aider 😊 Dis-moi ta classe, une matière ou activité que tu apprécies, et ce que tu aimerais faire après tes études. Tu peux aussi demander des repères sur les admissions, les bourses, la préparation aux examens ou une filière précise.';
  }

  const guidance = Object.freeze({ getReply });
  global.CamerEduGuidance = guidance;
  if (typeof module !== 'undefined' && module.exports) module.exports = guidance;
})(typeof window !== 'undefined' ? window : globalThis);
