const test = require('node:test');
const assert = require('node:assert/strict');
const i18n = require('../app/addons/i18n.js');

test('localization translates supported languages and falls back cleanly to English keys', () => {
  assert.deepEqual(i18n.languages, ['English', 'Français', 'Español', 'Deutsch', 'Português']);
  assert.equal(i18n.translate('English', 'Settings'), 'Settings');
  assert.equal(i18n.translate('Français', 'Settings'), 'Paramètres');
  assert.equal(i18n.translate('Español', 'Playback'), 'Reproducción');
  assert.equal(i18n.translate('Deutsch', 'Channels'), 'Kanäle');
  assert.equal(i18n.translate('Português', 'Multiview'), 'Multitela');
  assert.equal(i18n.translate('Français', 'Viewer profile'), 'Profil spectateur');
  assert.equal(i18n.translate('Deutsch', 'Audio EQ'), 'Audio-EQ');
  assert.equal(i18n.translate('Français', 'Quick toggles'), 'Accès rapide');
  assert.equal(i18n.translate('Español', 'Safe mode'), 'Modo seguro');
  assert.equal(i18n.translate('Français', 'Live TV Guide'), 'Guide TV en direct');
  assert.equal(i18n.translate('Deutsch', 'Spoiler Shield'), 'Spoiler-Schutz');
  assert.equal(i18n.translate('Français', 'Scan QR on phone'), 'Scanner QR sur mobile');
  assert.equal(i18n.translate('Español', 'Couch magnifier'), 'Lupa 2× cuadrantes');
  assert.equal(i18n.translate('Français', 'Twitch Radio'), 'Mode Radio Twitch');
  assert.equal(i18n.translate('Deutsch', 'OLED corner masks'), 'OLED-Eckenmasken');
  assert.equal(i18n.translate('Français', 'Unknown Label'), 'Unknown Label');
  assert.equal(i18n.translate('UnknownLang', 'Settings'), 'Settings');
});
