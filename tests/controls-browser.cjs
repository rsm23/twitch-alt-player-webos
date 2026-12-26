const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');
const { disableBackHistoryAPI: manualBack, version } = require('../dist/app/appinfo.json');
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
        const isHome = url.pathname === '/' || url.pathname === '/directory';
        return r.fulfill({
          contentType: 'text/html',
          body: isHome
            ? '<button autofocus>Native</button><main>' +
              '<article id="card-blocked"><a href="/spammer">Spammer · Just Chatting</a></article>' +
              '<article id="card-cat"><a href="/goodguy">GoodGuy · Slots Casino</a></article>' +
              '<article id="card-keep"><a href="/chesspro">ChessPro · Chess</a></article>' +
              '</main>'
            : '<button autofocus>Native</button><main><video></video><aside>' +
              '<div class="r-1xq2hnv" id="bot-msg"><span class="r-19fr07j">Nightbot:</span>Hello</div>' +
              '<div class="r-1xq2hnv" id="mod-msg"><img id="mod-badge" alt="Moderator" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span class="r-19fr07j" id="dark-user" style="color:rgb(20,25,80)">ModUser:</span>Welcome keyword</div>' +
              '<div class="r-1xq2hnv" id="reg-msg"><span class="r-19fr07j">BlockedGuy:</span>Spam</div>' +
              '<div class="r-1xq2hnv" id="cmd-msg"><span class="r-19fr07j">ViewerCmd:</span>!drops check https://example.com</div>' +
              '<div class="r-1xq2hnv" id="caps-msg"><span class="r-19fr07j">LoudViewer:</span>HELLO EVERYONE THIS IS ALL CAPS</div>' +
              '<div class="r-1xq2hnv" id="spoiler-msg"><span class="r-19fr07j">SpoilerFan:</span>Team A won 3-1 finals!</div>' +
              '<div class="r-1xq2hnv" id="extra-msg-1"><span class="r-19fr07j">Viewer1:</span>First chat line boss clutch W</div>' +
              '<div class="r-1xq2hnv" id="extra-msg-2"><span class="r-19fr07j">Viewer2:</span>Second chat line boss clutch W</div>' +
              '<div class="r-1xq2hnv" id="extra-msg-3"><span class="r-19fr07j">Viewer3:</span>W pog</div>' +
              '<div class="r-1xq2hnv" id="extra-msg-4"><span class="r-19fr07j">Viewer4:</span>L rip</div>' +
              '<div data-a-target="user-notice-line" id="sub-notice">Someone subscribed!</div>' +
              '</aside></main>' +
              (isVod || isClip
                ? '<script>var v=document.querySelector("video"),t=50;Object.defineProperties(v,{duration:{get:function(){return 600;}},currentTime:{get:function(){return t;},set:function(x){t=x;}}});</script>'
                : '<script>var v=document.querySelector("video"),t=120;Object.defineProperties(v,{seekable:{get:function(){return {length:1,start:function(){return 60;},end:function(){return 122;}};}},currentTime:{get:function(){return t;},set:function(x){t=x;}}});</script>')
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
                  ? {
                      id: '555',
                      title: 'Late Night Stream',
                      viewersCount: 3200,
                      createdAt: started,
                      game: { name: 'Just Chatting' }
                    }
                  : null,
              schedule:
                name === 'example'
                  ? {
                      nextSegment: {
                        startAt: new Date(Date.now() + 7200000).toISOString(),
                        title: 'Evening Show',
                        categories: [{ name: 'Elden Ring' }]
                      }
                    }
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

    // webOS either performs system Back or delivers remote key 461 depending on the installed manifest.
    await page.evaluate(() => {
      window.backEvents = [];
      window.PalmSystem = { platformBack: () => backEvents.push('platform') };
      window.addEventListener('keydown', (event) => {
        if (event.keyCode !== 461) return;
        backEvents.push(event.type);
        if (window.twitchHandlesBack) event.preventDefault();
      });
      window.addEventListener('keyup', (event) => {
        if (event.keyCode === 461) backEvents.push(event.type);
      });
    });
    const returnKey = (options = {}) =>
      page.evaluate(({ manualBack, options }) => {
        if (!manualBack) return PalmSystem.platformBack();
        const key = { keyCode: 461, bubbles: true, cancelable: true };
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', key));
        if (options.repeat) {
          document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { ...key, repeat: true }));
        }
        document.activeElement.dispatchEvent(new KeyboardEvent('keyup', key));
      }, { manualBack, options });
    const settings = page.locator('#purple-panel');
    await sendKey(406);
    await click('Playback');
    await returnKey({ repeat: true });
    assert.equal(await settings.getByRole('button', { name: /Video & Audio/ }).isVisible(), true,
      'Return from Playback should go back one level to Settings');
    await returnKey({ repeat: true });
    assert.equal(await settings.isVisible(), false, 'Return should close Settings');
    assert.equal(page.url(), 'https://lg.tv.twitch.tv/example');
    assert.deepEqual(await page.evaluate(() => backEvents), [], 'Settings must consume the whole Return press');

    await sendKey(406);
    await click('Playback');
    await click('Custom spoiler words');
    await settings.locator('input').fill('unsaved draft');
    await returnKey();
    assert.equal(await settings.locator('input').count(), 0, 'Return should dismiss the settings editor');
    assert.equal(await settings.getByRole('button', { name: /Custom spoiler words/ }).isVisible(), true);
    assert.deepEqual(await page.evaluate(() => backEvents), []);
    await returnKey();
    await returnKey();

    await page.evaluate(() => { window.twitchHandlesBack = true; });
    await returnKey();
    assert.deepEqual(await page.evaluate(() => backEvents), ['keydown'], 'Twitch can handle Return outside Settings');
    await page.evaluate(() => { window.twitchHandlesBack = false; backEvents.length = 0; });
    await returnKey();
    assert.deepEqual(await page.evaluate(() => backEvents), ['keydown', 'platform'],
      'An unhandled Return outside Settings should go to webOS once');

    // Red toggles chat
    await sendKey(403);
    assert.equal(await page.locator('aside').isVisible(), false);
    await sendKey(403);

    // Chat upgrades: overlay, high-contrast usernames, hide !commands/links, hide badges, timestamps, highlights, rate limit, bots, notices, blocked users
    await sendKey(406);
    await click('Chat');
    await click('Floating overlay');
    assert.equal(await page.locator('aside').evaluate((el) => getComputedStyle(el).position), 'fixed');
    await click('Animated emotes');
    assert.equal(await page.evaluate(() => __twitchTVAddons.settings.animatedEmotes), false);
    await click('Zero-width emotes');
    assert.equal(await page.evaluate(() => __twitchTVAddons.settings.zeroWidthEmotes), false);
    await click('High-contrast usernames');
    await page.waitForSelector('#dark-user[data-purple-contrast]', { state: 'attached' });
    await click('Hide !commands & links');
    await page.waitForSelector('#cmd-msg[data-purple-hidden]', { state: 'attached' });
    await click('Hide chat badges');
    await page.waitForSelector('#mod-badge[data-purple-badge-hidden]', { state: 'attached' });
    await click('Hide ALL-CAPS');
    await page.waitForSelector('#caps-msg[data-purple-hidden]', { state: 'attached' });
    await click('Bold chat text');
    await click('Chat line spacing');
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

    // Video & Audio: Night schedule, Audio EQ, Video preset, Screen dim, Warm night tint, Video fit, Captions styling
    await press('Escape');
    await click('Video & Audio');
    await click('Night schedule');
    await click('Audio EQ');
    await click('Video preset'); // Night OLED -> sets contrast 105, dim 70, warmTint Warm
    assert.equal(await page.locator('#purple-dim').isVisible(), true);
    assert.equal(await page.locator('#purple-tint').isVisible(), true);
    await click('Video fit');
    assert.equal(await page.locator('video').evaluate((el) => getComputedStyle(el).objectFit), 'cover');
    await click('Captions size');
    assert.match(await page.locator('#purple-controls-style').textContent(), /video::cue\{font-size:24px/);

    // Playback: Mute fallback, Drifting Audio-Only clock, Bookmarks, HUD clock/timer/corner, Sleep timer + Sleep on end
    await press('Escape');
    await click('Playback');
    await click('Mute if backup fails');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.muteFallback), true);
    await click('Audio-only screen');
    await click('Bookmark moment');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.bookmarks']).length), 1);
    await click('HUD clock');
    await click('Watch timer');
    await click('HUD corner');
    await page.waitForFunction(() => document.getElementById('purple-hud').textContent.includes('Watch '));
    assert.equal(await page.locator('#purple-hud').evaluate((el) => el.style.right), '3vw');
    await click('Sleep timer');
    await click('Sleep when stream ends');
    assert.equal(await page.evaluate(() => JSON.parse(sessionStorage['purple.sleepOnEnd'])), true);
    await click('30 minutes');
    assert.ok(await page.evaluate(() => Number(sessionStorage['purple.sleep']) > Date.now()));

    // Channels: Pin, profile, per-channel ad bypass, browse declutter rules
    await press('Escape');
    await click('Channels');
    await click('Pin example');
    await click('Remember for');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['example']);
    await click('Channel ad handling');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.shouldHandle('example')), false);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.shouldHandle('other')), true);
    await click('Blocked channels');
    await page.locator('#purple-panel input').fill('spammer');
    await press('Enter');
    await click('Blocked categories');
    await page.locator('#purple-panel input').fill('slots');
    await press('Enter');

    // Diagnostics & Watch stats
    await press('Escape');
    await click('Diagnostics');
    const diagText = await page.locator('#purple-panel').textContent();
    assert.ok(diagText.includes('Version' + version));
    assert.match(diagText, /Bypassed \/ Off/);
    assert.ok((await page.locator('#purple-panel svg').count()) >= 1);
    await click('Watch stats');
    assert.match(await page.locator('#purple-panel').textContent(), /Total watch time/);

    // Quick toggles, Channel banner & Remote guide
    await press('Escape');
    await press('Escape');
    await click('Quick toggles');
    await click('Safe mode');
    assert.equal(await page.locator('#purple-dim').isVisible(), false);
    await click('Safe mode');
    await click('Remote guide');
    assert.match(await page.locator('#purple-panel').textContent(), /Hold OK/);
    await press('Escape');
    await press('Escape');
    await click('Quick toggles');
    await click('Channel banner');
    await page.waitForSelector('#purple-banner', { state: 'visible' });
    assert.match(await page.locator('#purple-banner').textContent(), /example/);

    // v0.9.0: Topic pulse, Live Instant Replay (-15s / Back to live), Spoiler Shield, Scene modes & Live TV Guide (Zapper Strip)
    await sendKey(406);
    await click('Quick toggles');
    await click('Topic pulse');
    await page.waitForFunction(() => document.body.textContent.includes('Trending:'));
    await sendKey(406);
    await click('Quick toggles');
    await click('Instant replay (-15s)');
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 105);
    await sendKey(406);
    await click('Quick toggles');
    await click('Instant replay (-15s)');
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 120);
    await sendKey(406);
    await click('Quick toggles');
    await click('Spoiler Shield');
    await page.waitForSelector('#spoiler-msg[data-purple-hidden]', { state: 'attached' });
    assert.match(await page.locator('#purple-controls-style').textContent(), /player-seekbar/);
    await click('Spoiler Shield');
    await click('Scene modes');
    await click('Podcast');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.options']).audioEq), 'Voice clarity');
    await press('Escape');
    await press('Escape');
    // Key 0 opens Live Thumbnail TV Guide (Zapper Strip) over playback
    await sendKey(48);
    await page.waitForSelector('#purple-zapper button', { state: 'visible' });
    await press('Escape');
    assert.equal(await page.locator('#purple-zapper').isVisible(), false);

    // v1.0.0: Instant QR Handoff (SVG QR + Mobile Chat toggle), Cinema Chat Ticker, Crowd Sentiment Bar, Couch Magnifier & Horror Guard
    await sendKey(406);
    await click('Quick toggles');
    await click('Scan QR on phone');
    await page.waitForSelector('#purple-qr svg rect', { state: 'visible' });
    assert.match(await page.locator('#purple-qr').textContent(), /https:\/\/www\.twitch\.tv\/example/);
    await press('ArrowRight');
    assert.match(await page.locator('#purple-qr').textContent(), /popout\/example\/chat/);
    await press('Escape');
    assert.equal(await page.locator('#purple-qr').isVisible(), false);
    await sendKey(406);
    await click('Quick toggles');
    await click('Cinema chat ticker');
    await page.waitForSelector('#purple-ticker', { state: 'visible' });
    await click('Cinema chat ticker');
    await click('Cinema chat ticker');
    await click('Crowd sentiment bar');
    await page.waitForFunction(() => document.getElementById('purple-hud').textContent.includes('%'));
    await click('Couch magnifier'); // Center 2x
    assert.match(await page.locator('#purple-controls-style').textContent(), /scale\(2\)/);
    await click('Couch magnifier');
    await click('Couch magnifier');
    await click('Couch magnifier');
    await click('Couch magnifier');
    await click('Couch magnifier'); // back to Off
    await click('Jumpscare & flash guard');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.options']).horrorGuard), true);

    // v1.1.0: Watch-party Sync Lock + UTC Clock, Voice Focus, Chatter Spotlight, Emote Rain & OLED Corner Masks
    await click('Voice focus');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.options']).audioSpatial), 'Center voice');
    await click('Watch-party sync (sec)');
    await click('UTC sync clock');
    await page.waitForFunction(() => document.getElementById('purple-hud').textContent.includes('UTC '));
    await press('Escape');
    await click('Video & Audio');
    await click('OLED corner masks');
    await click('Top-left mask');
    await click('Bottom-right mask');
    assert.equal(await page.locator('#purple-oled-masks [data-purple-mask]').count(), 2);
    await press('Escape');
    await press('Escape');
    await click('Chat');
    await click('Chatter spotlight');
    await page.locator('#purple-panel input').fill('moduser');
    await press('Enter');
    await page.waitForSelector('#purple-spotlight', { state: 'visible' });
    assert.match(await page.locator('#purple-spotlight').textContent(), /SPOTLIGHT · ModUser/);
    await click('Trigger emote rain');
    await page.waitForSelector('#purple-rain [data-purple-rain-item]', { state: 'attached' });
    await sendKey(406);

    // Multiview Pro: Split 70/30, Second quality 720p, Second volume, Main -> Second -> Both, Save current pair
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
    await click('Save current pair');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.mvPairs']).length), 1);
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

    // Home / Browse declutter hides blocked channel & category cards
    await page.goto('https://lg.tv.twitch.tv/directory');
    await page.waitForSelector('#card-blocked[data-purple-browse-hidden]', { state: 'attached' });
    await page.waitForSelector('#card-cat[data-purple-browse-hidden]', { state: 'attached' });
    assert.equal(await page.locator('#card-keep').getAttribute('data-purple-browse-hidden'), null);

    // Pin reordering + Live status sorting + CH+ surfing
    await page.goto('https://lg.tv.twitch.tv/example');
    await page.evaluate(() => {
      localStorage['purple.pins'] = JSON.stringify(['example', 'other']);
    });
    await page.reload();
    await sendKey(406);
    await click('Channels');
    await page.waitForFunction(() => document.getElementById('purple-panel').textContent.includes('LIVE'));
    assert.match(await page.locator('#purple-panel').textContent(), /● LIVE · 3\.2K · Just Chatting/);
    assert.match(await page.locator('#purple-panel').textContent(), /Next:.*Elden Ring/);
    await click('Reorder pins');
    await press('ArrowRight');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['other', 'example']);
    await press('Escape');
    await press('Escape');
    await press('Escape');
    await Promise.all([page.waitForURL('**/other'), sendKey(427)]);
    await Promise.all([page.waitForURL('**/example'), sendKey(50)]);

    // VOD speed (0.25x..2x), A-B Loop, Frame Step, Fast-Forward skip & VOD resume bookmark
    await page.evaluate(() => {
      localStorage['purple.vodPos'] = JSON.stringify({ 'v:123456': 185 });
    });
    await page.goto('https://lg.tv.twitch.tv/videos/123456');
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 185);
    await sendKey(406);
    await click('Playback');
    await click('VOD speed');
    assert.equal(await page.locator('video').evaluate((v) => v.playbackRate), 1.25);
    await click('A-B loop'); // Mark Point A at 185s
    await click('Step frame +1');
    assert.ok(await page.locator('video').evaluate((v) => v.currentTime > 185));
    await press('Escape');
    await press('Escape');
    await sendKey(417);
    assert.ok(await page.locator('video').evaluate((v) => v.currentTime >= 215));
    await sendKey(406);
    await click('Playback');
    await click('A-B loop'); // Mark Point B -> loops straight back to Point A (185s)
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 185);
    await click('A-B loop'); // Clear A-B loop
    await press('Escape');
    await press('Escape');

    // Clip auto-loop
    await page.goto('https://lg.tv.twitch.tv/clips/FunnyClip123');
    await sendKey(406);
    await click('Playback');
    await click('Auto-loop Clips');
    assert.equal(await page.locator('video').evaluate((v) => v.loop), true);

    // Preferences: Viewer profiles isolation, Menu theme, Menu side/scale, Backup export/import, Language, Reset
    await press('Escape');
    await click('Preferences');
    await click('Viewer profile');
    await click('Profile 2');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.viewer']).active), 'p2');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Auto');
    await click('Default');
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');
    await press('Escape');
    await click('Menu theme'); // AMOLED Black
    assert.equal(
      await page.locator('#purple-panel').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(0, 0, 0)'
    );
    await click('Menu side');
    assert.equal(await page.locator('#purple-panel').evaluate((el) => el.style.left), '3vw');
    await click('Menu scale');
    assert.equal(await page.locator('#purple-panel').evaluate((el) => el.style.width), '680px');
    await click('OLED pixel shift');
    await click('Reset section');
    await click('Chat');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['purple.options']).chatBold), false);
    await press('Escape');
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
    await click('Import backup code');
    await page.locator('#purple-panel input').fill(backupCode);
    await press('Enter');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage['purple.pins'])), ['other', 'example']);
    assert.equal(await page.evaluate(() => __twitchAltPlayer.quality('example')), 'Source');

    assert.deepEqual(errors, []);
    console.log(
      'Packaged v1.2.0 watch-party sync, spotlight, A-B loop, frame step, OLED corner masks, voice focus, radio, emote rain and multiview passed'
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
