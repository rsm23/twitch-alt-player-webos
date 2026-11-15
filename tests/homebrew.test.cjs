const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildRepository } = require('../scripts/homebrew.cjs');

test('Homebrew catalog resolves to the exact current package and matching checksum', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'violet-homebrew-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'app'));
  fs.mkdirSync(path.join(root, 'artifacts'));
  const info = { id: 'org.twitch.altplayer.tv', version: '0.10.0', title: 'No Ads Purple', type: 'web', largeIcon: 'icon.png', appDescription: 'Example' };
  fs.writeFileSync(path.join(root, 'app/appinfo.json'), JSON.stringify(info));
  fs.writeFileSync(path.join(root, 'app/icon.png'), 'icon bytes');
  const current = Buffer.from('current version package bytes');
  fs.writeFileSync(path.join(root, 'artifacts/org.twitch.altplayer.tv_0.10.0_all.ipk'), current);
  fs.writeFileSync(path.join(root, 'artifacts/org.twitch.altplayer.tv_0.9.9_all.ipk'), 'older version');
  for (const base of ['http://192.0.2.1:8765/', 'https://github.com/example/downloads/releases/latest/download/']) {
    const { repository, files } = buildRepository(root, base);
    const entry = repository.packages[0];
    const manifest = JSON.parse(files.get(entry.manifestUrl.slice(base.length)));
    assert.equal(manifest.version, info.version);
    assert.equal(manifest.title, info.title);
    assert.equal(entry.title, info.title);
    assert.equal(manifest.ipkUrl, base + 'org.twitch.altplayer.tv_0.10.0_all.ipk');
    assert.deepEqual(files.get(manifest.ipkUrl.slice(base.length)), current);
    assert.equal(manifest.ipkHash.sha256, crypto.createHash('sha256').update(current).digest('hex'));
    assert.equal(entry.iconUri, base + 'icon.png');
    assert.equal(manifest.rootRequired, false);
    assert.equal(files.size, 4);
  }
  const stable = 'https://github.com/example/downloads/releases/latest/download/';
  const pinned = 'https://github.com/example/downloads/releases/download/v0.10.0/';
  fs.writeFileSync(path.join(root, 'THIRD_PARTY_NOTICES.txt'), 'Attribution');
  const release = buildRepository(root, stable, pinned);
  assert.equal(release.repository.packages[0].manifestUrl, stable + 'org.twitch.altplayer.tv.manifest.json');
  assert.equal(release.manifest.ipkUrl, pinned + 'org.twitch.altplayer.tv_0.10.0_all.ipk');
  assert.equal(release.repository.packages[0].iconUri, pinned + 'icon.png');
  assert.equal(release.files.get('THIRD_PARTY_NOTICES.txt').toString(), 'Attribution');
  assert.deepEqual([...release.files.keys()].sort(), ['THIRD_PARTY_NOTICES.txt', 'apps.json', 'icon.png', 'org.twitch.altplayer.tv.manifest.json', 'org.twitch.altplayer.tv_0.10.0_all.ipk'].sort());
});

test('Homebrew URLs reject credentials, unsupported protocols and ambiguous bases', () => {
  for (const base of ['file:///tmp/', 'https://user:secret@example.com/', 'https://example.com/release', 'https://example.com/?token=secret']) {
    assert.throws(() => buildRepository('/unused', base), /HOMEBREW_BASE_URL/);
  }
});

