const { handleEduciaRequest } = require('../../api/educia-chat');

exports.handler = async (event) => {
  if (Buffer.byteLength(event.body || '', 'utf8') > 12 * 1024) {
    return {
      statusCode: 413,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'Le message dépasse la taille autorisée.' }),
    };
  }
  return handleEduciaRequest({
    method: event.httpMethod,
    headers: event.headers,
    body: event.body || '',
  });
};
