// One-time compatibility fix for the Glasshouse version installed on the TV.
// Run on the TV with --apply. No app, service or TV restart is done here.
const fs = require('node:fs');
const vm = require('node:vm');
const appId = 'org.twitch.altplayer.tv';
const original = "icon: a.icon ? '/api/home/icon?id=' + encodeURIComponent(a.id) : null";
const replacement = "icon: a.icon ? '/api/home/icon?id=' + encodeURIComponent(a.id) + (a.id === '" + appId + "' ? '&v=' + encodeURIComponent(a.icon) : '') : null";

function patchSource(source) {
  if (source.includes(replacement)) return source;
  if (source.split(original).length !== 2) throw new Error('Unrecognized Glasshouse icon code; no changes made.');
  const patched = source.replace(original, replacement);
  new vm.Script(patched);
  return patched;
}

if (require.main === module) {
  try {
    const filename = '/var/lib/tvweb/lib/home.js';
    const backup = filename + '.before-violet-icon-fix';
    const source = fs.readFileSync(filename, 'utf8');
    const patched = patchSource(source);
    if (patched === source) console.log('Glasshouse already uses a versioned URL for this app.');
    else if (!process.argv.includes('--apply')) console.log('Compatible Glasshouse found. Use --apply on the TV to back up and update it.');
    else {
      fs.copyFileSync(filename, backup, fs.constants.COPYFILE_EXCL);
      fs.writeFileSync(filename, patched);
      console.log('Updated only Violet No Ads icon URL. Original saved at ' + backup);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { patchSource };
