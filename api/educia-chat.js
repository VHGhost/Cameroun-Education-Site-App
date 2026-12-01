const fs = require('fs');
const path = require('path');

const requestBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(payload),
  };
}

function firebaseSettings() {
  let configText = '';
  const configPaths = [
    path.join(__dirname, '..', 'public', 'assets', 'js', 'firebase-config.js'),
    path.join(process.cwd(), 'public', 'assets', 'js', 'firebase-config.js'),
  ];
  for (const configPath of configPaths) {
    try {
      if (fs.existsSync(configPath)) {
        configText = fs.readFileSync(configPath, 'utf8');
        break;
      }
    } catch (error) {
      console.error('Firebase Web configuration could not be read:', error.message);
    }
  }

  const readSetting = (name) => {
    const match = configText.match(new RegExp(`${name}:\\s*['"]([^'"]+)['"]`));
    return match ? match[1] : '';
  };
  return {
    apiKey: process.env.FIREBASE_API_KEY || readSetting('apiKey'),
    projectId: process.env.FIREBASE_PROJECT_ID || readSetting('projectId'),
  };
}

function requestLimitReached(uid) {
  const now = Date.now();
  let bucket = requestBuckets.get(uid);
  if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
    bucket = { startedAt: now, count: 0 };
    requestBuckets.set(uid, bucket);
  }
  bucket.count += 1;
  if (requestBuckets.size > 5000) {
    for (const [key, value] of requestBuckets) {
      if (now - value.startedAt >= RATE_WINDOW_MS) requestBuckets.delete(key);
    }
  }
  return bucket.count > MAX_REQUESTS_PER_WINDOW;
}

async function authenticate(idToken, apiKey, projectId) {
  let response;
  try {
    response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(2000),
      }
    );
  } catch (error) {
    console.error('Firebase token verification request failed:', error.message);
    return { error: jsonResponse(503, { error: 'Le service de connexion est momentanément indisponible.' }) };
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const statusCode = response.status === 400 ? 401 : 503;
    return {
      error: jsonResponse(statusCode, {
        error: statusCode === 401 ? 'Session CamerEdu invalide. Reconnecte-toi.' : 'Le service de connexion est momentanément indisponible.',
      }),
    };
  }

  const verifiedUser = payload.users?.[0];
  if (!verifiedUser?.localId || !projectId) {
    return { error: jsonResponse(401, { error: 'Session CamerEdu invalide. Reconnecte-toi.' }) };
  }
  return { uid: verifiedUser.localId };
}

function validateMessages(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 12) return null;
  let totalLength = 0;
  const messages = [];
  for (const item of value) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') return null;
    const content = item.content.trim();
    if (!content || content.length > 500) return null;
    totalLength += content.length;
    messages.push({ role: item.role, content });
  }
  if (totalLength > 4500 || messages[messages.length - 1].role !== 'user') return null;
  return messages;
}

function validateContext(value) {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  const allowedFields = {
    class: 40,
    region: 80,
    quizPrimary: 100,
    quizSummary: 300,
  };
  if (Object.keys(value).some((key) => !Object.hasOwn(allowedFields, key))) return null;
  const context = {};
  for (const [field, maxLength] of Object.entries(allowedFields)) {
    if (value[field] === undefined) continue;
    if (typeof value[field] !== 'string' || value[field].length > maxLength) return null;
    const text = value[field].trim();
    if (text) context[field] = text;
  }
  return context;
}

async function handleEduciaRequest({ method, headers = {}, body = '' }) {
  if (method !== 'POST') {
    const response = jsonResponse(405, { error: 'Méthode non autorisée.' });
    response.headers.Allow = 'POST';
    return response;
  }

  const openAiKey = process.env.OPENAI_API_KEY;
  if (!openAiKey) {
    return jsonResponse(503, { error: 'EducIA nécessite une configuration serveur.' });
  }

  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])
  );
  if (!String(normalizedHeaders['content-type'] || '').toLowerCase().startsWith('application/json')) {
    return jsonResponse(415, { error: 'Le contenu doit être au format JSON.' });
  }
  const tokenMatch = /^Bearer\s+(.+)$/i.exec(normalizedHeaders.authorization || '');
  if (!tokenMatch) return jsonResponse(401, { error: 'Connecte-toi pour discuter avec EducIA.' });

  let request;
  try {
    request = typeof body === 'string' ? JSON.parse(body) : body;
  } catch {
    return jsonResponse(400, { error: 'Le format du message est invalide.' });
  }
  const messages = validateMessages(request?.messages);
  if (!messages) return jsonResponse(400, { error: 'La conversation dépasse les limites autorisées.' });
  const context = validateContext(request.context);
  if (!context) return jsonResponse(400, { error: 'Les informations de personnalisation sont invalides.' });

  const settings = firebaseSettings();
  if (!settings.apiKey || !settings.projectId) {
    return jsonResponse(503, { error: 'La vérification du compte CamerEdu n’est pas configurée.' });
  }
  const identity = await authenticate(tokenMatch[1], settings.apiKey, settings.projectId);
  if (identity.error) return identity.error;
  if (requestLimitReached(identity.uid)) {
    return jsonResponse(429, { error: 'Limite de messages atteinte. Réessaie dans une minute.' });
  }

  let openAiResponse;
  try {
    openAiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: [
              'Tu es EducIA, un assistant pédagogique bienveillant pour les élèves et étudiants au Cameroun. Réponds en français, sauf demande explicite contraire. Aide à explorer les filières, les méthodes d’apprentissage et les prochaines étapes. Ne présente pas tes suggestions comme un diagnostic certain et invite à vérifier les admissions, coûts et programmes auprès des établissements. Ne demande pas de mot de passe, de données financières ni d’informations personnelles sensibles.',
              Object.keys(context).length
                ? `Contexte pédagogique facultatif fourni avec l’accord de l’utilisateur : ${JSON.stringify(context)}. Utilise-le seulement pour personnaliser les conseils et ne le répète pas inutilement.`
                : '',
            ].filter(Boolean).join('\n'),
          },
          ...messages,
        ],
        max_tokens: 600,
        temperature: 0.6,
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (error) {
    console.error('OpenAI request failed:', error.message);
    return jsonResponse(503, { error: 'EducIA est momentanément indisponible.' });
  }

  const completion = await openAiResponse.json().catch(() => ({}));
  if (!openAiResponse.ok) {
    console.error('OpenAI returned an error status:', openAiResponse.status);
    return jsonResponse(openAiResponse.status === 429 ? 503 : 502, {
      error: 'EducIA est momentanément indisponible.',
    });
  }

  const reply = completion.choices?.[0]?.message?.content;
  if (typeof reply !== 'string' || !reply.trim()) {
    console.error('OpenAI response did not contain a message.');
    return jsonResponse(502, { error: 'EducIA n’a pas renvoyé de réponse valide.' });
  }
  return jsonResponse(200, { reply: reply.trim() });
}

module.exports = { handleEduciaRequest };
