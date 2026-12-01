const test = require('node:test');
const assert = require('node:assert/strict');
const { getReply } = require('../public/assets/js/educia-guidance');

test('matches accented subject terms and returns a relevant study direction', () => {
  const reply = getReply('J’aime la santé et la biologie médicale');
  assert.match(reply, /santé et l’accompagnement/);
  assert.match(reply, /pharmacie/);
});

test('gives cautious, actionable scholarship guidance without claiming current offers', () => {
  const reply = getReply('Comment obtenir une bourse ?');
  assert.match(reply, /critères, dates, pièces demandées/);
  assert.match(reply, /je ne peux pas confirmer une bourse précise/);
});

test('adapts admission guidance to the learner’s class and asks for the target institution', () => {
  const reply = getReply('Quelles sont les conditions d’admission ?', {
    user: { class: 'Terminale C' },
  });
  assert.match(reply, /Terminale C/);
  assert.match(reply, /établissement et quelle année/);
});

test('does not confuse common words containing “art” with creative interests', () => {
  const reply = getReply('Comment partager une publication ?');
  assert.doesNotMatch(reply, /création visuelle/);
});

test('uses prior conversation interests to answer a follow-up', () => {
  const reply = getReply('Quels métiers pourrais-je faire ?', {
    previousQuestion: 'Je m’intéresse à la programmation informatique',
  });
  assert.match(reply, /informatique/);
  assert.match(reply, /marché local/);
});
