const { test } = require('node:test');
const assert = require('node:assert/strict');
const { quality, learn, rank, analyze, defect, matchRecording } = require('../app/addons/viewing.js');
test('learned cap requires two faults, respects lower preferences and recovers after three healthy intervals', () => {
  let rec = learn({}, 1080, 'Decoder');
  assert.equal(quality(rec, 'Source'), 'Source');
  rec = learn(rec, 1080, 'Buffer');
  assert.equal(quality(rec, 'Auto'), '720p');
  assert.equal(quality(rec, '480p'), '480p');
  assert.equal(quality(rec, 'Audio only'), 'Audio only');
  for (let i = 0; i < 3; i++) rec = learn(rec, 720, 'stable');
  assert.equal(quality(rec, 'Source'), 'Source');
});
test('video diagnosis separates no frames from buffering, seeking and paused video', () => {
  const a = { time: 2, frames: 80, buffer: 4, playing: true };
  assert.equal(defect(a, { ...a, time: 3 }), 'Decoder');
  assert.equal(defect(a, { ...a, buffer: 0 }), 'Buffer');
  assert.equal(defect(a, { ...a, time: 18 }), '');
  assert.equal(defect(a, { ...a, playing: false }), '');
  assert.equal(defect(a, { ...a, time: 3, frames: 81 }), '');
});
test('archive matching checks actual coverage and numeric IDs', () => {
  const at = Date.UTC(2026, 1, 1);
  const entry = (id, lengthSeconds) => ({
    node: { createdAt: new Date(at).toISOString(), id, lengthSeconds }
  });
  assert.deepEqual(matchRecording([entry('9', 40), entry('10', 80)], at + 45000), { id: '10', time: 45 });
  assert.equal(matchRecording([entry('9', 40), entry('../evil', 80)], at + 45000), null);
  assert.equal(matchRecording([entry('9', 40)], at - 1000), null);
});
test('director favors rising channels and local activity, excluding offline feeds', () => {
  const live = {
    a: { live: true, viewers: 1200 },
    b: { live: true, viewers: 300 },
    c: { live: false, viewers: 99999 }
  };
  const names = Object.keys(live);
  assert.deepEqual(
    rank(names, live, { a: 1200, b: 100 }, {}).map((r) => r.name),
    ['b', 'a']
  );
  assert.equal(rank(names, live, {}, { b: 2 })[0].name, 'b');
});
test('static mask needs persistent brightness and releases on motion, caption areas carry a penalty', () => {
  const data = new Uint8ClampedArray(24 * 14 * 4);
  data.fill(255, 0, 4);
  let prev,
    age = [],
    r;
  for (let i = 0; i < 30; i++) {
    r = analyze(data, prev, age, true);
    prev = r.light;
  }
  assert.deepEqual(r.bright, [0]);
  assert.ok(r.cost[2] > r.cost[0]);
  assert.ok(r.cost[0] > r.cost[1]);
  data.fill(0);
  assert.deepEqual(analyze(data, prev, age, false).bright, []);
});
test('a muted break does not lower quality and buffering teaches an extra reserve', () => {
  let rec = learn({}, 1080, 'Ad fallback');
  assert.equal(rec.handoffs, 1);
  rec = learn(rec, 1080, 'Buffer');
  assert.equal(quality(rec, 'Source'), 'Source');
  rec = learn(rec, 1080, 'Buffer');
  assert.equal(rec.reserve, true);
  assert.equal(quality(rec, 'Source'), '720p');
});
test('new viewing menus are localized in every supported language', () => {
  const i18n = require('../app/addons/i18n.js');
  for (const lang of i18n.languages.slice(1))
    for (const label of [
      'Smart viewing',
      'What did I miss?',
      'Personal highlights',
      'Picture tools',
      'Ghost multiview',
      'Tournament director'
    ]) {
      assert.notEqual(i18n.translate(lang, label), label);
    }
});

function viewingSession(mode = 'Off') {
  const fs = require('node:fs'),
    vm = require('node:vm');
  const tools = require('../app/addons/viewing.js');
  const w = { __purpleViewing: { ...tools, createPicture: () => ({ reset() {} }) } };
  vm.runInNewContext(fs.readFileSync(require.resolve('../app/addons/session.js'), 'utf8'), {
    window: w,
    document: {}
  });
  const stored = {},
    actions = [];
  const p = { volumeMemory: true, audioBoost: 100, tournament: mode, field: 'home,away', gapRecovery: true };
  const state = {
    p,
    viewer: 'default',
    login: 'home',
    live: true,
    pool: [],
    video: { currentTime: 42, buffered: { length: 0 } },
    info: { home: { live: true, viewers: 10 }, away: { live: true, viewers: 5000 } }
  };
  const session = w.__purpleSession({
    element: () => ({ style: {} }),
    player: { mode: 'normal' },
    viewer: () => state.viewer,
    prefs: () => p,
    read: (key, fallback) => stored[key] ?? fallback,
    write: (key, x) => {
      stored[key] = structuredClone(x);
    },
    valid: (n) => /^[a-z]+$/.test(n),
    refresh() {},
    notice: (n) => actions.push(n),
    go: (n) => actions.push('go ' + n),
    pip: (n) => {
      actions.push('pip ' + n);
      return (state.second = { title: n });
    },
    stopSecond: () => {
      actions.push('stop');
      state.second = null;
    }
  });
  session.bind(state);
  return { session, state, actions, stored };
}
test('volume memory ignores silence, adjusts gain gradually and saves per channel', () => {
  const { session, state, stored } = viewingSession();
  const gains = [],
    chain = { ctx: { currentTime: 0 }, gain: { gain: { setTargetAtTime: (x) => gains.push(x) } } };
  for (let i = 0; i < 20; i++) session.meter(0, chain, 20000 + i);
  assert.equal(gains.length, 0);
  for (let i = 0; i < 30; i++) session.meter(0.3, chain, 21000 + i);
  assert.ok(gains[0] > 0.9 && gains[0] < 1);
  assert.ok(gains.at(-1) < gains[0] && gains.at(-1) > 0.45);
  assert.ok(stored.reliability['@home'].gain < 1);
  assert.equal(session.gain('away'), 1);
  state.video.muted = true;
  const before = gains.length;
  session.meter(0.5, chain, 50000);
  assert.equal(gains.length, before);
});
test('director uses only selected channels, honors cooldown and keeps spoiler-free alerts anonymous', () => {
  const { session, state, actions } = viewingSession('Auto');
  state.info.unselected = { live: true, viewers: 999999 };
  session.tick(state, 200000);
  session.tick(state, 300000);
  assert.equal(actions.filter((a) => a === 'go away').length, 1);
  const quiet = viewingSession('Spoiler-free');
  quiet.session.tick(quiet.state, 200000);
  assert.equal(quiet.actions.length, 1);
  assert.doesNotMatch(quiet.actions[0], /away|5000/);
});
test('director closes its own PiP after 20 seconds and leaves replacement streams alone', () => {
  for (const replace of [false, true]) {
    const { session, state, actions } = viewingSession('PiP');
    session.tick(state, 200000);
    assert.deepEqual(actions, ['pip away']);
    if (replace) state.second = { title: 'away' };
    session.tick(state, 220001);
    assert.equal(actions.includes('stop'), !replace);
  }
});
