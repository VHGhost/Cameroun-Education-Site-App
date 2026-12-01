const test = require('node:test');
const assert = require('node:assert/strict');
const { handleEduciaRequest } = require('./educia-chat');
const netlifyFunction = require('../netlify/functions/educia-chat');

const originalFetch = global.fetch;
const originalApiKey = process.env.OPENAI_API_KEY;

test('rejects non-POST requests', async () => {
  const response = await handleEduciaRequest({ method: 'GET' });
  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.Allow, 'POST');
});

test('Netlify endpoint rejects oversized request bodies', async () => {
  const response = await netlifyFunction.handler({
    body: 'x'.repeat(12 * 1024 + 1),
    httpMethod: 'POST',
    headers: {},
  });
  assert.equal(response.statusCode, 413);
});

test('fails closed when the OpenAI key is not configured', async () => {
  delete process.env.OPENAI_API_KEY;
  const response = await handleEduciaRequest({ method: 'POST' });
  assert.equal(response.statusCode, 503);
});

test('validates message shape before calling external services', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  let fetchCalled = false;
  global.fetch = async () => {
    fetchCalled = true;
    throw new Error('Unexpected request');
  };
  const response = await handleEduciaRequest({
    method: 'POST',
    headers: {
      authorization: 'Bearer test-token',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ messages: [{ role: 'system', content: 'forged' }] }),
  });
  assert.equal(response.statusCode, 400);
  assert.equal(fetchCalled, false);
});

test('verifies Firebase identity before forwarding chat to OpenAI', async () => {
  process.env.OPENAI_API_KEY = 'test-key';
  const requests = [];
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).includes('identitytoolkit.googleapis.com')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ users: [{ localId: 'verified-user' }] }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: 'Réponse de test.' } }] }),
    };
  };

  try {
    const response = await handleEduciaRequest({
      method: 'POST',
      headers: {
        authorization: 'Bearer firebase-id-token',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Bonjour' }],
        context: { class: 'Terminale', region: 'Centre', quizPrimary: 'Sciences' },
      }),
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body), { reply: 'Réponse de test.' });
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /identitytoolkit\.googleapis\.com/);
    assert.equal(JSON.parse(requests[0].options.body).idToken, 'firebase-id-token');
    assert.match(requests[1].url, /api\.openai\.com/);
    assert.equal(requests[1].options.headers.Authorization, 'Bearer test-key');
    assert.equal(requests[1].options.body.includes('firebase-id-token'), false);
    assert.match(requests[1].options.body, /Terminale/);
  } finally {
    global.fetch = originalFetch;
  }
});

test.after(() => {
  global.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalApiKey;
});
