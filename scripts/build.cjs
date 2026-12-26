const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist', 'app');
if (!output.startsWith(root + path.sep) || output !== path.join(root, 'dist', 'app')) throw new Error('Unexpected build output path.');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
fs.cpSync(path.join(root, 'app'), output, { recursive: true });
const core = fs.readFileSync(path.join(root, 'app/playback/hls-core.js'), 'utf8');
const adapter = fs.readFileSync(path.join(root, 'app/webOSUserScripts/userScript.js'), 'utf8');
const addons = fs.readFileSync(path.join(root, 'app/addons/chat-rewards.js'), 'utf8');
const i18n = fs.readFileSync(path.join(root, 'app/addons/i18n.js'), 'utf8');
const viewing = ['viewing', 'session'].map(name => fs.readFileSync(path.join(root, 'app/addons', name + '.js'), 'utf8')).join('\n');
const smartTv = fs.readFileSync(path.join(root, 'app/addons/smart-tv.js'), 'utf8');
fs.writeFileSync(path.join(output, 'webOSUserScripts/userScript.js'), core + '\n' + addons + '\n' + adapter + '\n' + i18n + '\n' + smartTv + '\n' + viewing + '\n' + fs.readFileSync(path.join(root, 'app/addons/controls.js'), 'utf8'));
fs.copyFileSync(path.join(root, 'THIRD_PARTY_NOTICES.txt'), path.join(output, 'THIRD_PARTY_NOTICES.txt'));

const appInfo = JSON.parse(fs.readFileSync(path.join(output, 'appinfo.json'), 'utf8'));
for (const [filename, size] of [[appInfo.icon, 80], [appInfo.largeIcon, 130]]) {
  const png = fs.readFileSync(path.join(output, filename));
  if (!png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) {
    throw new Error(filename + ' must be a ' + size + 'x' + size + ' PNG.');
  }
}
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
console.log('Built ' + output);
