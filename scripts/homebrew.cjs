const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Schema matches webosbrew/webos-homebrew-channel/tools/gen-manifest.js
// and frontend/views/{BrowserPanel,DetailsPanel}.js. Use absolute URLs because
// older Channel versions do not resolve nested relative URLs or icon paths.
function buildRepository(root = path.resolve(__dirname, '..'), baseUrl = process.env.HOMEBREW_BASE_URL, downloadBaseUrl = baseUrl) {
  if (!baseUrl) throw new Error('Set HOMEBREW_BASE_URL to the HTTP(S) directory that will host these files.');
  const base = new URL(baseUrl);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || !base.pathname.endsWith('/')) {
    throw new Error('HOMEBREW_BASE_URL must be an HTTP(S) directory URL ending in /, without credentials or query parameters.');
  }
  const assetUrl = name => new URL(name, base).href;
  const downloadBase = new URL(downloadBaseUrl);
  if (!['http:', 'https:'].includes(downloadBase.protocol) || downloadBase.username || downloadBase.password || downloadBase.search || downloadBase.hash || !downloadBase.pathname.endsWith('/')) {
    throw new Error('Download base must be an HTTP(S) directory URL ending in /, without credentials or query parameters.');
  }
  const info = JSON.parse(fs.readFileSync(path.join(root, 'app/appinfo.json'), 'utf8'));
  const ipkName = `${info.id}_${info.version}_all.ipk`;
  const ipk = fs.readFileSync(path.join(root, 'artifacts', ipkName));
  const icon = fs.readFileSync(path.join(root, 'app', info.largeIcon));
  const manifestName = `${info.id}.manifest.json`;
  const manifest = {
    id: info.id,
    version: info.version,
    type: info.type,
    title: info.title,
    appDescription: info.appDescription,
    iconUri: new URL('icon.png', downloadBase).href,
    rootRequired: false,
    ipkUrl: new URL(ipkName, downloadBase).href,
    ipkHash: { sha256: crypto.createHash('sha256').update(ipk).digest('hex') },
  };
  const repository = {
    paging: { page: 1, count: 1, maxPage: 1, itemsTotal: 1 },
    packages: [{
      id: info.id,
      title: manifest.title,
      iconUri: manifest.iconUri,
      manifestUrl: assetUrl(manifestName),
      shortDescription: 'Twitch TV with alternate playback, BetterTTV emotes and automatic claims for available channel-point bonuses and earned Drops.',
    }],
  };
  const output = path.join(root, 'dist', 'homebrew');
  fs.mkdirSync(output, { recursive: true });
  // Write only the current release, with the checksum taken from its exact bytes.
  const files = new Map([
    ['apps.json', Buffer.from(JSON.stringify(repository, null, 2) + '\n')],
    [manifestName, Buffer.from(JSON.stringify(manifest, null, 2) + '\n')],
    ['icon.png', icon],
    [ipkName, ipk],
  ]);
  const noticesPath = path.join(root, 'THIRD_PARTY_NOTICES.txt');
  if (fs.existsSync(noticesPath)) files.set('THIRD_PARTY_NOTICES.txt', fs.readFileSync(noticesPath));
  for (const [name, data] of files) fs.writeFileSync(path.join(output, name), data);
  return { output, manifest, repository, files };
}

if (require.main === module) {
  try {
    const result = buildRepository();
    console.log(`Homebrew repository ${result.manifest.version}: ${result.output}`);
    console.log(`SHA-256: ${result.manifest.ipkHash.sha256}`);
  } catch (error) {
    console.error(error.message + '\nBuild the IPK first with npm run package.');
    process.exitCode = 1;
  }
}

module.exports = { buildRepository };
