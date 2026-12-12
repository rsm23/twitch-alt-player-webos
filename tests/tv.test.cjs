const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

for (const [env, expected] of [
  [{}, /Set TV_HOST/],
  [{ TV_HOST: '   ' }, /Set TV_HOST/],
  [{ TV_HOST: 'tv.example.invalid' }, /Set TV_SSH_KEY or TV_PASSWORD/],
]) {
  test(`TV helper stops before connecting without explicit configuration (${JSON.stringify(env)})`, () => {
    const script = path.join(__dirname, '../scripts/tv.cjs');
    const result = spawnSync(process.execPath, [script, 'info'], { env, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, expected);
  });
}
