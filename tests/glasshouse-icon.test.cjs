const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { patchSource } = require('../scripts/glasshouse-icon-patch.cjs');
const source = "function tile(a) { return { icon: a.icon ? '/api/home/icon?id=' + encodeURIComponent(a.id) : null }; }";

test('Glasshouse icon URL changes with this app artwork while other tiles are untouched', () => {
  const context = vm.createContext({});
  vm.runInContext(patchSource(source), context);
  const first = context.tile({ id: 'org.twitch.altplayer.tv', icon: '/apps/largeIcon-v031.png' }).icon;
  const second = context.tile({ id: 'org.twitch.altplayer.tv', icon: '/apps/largeIcon-v032.png' }).icon;
  assert.notEqual(first, second);
  assert.equal(new URL(second, 'http://tv').searchParams.get('id'), 'org.twitch.altplayer.tv');
  assert.equal(new URL(second, 'http://tv').searchParams.get('v'), '/apps/largeIcon-v032.png');
  assert.equal(context.tile({ id: 'another.app', icon: '/apps/icon.png' }).icon, '/api/home/icon?id=another.app');
  assert.equal(context.tile({ id: 'org.twitch.altplayer.tv', icon: '' }).icon, null);
});

test('Glasshouse compatibility patch is idempotent and refuses changed upstream code', () => {
  const once = patchSource(source);
  assert.equal(patchSource(once), once);
  assert.throws(() => patchSource('upstream changed'), /no changes made/);
  assert.throws(() => patchSource(source + source), /no changes made/);
});
