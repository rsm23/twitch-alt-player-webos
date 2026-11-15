const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { buildRepository } = require('./homebrew.cjs');

const repository = 'rsm23/violet-no-ads-webos';
function gh(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || 'GitHub command failed.');
  return result.stdout.trim();
}

try {
  const root = path.resolve(__dirname, '..');
  const info = JSON.parse(fs.readFileSync(path.join(root, 'app/appinfo.json'), 'utf8'));
  const tag = `v${info.version}`;
  const base = `https://github.com/${repository}/releases/`;
  // Catalog stays stable. IPK points to its immutable version, so an older
  // fetched manifest remains installable after a newer release is published.
  const { output, files, manifest } = buildRepository(root, base + 'latest/download/', base + `download/${tag}/`);
  const notes = [
    `${info.title} ${info.version} for LG webOS.`,
    '',
    'Add this URL in Homebrew Channel > Settings > Add Repository:',
    base + 'latest/download/apps.json',
    '',
    'Preserves Twitch TV navigation, chat and player controls. Includes alternate playback during detected ads, BetterTTV emotes, available channel-point bonus claims and eligible earned Drop claims.',
    'Ad avoidance depends on the alternate stream remaining available. Game-account linking and the required watch time still apply to Drops.',
    '',
    `IPK SHA-256: ${manifest.ipkHash.sha256}`,
    '',
    'The development repository remains private. This release contains the install package, catalog, manifest, icon and third-party notices.',
    'Installing does not launch the app.',
  ].join('\n');
  const notesPath = path.join(output, 'release-notes.md');
  fs.writeFileSync(notesPath, notes + '\n');
  if (process.argv.includes('--dry-run')) {
    console.log(`Prepared ${tag}: ${[...files.keys()].join(', ')}`);
  } else {
    const repo = JSON.parse(gh(['repo', 'view', repository, '--json', 'isPrivate,nameWithOwner']));
    if (repo.isPrivate || repo.nameWithOwner !== repository) throw new Error('Download repository must be the expected separate public repository.');
    // Draft first: the stable catalog only changes after all assets upload.
    gh(['release', 'create', tag, '--repo', repository, '--draft', '--title', `${info.title} ${info.version}`, '--notes-file', notesPath, ...[...files.keys()].map(name => path.join(output, name))]);
    console.log(gh(['release', 'edit', tag, '--repo', repository, '--draft=false', '--latest']));
    console.log(base + 'latest/download/apps.json');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
