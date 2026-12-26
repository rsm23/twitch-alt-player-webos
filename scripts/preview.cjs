const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

function browserOptions() {
  const cache = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const bundled = chromium.executablePath();
  if (fs.existsSync(bundled)) return {};
  const candidates = fs.existsSync(cache) ? fs.readdirSync(cache).filter(x => /^chromium-\d+$/.test(x)).sort().reverse() : [];
  for (const item of candidates) {
    const exe = path.join(cache, item, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(exe)) return { executablePath: exe };
  }
  return { channel: 'chrome' };
}
module.exports = { browserOptions };

if (require.main === module) (async () => {
  const channel = process.argv[2] || '';
  if (channel && !/^[a-zA-Z0-9_]{1,25}$/.test(channel)) throw new Error('Use a Twitch channel login.');
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: false });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await context.addInitScript({ content: ['app/playback/hls-core.js', 'app/addons/chat-rewards.js', 'app/webOSUserScripts/userScript.js', 'app/addons/i18n.js', 'app/addons/smart-tv.js', 'app/addons/viewing.js', 'app/addons/session.js', 'app/addons/controls.js'].map(file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')).join('\n') });
  const page = await context.newPage();
  await page.goto('https://lg.tv.twitch.tv/' + channel);
  console.log('Opened Twitch TV with the alternate playback adapter. Close the browser to finish.');
})().catch(error => { console.error(error); process.exitCode = 1; });
