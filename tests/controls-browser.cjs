const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');
(async () => {
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => {
      if (r.request().isNavigationRequest()) {
        const url = new URL(r.request().url());
        const isVod = url.pathname.startsWith('/videos/');
        return r.fulfill({
          contentType: 'text/html',
          body:
            '<button autofocus>Native</button><main><video></video><aside>' +
            '<div class="r-1xq2hnv" id="bot-msg"><span class="r-19fr07j">Nightbot:</span>Hello</div>' +
            '<div class="r-1xq2hnv" id="mod-msg"><img alt="Moderator" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span class="r-19fr07j">ModUser:</span>Welcome</div>' +
            '<div class="r-1xq2hnv" id="reg-msg"><span class="r-19fr07j">BlockedGuy:</span>Spam</div>' +
            '<div data-a-target="user-notice-line" id="sub-notice">Someone subscribed!</div>' +
            '</aside></main>' +
            (isVod
              ? '<script>var v=document.querySelector("video"),t=50;Object.defineProperties(v,{duration:{get:function(){return 600;}},currentTime:{get:function(){return t;},set:function(x){t=x;}}});</script>'
              : '')
        });
      }
      if (r.request().url().includes('gql.twitch.tv')) {
        const body = r.request().postDataJSON();
        if (body && body.query && body.query.includes('TVAddonLive')) {
          const data = {};
          Object.keys(body.variables || {}).forEach((k, i) => {
            const name = body.variables[k];
            data['u' + i] = {
              login: name,
              stream:
                name === 'other'
                  ? { id: '555', viewersCount: 3200, game: { name: 'Just Chatting' } }
                  : null
            };
          });
          return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
        }
      }
      return r.abort();
    });
    await page.addInitScript({ path: 'dist/app/webOSUserScripts/userScript.js' });
    await page.goto('https://lg.tv.twitch.tv/example');
    const press = (key) => page.keyboard.press(key);
    const sendKey = (keyCode) =>
      page.evaluate(
        (keyCode) => window.dispatchEvent(new KeyboardEvent('keydown', { keyCode, bubbles: true })),
        keyCode
      );
    const click = (name) => page.locator('#purple-panel button').filter({ hasText: name }).first().click();

    // Long-press OK -> Playback -> Quality -> Source
    await page.keyboard.down('Enter');
    await page.waitForSelector('#purple-panel button');
    await page.keyboard.up('Enter');
    await press('Enter');
    await press('ArrowRight');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');
    await page.reload();
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');

    // Red toggles chat
    await sendKey(403);
    assert.equal(await page.locator('aside').isVisible(), false);
    await sendKey(403);

    // Chat filters: bots, floating overlay, Mods & VIPs, hide notices, blocked users, animated emotes
    await sendKey(406);
    await click('Chat');
    await click('Floating overlay');
    assert.equal(await page.locator('aside').evaluate((el) => getComputedStyle(el).position), 'fixed');
    await click('Animated emotes');
    assert.equal(await page.evaluate(() => __twitchTVAddons.settings.animatedEmotes), false);
    await click('Hide common bots');
    await page.waitForSelector('#bot-msg[data-purple-hidden]', { state: 'attached' });
    await click('Hide sub & gift notices');
    await page.waitForSelector('#sub-notice[data-purple-hidden]', { state: 'attached' });
    await click('Mods & VIPs only');
    await page.waitForSelector('#reg-msg[data-purple-hidden]', { state: 'attached' });
    assert.equal(await page.locator('#mod-msg').getAttribute('data-purple-hidden'), null);
    await click('Mods & VIPs only');
    await click('Blocked users');
    await page.locator('#purple-panel input').fill('blockedguy');
    await press('Enter');
    await page.waitForSelector('#reg-msg[data-purple-hidden]', { state: 'attached' });

    // Video & Audio: Screen dim & Video fit
    await press('Escape');
    await click('Video & Audio');
    await click('Screen dim %');
    assert.equal(await page.locator('#purple-dim').isVisible(), true);
    await click('Video fit');
    assert.equal(await page.locator('video').evaluate((el) => getComputedStyle(el).objectFit), 'cover');

    // Channels: Pin, channel profile + per-channel ad-block bypass
    await press('Escape');
    await click('Channels');
    await click('Pin example');
    await click('Remember for');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['example']);
    await click('Channel ad handling');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.shouldHandle('example')), false);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.shouldHandle('other')), true);

    // Sleep timer
    await press('Escape');
    await click('Playback');
    await click('Sleep timer');
    await click('30 minutes');
    assert.ok(await page.evaluate(() => Number(sessionStorage['purple.sleep']) > Date.now()));

    // Diagnostics page
    await press('Escape');
    await press('Escape');
    await sendKey(406);
    await click('Diagnostics');
    const diagText = await page.locator('#purple-panel').textContent();
    assert.match(diagText, /0\.5\.0/);
    assert.match(diagText, /Bypassed \/ Off/);

    // Multiview: PiP corner/size, Main -> Second -> Both -> Main, active audio highlight, Swap
    await press('Escape');
    await click('Multiview');
    await click('PiP corner');
    await click('PiP size');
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
    await sendKey(406);
    await click('Multiview');
    await click('Listen to');
    assert.deepEqual(
      await page.locator('video').evaluateAll((v) => v.map((n) => n.muted)),
      [true, false]
    );
    await click('Listen to');
    assert.deepEqual(
      await page.locator('video').evaluateAll((v) => v.map((n) => n.muted)),
      [false, false]
    );
    await click('Stop second');
    assert.equal(await page.locator('video').count(), 1);
    assert.equal(await page.locator('video').evaluate((v) => v.muted), false);

    // Live status sorting + CH+ channel surfing
    await page.evaluate(() => {
      localStorage['purple.pins'] = JSON.stringify(['example', 'other']);
    });
    await page.reload();
    await sendKey(406);
    await click('Channels');
    await page.waitForFunction(() => document.getElementById('purple-panel').textContent.includes('LIVE'));
    const chanText = await page.locator('#purple-panel').textContent();
    assert.match(chanText, /● LIVE · 3\.2K · Just Chatting/);
    await press('Escape');
    await press('Escape');
    await Promise.all([page.waitForURL('**/other'), sendKey(427)]);

    // Number key 1 jumps directly to pinned #1 ('example')
    await Promise.all([page.waitForURL('**/example'), sendKey(49)]);

    // VOD speed & Fast-Forward skip
    await page.goto('https://lg.tv.twitch.tv/videos/123456');
    await sendKey(406);
    await click('Playback');
    await click('VOD speed');
    assert.equal(await page.locator('video').evaluate((v) => v.playbackRate), 1.25);
    await press('Escape');
    await press('Escape');
    await sendKey(417);
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 80);

    // Two-step Reset all settings
    await sendKey(406);
    await click('Preferences');
    await click('Reset all settings');
    await click('Confirm reset all settings');
    assert.equal(await page.evaluate(() => localStorage.getItem('purple.options')), null);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Auto');

    assert.deepEqual(errors, []);
    console.log('Packaged v0.5.0 remote, ad-block, chat, live surfing, VOD, diagnostics, reset and multiview passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
