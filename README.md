# CamerEdu — Site éducatif pour les terminales et les étudiants mal orientés au Cameroun

Ce projet est un site statique simple conçu pour les élèves de terminale et les étudiants universitaires mal orientés au Cameroun.

## Contenu
- `index.html` : page principale du site
- `styles.css` : styles visuels et responsive
- `script.js` : interactions légères pour le menu mobile, la recherche et le formulaire
- `server.js` : serveur de développement local simple

## Exécution locale
1. Ouvrez le dossier `CameroonTerminaleSite`.
2. Démarrage (option recommandé) : installez les dépendances puis lancez le serveur :
   ```bash
   npm install
   npm start
   ```
   Ou lancez directement le serveur :
   ```bash
   node server.js
   ```
3. Ouvrez `http://localhost:8080` dans votre navigateur. Le serveur sert le contenu du dossier `public/` et l’API sécurisée d’EducIA.

EducIA fonctionne actuellement en mode guidé local, sans clé ni API payante. Ses repères couvrent notamment les filières, les admissions, les bourses et la préparation aux examens; les réponses demandent de vérifier les critères auprès des établissements officiels. Les questions, l’historique et les données de personnalisation ne sont pas envoyés à OpenAI. Une API serveur OpenAI optionnelle reste dans le projet pour une activation ultérieure. Avant de la réactiver, créez une clé dans la plateforme OpenAI, définissez un budget et stockez la clé uniquement dans l’environnement serveur sous `OPENAI_API_KEY` — jamais dans `public/`, Git ou le navigateur. Les tests locaux s’exécutent avec `npm test`.

## Déploiement GitHub
1. Créez un dépôt sur GitHub.
2. Dans le dossier `CameroonTerminaleSite`, exécutez :
   ```bash
   git remote add origin https://github.com/<votre-utilisateur>/<nom-du-repo>.git
   git branch -M main
   git push -u origin main
   ```

## Déploiement sur Netlify
1. Créez un compte sur https://www.netlify.com.
2. Cliquez sur `Add new site` → `Import from Git`.
3. Connectez Netlify à GitHub et autorisez l’accès à votre compte.
4. Sélectionnez le dépôt `CameroonTerminaleSite` ou `Cameroun-Education-Site-App`.
5. Gardez la configuration déclarée dans `netlify.toml` (publication du dossier `public/` et fonction EducIA).
6. Cliquez sur `Deploy site`.
7. Une fois le déploiement terminé, copiez l’URL publique fournie.
8. Les variables `FIREBASE_API_KEY` et `FIREBASE_PROJECT_ID=cameredu-cm` sont déjà configurées sur le projet Netlify. Aucune clé OpenAI n’est nécessaire pour le mode guidé local. Pour réactiver l’API OpenAI ultérieurement, ajoutez `OPENAI_API_KEY` comme variable secrète dans Netlify puis redéployez.

## Netlify Forms
Le formulaire de contact est déjà configuré pour Netlify avec :
- `data-netlify="true"`
- `name="contact"`
- `netlify-honeypot="bot-field"`

Après le premier déploiement :
1. Ouvrez le site deployé sur Netlify.
2. Allez dans l’onglet `Forms` du tableau de bord Netlify.
3. Vérifiez que le formulaire `contact` apparaît.
4. Testez l’envoi depuis le site et vérifiez la soumission dans Netlify.

## Authentification Firebase
Le projet Firebase `cameredu-cm` et son application Web sont configurés dans `public/assets/js/firebase-config.js`. Firebase Authentication est activé pour **email/mot de passe**. L’inscription, la connexion, la réinitialisation du mot de passe et la déconnexion utilisent cette authentification. Google Analytics est aussi initialisé avec le `measurementId` du projet.

Servez le site via `npm start` ou un hébergement HTTPS (pas `file://`). Dans Firebase Authentication, ajoutez `localhost` et le domaine de production à **Authorized domains** avant de déployer. Google et Apple ne sont pas activés : le compte Apple Developer nécessaire à Apple Sign-In n’est pas configuré, et l’adresse d’assistance publique requise par Google Sign-In n’a pas été fournie.

La configuration Web Firebase, y compris `apiKey`, est destinée à être chargée côté navigateur et n’est pas une clé de compte de service. Restreignez cette clé aux domaines/API nécessaires dans Google Cloud; ne placez jamais de clé privée de compte de service dans `public/`. Netlify exclut cette seule variable publique du scan des secrets via `SECRETS_SCAN_OMIT_KEYS`; les autres secrets continuent d’être analysés.

Les anciens comptes de démonstration `localStorage` ne sont pas transférés : leurs utilisateurs doivent créer un compte Firebase. Les mots de passe locaux ne sont plus utilisés et sont supprimés du stockage du navigateur.

### Synchronisation du fil social avec Firestore

Cloud Firestore est configuré en édition Standard dans la région `africa-south1` (Johannesburg). Le fil synchronise les publications, les J’aime, les commentaires et le compteur de partages entre les comptes CamerEdu connectés. Les profils publics limités, les informations privées, les notes, les résultats du quiz, les conversations privées et les notifications utilisent des documents cloisonnés par UID. Les règles correspondantes sont dans `firestore.rules`.

Pour republier les règles après une modification, utilisez `npx firebase-tools deploy --only firestore:rules --project cameredu-cm` depuis le dossier du projet.

Les anciennes publications locales de l’utilisateur connecté sont importées automatiquement lors de sa première visite du fil. Les réactions et commentaires historiques ne sont pas importés, car leur auteur ne peut pas être vérifié à partir de l’ancien stockage local. Les publications peuvent être signalées et examinées dans `moderation.html`. Pour désigner un modérateur, le propriétaire du projet crée manuellement un document `admins/<Firebase Auth UID>` dans Firestore (les écritures client sur cette collection sont interdites), puis publie les règles mises à jour avec la commande ci-dessus. Le tableau permet de masquer le texte et le titre d’une publication signalée ou de classer le signalement sans suite; la modification reste limitée aux modérateurs vérifiés par les règles Firestore.

Les messages privés et leurs notifications sont accessibles uniquement aux participants et au destinataire. Les notifications incluent les messages, J’aime et commentaires. Le partage Instagram copie le texte et le lien afin que l’utilisateur les colle dans Instagram; aucune publication automatique ou synchronisation Meta n’est activée.

Les photos et vidéos des publications restent sur l’appareil qui les a publiées : activer Firebase Storage exige le forfait Blaze et un compte de facturation. Les médias ne sont donc pas synchronisés.

L’API OpenAI optionnelle vérifie le jeton Firebase et applique une limite indicative de 10 requêtes par minute et par compte dans chaque instance du serveur. La clé OpenAI reste dans l’environnement serveur. La fonction Netlify est définie dans `netlify/functions/educia-chat.js`; en local, `server.js` expose le même endpoint. L’interface de discussion utilise actuellement le mode guidé local et ne contacte pas cette API.

## Remarque
Si Netlify ne détecte pas le formulaire immédiatement, faites une soumission test depuis le site déployé. Le formulaire doit être visible dans le dashboard Netlify après une première soumission.
