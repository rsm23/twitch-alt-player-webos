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

test('encodeQR produces valid QR matrix with finder patterns, timing patterns and version scaling', () => {
  const qr = smart.encodeQR('https://www.twitch.tv/example');
  assert.equal(qr.version, 2);
  assert.equal(qr.size, 25);
  // Top-left 7x7 finder border & center 3x3
  assert.equal(qr.matrix[0][0], 1);
  assert.equal(qr.matrix[0][6], 1);
  assert.equal(qr.matrix[1][1], 0);
  assert.equal(qr.matrix[3][3], 1);
  // Top-right & bottom-left finder corners
  assert.equal(qr.matrix[0][qr.size - 1], 1);
  assert.equal(qr.matrix[qr.size - 1][0], 1);
  // Dark module at (4*v + 9, 8)
  assert.equal(qr.matrix[qr.size - 8][8], 1);
  // Longer VOD timestamp URL scales version cleanly
  const longQr = smart.encodeQR('https://www.twitch.tv/videos/1234567890?t=2h15m40s');
  assert.ok(longQr.version >= 3 && longQr.size === 17 + longQr.version * 4);
  assert.equal(smart.encodeQR(''), null);
});

test('analyzeSentiment tracks W/L and YES/NO consensus and formats a 10-block meter', () => {
  const wl = smart.analyzeSentiment(['W', 'W clutch', 'W pog', 'L rip', 'W goat']);
  assert.equal(wl.leftLabel, 'W');
  assert.equal(wl.leftPct, 80);
  assert.equal(wl.rightPct, 20);
  assert.match(wl.bar, /^W 80% ████████░░ 20% L$/);
  const yn = smart.analyzeSentiment(['yes', 'yes do it', 'no way', 'yes', 'nah', 'yes']);
  assert.equal(yn.leftLabel, 'YES');
  assert.equal(yn.leftPct, 67);
  assert.equal(smart.analyzeSentiment(['hello', 'nice']), null);
});

test('detectFlash catches sudden dark-to-bright luminance spikes and buildSparklineData maps points', () => {
  assert.equal(smart.detectFlash(30, 180), true);
  assert.equal(smart.detectFlash(150, 220), false);
  assert.equal(smart.detectFlash(40, 80), false);
  const spark = smart.buildSparklineData(
    [
      { rate: 1, ad: false, bookmark: false },
      { rate: 6, ad: true, bookmark: false },
      { rate: 3, ad: false, bookmark: true }
    ],
    460,
    68
  );
  assert.equal(spark.maxRate, 6);
  assert.equal(spark.markers.length, 2);
  assert.equal(spark.markers[0].kind, 'ad');
  assert.equal(spark.markers[1].kind, 'bookmark');
  assert.ok(spark.points.split(' ').length === 3);
});

test('computeSyncSeek holds target watch-party delay and formatUtcClock formats UTC time', () => {
  assert.equal(smart.computeSyncSeek(100, 60, 120, 12), 108);
  assert.equal(smart.computeSyncSeek(108.5, 60, 120, 12), null);
  assert.equal(smart.computeSyncSeek(118, 60, 120, 10), 110);
  assert.equal(smart.formatUtcClock(Date.UTC(2026, 11, 25, 9, 5, 7)), 'UTC 09:05:07');
});

test('createABLoop marks Point A, Point B, loops cleanly and clears on third press', () => {
  const loop = smart.createABLoop();
  assert.deepEqual(loop.mark(50), { state: 'A', a: 50, b: null });
  assert.equal(loop.shouldLoop(55), null);
  assert.deepEqual(loop.mark(65), { state: 'AB', a: 50, b: 65 });
  assert.equal(loop.shouldLoop(60), null);
  assert.equal(loop.shouldLoop(65.1), 50);
  assert.deepEqual(loop.mark(66), { state: 'OFF', a: null, b: null });
  assert.equal(loop.shouldLoop(70), null);
});

test('spotlight list parses valid handles, matches broadcaster and cornerMaskCss generates radial masks', () => {
  const list = smart.parseSpotlightList('@Alice, bob, ../bad, alice');
  assert.deepEqual(list, ['alice', 'bob']);
  assert.equal(smart.matchesSpotlight('Alice', 'streamer', list), true);
  assert.equal(smart.matchesSpotlight('Streamer', 'streamer', []), true);
  assert.equal(smart.matchesSpotlight('random', 'streamer', list), false);
  const masks = smart.cornerMaskCss(['TL', 'BR', 'INVALID'], 50);
  assert.equal(masks.length, 2);
  assert.equal(masks[0].corner, 'TL');
  assert.match(masks[0].css, /rgba\(0,0,0,0\.5\)/);
});
