const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');
(async () => {
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) =>
      r.request().isNavigationRequest()
        ? r.fulfill({
            contentType: 'text/html',
            body: '<button autofocus>Native</button><main><video></video><aside><div class="r-1xq2hnv"><span class="r-19fr07j">Nightbot:</span>Hello</div></aside></main>'
          })
        : r.abort()
    );
    await page.addInitScript({ path: 'dist/app/webOSUserScripts/userScript.js' });
    await page.goto('https://lg.tv.twitch.tv/example');
    const press = (key) => page.keyboard.press(key);
    const color = (keyCode) =>
      page.evaluate(
        (keyCode) => window.dispatchEvent(new KeyboardEvent('keydown', { keyCode, bubbles: true })),
        keyCode
      );
    const click = (name) => page.locator('#purple-panel button').filter({ hasText: name }).first().click();
    await page.keyboard.down('Enter');
    await page.waitForSelector('#purple-panel button');
    await page.keyboard.up('Enter');
    await press('Enter');
    await press('ArrowRight');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');
    await page.reload();
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');
    await color(403);
    assert.equal(await page.locator('aside').isVisible(), false);
    await color(403);
    await color(406);
    await click('Chat');
    await click('Hide common bots');
    await page.waitForSelector('[data-purple-hidden]', { state: 'attached' });
    await press('Escape');
    await click('Channels');
    await click('Pin example');
    await click('Remember for');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['example']);
    await press('Escape');
    await click('Playback');
    await click('Sleep timer');
    await click('30 minutes');
    assert.ok(await page.evaluate(() => Number(sessionStorage['purple.sleep']) > Date.now()));
    await press('Escape');
    await click('Multiview');
    await click('Layout');
    await page.evaluate(() => {
      __twitchAltPlayer.secondary = async () => 'fixture';
      HTMLMediaElement.prototype.play = async function () {};
      Object.defineProperty(HTMLMediaElement.prototype, 'src', { set() {} });
      Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
        get() {
          return 4;
        }
      });
    });
    await click('Second channel');
    await page.locator('#purple-panel input').fill('other');
    await press('Enter');
    await page.waitForSelector('[data-purple-second]');
    await color(406);
    await click('Multiview');
    await click('Listen to');
    assert.deepEqual(await page.locator('video').evaluateAll((v) => v.map((n) => n.muted)), [true, false]);
    await click('Stop second');
    assert.equal(await page.locator('video').count(), 1);
    assert.equal(await page.locator('video').evaluate((v) => v.muted), false);
    assert.deepEqual(errors, []);
    console.log('Packaged remote, settings, chat, timer and mock multiview passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
