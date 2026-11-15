const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').resolve(__dirname, '../app/launch.js'), 'utf8');
function launch(params) {
  let destination;
  vm.runInNewContext(source, { window: { webOSSystem: { launchParams: params }, location: { replace: x => { destination = x; } } }, setTimeout: () => {}, document: {} });
  return destination;
}
test('normal launch and missing or malformed parameters open Twitch home', () => {
  for (const params of [undefined, {}, '{}', '', '{invalid']) assert.equal(launch(params), 'https://lg.tv.twitch.tv/');
});
test('channel deep links accept object and JSON launch parameters', () => {
  assert.equal(launch({ channel: 'twitch' }), 'https://lg.tv.twitch.tv/twitch');
  assert.equal(launch('{"channel":"twitch"}'), 'https://lg.tv.twitch.tv/twitch');
});
test('launch parameters cannot redirect to another host or inject a path', () => {
  for (const channel of ['https://example.com', '//example.com', '../login', 'a?token=x', null, 123]) {
    assert.equal(launch({ channel }), 'https://lg.tv.twitch.tv/');
  }
});
