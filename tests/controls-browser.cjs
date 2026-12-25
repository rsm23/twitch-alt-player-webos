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
        const isClip = url.pathname.startsWith('/clips/');
        return r.fulfill({
          contentType: 'text/html',
          body:
            '<button autofocus>Native</button><main><video></video><aside>' +
            '<div class="r-1xq2hnv" id="bot-msg"><span class="r-19fr07j">Nightbot:</span>Hello</div>' +
            '<div class="r-1xq2hnv" id="mod-msg"><img alt="Moderator" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span class="r-19fr07j">ModUser:</span>Welcome keyword</div>' +
            '<div class="r-1xq2hnv" id="reg-msg"><span class="r-19fr07j">BlockedGuy:</span>Spam</div>' +
            '<div class="r-1xq2hnv" id="extra-msg-1"><span class="r-19fr07j">Viewer1:</span>First chat line</div>' +
            '<div class="r-1xq2hnv" id="extra-msg-2"><span class="r-19fr07j">Viewer2:</span>Second chat line</div>' +
            '<div data-a-target="user-notice-line" id="sub-notice">Someone subscribed!</div>' +
            '</aside></main>' +
            (isVod || isClip
              ? '<script>var v=document.querySelector("video"),t=50;Object.defineProperties(v,{duration:{get:function(){return 600;}},currentTime:{get:function(){return t;},set:function(x){t=x;}}});</script>'
              : '')
        });
      }
      if (r.request().url().includes('gql.twitch.tv')) {
        const body = r.request().postDataJSON();
        if (body && body.query && body.query.includes('TVAddonLive')) {
          const data = {};
          const started = new Date(Date.now() - 90 * 60000).toISOString();
          Object.keys(body.variables || {}).forEach((k, i) => {
            const name = body.variables[k];
            data['u' + i] = {
              login: name,
              stream:
                name === 'other'
                  ? { id: '555', viewersCount: 3200, createdAt: started, game: { name: 'Just Chatting' } }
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

    // Chat upgrades: overlay, animated/zero-width toggles, timestamps, highlights, rate limit, bots, notices, blocked users
    await sendKey(406);
    await click('Chat');
    await click('Floating overlay');
    assert.equal(await page.locator('aside').evaluate((el) => getComputedStyle(el).position), 'fixed');
    await click('Animated emotes');
    assert.equal(await page.evaluate(() => __twitchTVAddons.settings.animatedEmotes), false);
    await click('Zero-width emotes');
    assert.equal(await page.evaluate(() => __twitchTVAddons.settings.zeroWidthEmotes), false);
    await click('Chat timestamps');
    await page.waitForSelector('[data-purple-ts]', { state: 'attached' });
    await click('Highlight keywords');
    await page.locator('#purple-panel input').fill('keyword');
    await press('Enter');
    await page.waitForSelector('#mod-msg[data-purple-highlight]', { state: 'attached' });
    await click('Chat pace limit');
    await page.waitForSelector('#extra-msg-2[data-purple-throttled]', { state: 'attached' });
    await click('Chat pace limit');
    await click('Chat pace limit');
    await click('Chat pace limit');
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

    // Video & Audio: Screen dim, Warm night tint, Video fit, Captions styling
    await press('Escape');
    await click('Video & Audio');
    await click('Screen dim %');
    assert.equal(await page.locator('#purple-dim').isVisible(), true);
    await click('Warm night tint');
    assert.equal(await page.locator('#purple-tint').isVisible(), true);
    await click('Video fit');
    assert.equal(await page.locator('video').evaluate((el) => getComputedStyle(el).objectFit), 'cover');
    await click('Captions size');
    assert.match(await page.locator('head style').last().textContent(), /video::cue\{font-size:24px/);

    // HUD clock, watch timer, corner placement
    await press('Escape');
    await click('Playback');
    await click('HUD clock');
    await click('Watch timer');
    await click('HUD corner');
    await page.waitForFunction(() => document.getElementById('purple-hud').textContent.includes('Watch '));
    assert.equal(await page.locator('#purple-hud').evaluate((el) => el.style.right), '3vw');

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
    assert.match(diagText, /0\.6\.0/);
    assert.match(diagText, /Bypassed \/ Off/);

    // Multiview Pro: Split 70/30, Second quality 720p, Second volume, Main -> Second -> Both
    await press('Escape');
    await click('Multiview');
    await click('PiP corner');
    await click('PiP size');
    await click('Layout'); // Split 50/50
    await click('Layout'); // Split 70/30
    await click('Second quality'); // 720p
    await click('Second volume %'); // 60
    await page.evaluate(() => {
      window.__secCalls = [];
      __twitchAltPlayer.secondary = async (ch, q) => {
        window.__secCalls.push([ch, q]);
        return 'fixture';
      };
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
    assert.deepEqual(await page.evaluate(() => window.__secCalls), [['other', 720]]);
    assert.equal(await page.locator('[data-purple-second]').evaluate((v) => v.style.width), '30vw');
    await sendKey(406);
    await click('Multiview');
    await click('Listen to');
    assert.deepEqual(
      await page.locator('video').evaluateAll((v) => v.map((n) => n.muted)),
      [true, false]
    );
    assert.equal(await page.locator('[data-purple-second]').evaluate((v) => v.volume), 0.6);
    await click('Listen to');
    assert.deepEqual(
      await page.locator('video').evaluateAll((v) => v.map((n) => n.muted)),
      [false, false]
    );
    await click('Stop second');
    assert.equal(await page.locator('video').count(), 1);
    assert.equal(await page.locator('video').evaluate((v) => v.muted), false);

    // Pin reordering + Live status sorting + CH+ channel surfing
    await page.evaluate(() => {
      localStorage['purple.pins'] = JSON.stringify(['example', 'other']);
    });
    await page.reload();
    await sendKey(406);
    await click('Channels');
    await page.waitForFunction(() => document.getElementById('purple-panel').textContent.includes('LIVE'));
    const chanText = await page.locator('#purple-panel').textContent();
    assert.match(chanText, /● LIVE · 3\.2K · Just Chatting/);
    await click('Reorder pins');
    await press('ArrowRight'); // moves 'example' from slot 1 to slot 2 -> ['other', 'example']
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['other', 'example']);
    await press('Escape');
    await press('Escape');
    await press('Escape');
    await Promise.all([page.waitForURL('**/other'), sendKey(427)]);

    // Number key 2 jumps to slot #2 ('example')
    await Promise.all([page.waitForURL('**/example'), sendKey(50)]);

    // VOD speed, Fast-Forward skip & VOD resume bookmark
    await page.evaluate(() => {
      localStorage['purple.vodPos'] = JSON.stringify({ 'v:123456': 185 });
    });
    await page.goto('https://lg.tv.twitch.tv/videos/123456');
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 185);
    await sendKey(406);
    await click('Playback');
    await click('VOD speed');
    assert.equal(await page.locator('video').evaluate((v) => v.playbackRate), 1.25);
    await press('Escape');
    await press('Escape');
    await sendKey(417);
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 215);

    // Clip auto-loop
    await page.goto('https://lg.tv.twitch.tv/clips/FunnyClip123');
    await sendKey(406);
    await click('Playback');
    await click('Auto-loop Clips');
    assert.equal(await page.locator('video').evaluate((v) => v.loop), true);

    // Preferences: UI Language (Français), Menu side (Left), Menu scale, Backup export/import, Reset
    await press('Escape');
    await click('Preferences');
    await click('Menu side');
    assert.equal(await page.locator('#purple-panel').evaluate((el) => el.style.left), '3vw');
    await click('Menu scale');
    assert.equal(await page.locator('#purple-panel').evaluate((el) => el.style.width), '680px');
    await click('Export backup code');
    const backupCode = await page.locator('#purple-panel input').inputValue();
    assert.ok(backupCode.length > 20);
    await press('Escape');
    await click('UI language'); // Français
    assert.match(await page.locator('#purple-panel').textContent(), /Préférences/);
    await click('Réinitialiser tout');
    await click('Confirmer réinitialisation');
    assert.equal(await page.evaluate(() => localStorage.getItem('purple.options')), null);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Auto');
    // Import saved backup code and verify pins & settings restore cleanly!
    await click('Import backup code');
    await page.locator('#purple-panel input').fill(backupCode);
    await press('Enter');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['other', 'example']);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');

    assert.deepEqual(errors, []);
    console.log(
      'Packaged v0.6.0 remote, localization, backup, HUD, chat, pin reorder, VOD/Clips and multiview Pro passed'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
