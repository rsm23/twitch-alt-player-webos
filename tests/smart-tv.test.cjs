const test = require('node:test');
const assert = require('node:assert/strict');
const smart = require('../app/addons/smart-tv.js');

test('Hype Radar triggers once on velocity spike and respects cooldown', () => {
  const radar = smart.createHypeRadar();
  let t = 100000;
  for (let i = 0; i < 6; i++) {
    const quiet = radar.record(1, 0, t);
    assert.equal(quiet.triggered, false);
    t += 1000;
  }
  const spike1 = radar.record(12, 6, t);
  assert.equal(spike1.spiking, true);
  assert.equal(spike1.triggered, true);
  assert.ok(spike1.ratio >= 2.2);
  // Cooldown prevents repeated triggers within 35s
  const spike2 = radar.record(12, 6, t + 1000);
  assert.equal(spike2.spiking, true);
  assert.equal(spike2.triggered, false);
  // After cooldown it can trigger again
  const spike3 = radar.record(15, 8, t + 36000);
  assert.equal(spike3.triggered, true);
});

test('Topic Pulse extracts top keywords and emotes while filtering noise and stop-words', () => {
  const res = smart.analyzeTopics(
    [
      'insane clutch boss fight in the arena',
      'clutch boss phase2 what a play',
      '!drops https://example.com clutch boss',
      'the boss is down clutch'
    ],
    ['KEKW', 'KEKW', 'Pog', 'KEKW', 'LUL']
  );
  assert.equal(res.topics[0].word, 'boss');
  assert.equal(res.topics[1].word, 'clutch');
  assert.equal(res.emotes[0].name, 'KEKW');
  assert.equal(res.emotes[0].count, 3);
  const formatted = smart.formatPulse(res);
  assert.match(formatted, /Trending: boss · clutch/);
  assert.match(formatted, /Top emotes: KEKW ×3/);
});

test('Spoiler Shield detects scorelines, outcomes and custom spoiler terms', () => {
  assert.equal(smart.isSpoilerText('Team A won 3-1 in finals'), true);
  assert.equal(smart.isSpoilerText('Reverse sweep incoming!'), true);
  assert.equal(smart.isSpoilerText('Nice aim on that round'), false);
  assert.equal(smart.isSpoilerText('Secret boss unlocked', 'secret boss, ending'), true);
});

test('Scene Modes apply full living-room presets without mutating source prefs', () => {
  const base = { latency: 'Normal', spoilerShield: false, chat: true, audioEq: 'Off' };
  const esports = smart.applyScene(base, 'Esports');
  assert.equal(base.spoilerShield, false);
  assert.equal(esports.activeScene, 'Esports');
  assert.equal(esports.latency, 'Low');
  assert.equal(esports.spoilerShield, true);
  assert.equal(esports.chat, false);
  const podcast = smart.applyScene(base, 'Podcast');
  assert.equal(podcast.audioEq, 'Voice clarity');
  assert.equal(podcast.dim, 70);
});

test('previewThumbnail validates channel logins and sampleAmbientColor averages non-black pixels', () => {
  assert.equal(
    smart.previewThumbnail('Example_1'),
    'https://static-cdn.jtvnw.net/previews-ttv/live_user_example_1-320x180.jpg'
  );
  assert.equal(smart.previewThumbnail('../bad'), '');
  const mockCanvas = {
    width: 2,
    height: 1,
    getContext: () => ({
      drawImage: () => {},
      getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255, 100, 50, 200, 255]) })
    })
  };
  const color = smart.sampleAmbientColor({ videoWidth: 1920, videoHeight: 1080 }, mockCanvas);
  assert.equal(color.css, 'rgb(115,57,230)');
});
