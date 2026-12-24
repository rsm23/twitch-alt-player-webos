const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');

(async () => {
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    await context.addCookies([{ name: 'auth-token', value: 'browser-fixture-only', domain: 'lg.tv.twitch.tv', path: '/', secure: true }]);
    const claims = { points: 0, drops: 0 };
    const externalAuth = [];
    const errors = [];
    await context.route('https://lg.tv.twitch.tv/example', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html><html><head><title>TV chat enhancements QA</title><style>body{background:#0e0e10;color:#eee;font:24px sans-serif}main{display:flex}aside{width:600px}video{width:800px;height:450px}button{font:inherit}span{font:inherit}</style></head><body><button id="native-control">Native playback control</button><p id="outside">GlobalEmote outside chat</p><main><video></video><aside><div class="r-1xq2hnv"><span class="r-19fr07j" id="username">GlobalEmote: </span><span id="message" data-a-target="chat-message-text">Hello GlobalEmote ChannelEmote</span></div></aside></main><script>var v=document.querySelector('video');Object.defineProperties(v,{paused:{get:function(){return false}},ended:{get:function(){return false}},readyState:{get:function(){return 4}}});window.nativeText=document.getElementById('message').firstChild;window.originalAPIs={fetch:window.fetch,xhr:window.XMLHttpRequest,worker:window.Worker};document.getElementById('native-control').focus();</script></body></html>` }));
    await context.route('https://api.betterttv.net/**', async route => {
      if (route.request().headers().authorization) externalAuth.push(route.request().url());
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(route.request().url().includes('/emotes/global') ?
        [{ id: 'globalfixture', code: 'GlobalEmote', imageType: 'png' }] : { sharedEmotes: [], channelEmotes: [{ id: 'channelfixture', code: 'ChannelEmote', imageType: 'gif', animated: true }] }) });
    });
    await context.route('https://cdn.betterttv.net/**', route => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=', 'base64') }));
    await context.route('https://gql.twitch.tv/gql', async route => {
      const { query, variables } = route.request().postDataJSON();
      let data;
      if (query.includes('TVAddonChannel')) data = { user: { id: '123', login: 'example' } };
      else if (query.includes('TVAddonBonus')) data = { channel: { self: { communityPoints: { availableClaim: { id: 'bonus' } } } } };
      else if (query.includes('TVAddonClaimBonus')) {
        assert.deepEqual(variables.input, { channelID: '123', claimID: 'bonus' }); claims.points++;
        data = { claimCommunityPoints: { error: null } };
      } else if (query.includes('TVAddonDrops')) data = { currentUser: { id: '9', inventory: { dropCampaignsInProgress: [{ timeBasedDrops: [
        { requiredMinutesWatched: 30, self: { isClaimed: false, currentMinutesWatched: 30, hasPreconditionsMet: true, dropInstanceID: 'earned' } },
        { requiredMinutesWatched: 30, self: { isClaimed: false, currentMinutesWatched: 1, hasPreconditionsMet: true, dropInstanceID: 'unearned' } }
      ] }] } } };
      else if (query.includes('TVAddonClaimDrop')) {
        assert.deepEqual(variables.input, { dropInstanceID: 'earned' }); claims.drops++;
        data = { claimDropRewards: { status: 'ELIGIBLE_FOR_ALL' } };
      } else throw new Error('Unexpected browser fixture query');
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://lg.tv.twitch.tv/example');
    await page.addScriptTag({ content: fs.readFileSync(path.resolve(__dirname, '../app/addons/chat-rewards.js'), 'utf8') });
    await page.waitForFunction(() => document.querySelectorAll('#message [data-twitch-addon] img').length === 2, null, { timeout: 12000 });
    const initial = await page.evaluate(() => ({
      nativeTextPreserved: document.getElementById('message').firstChild === window.nativeText,
      nativeTextUnchanged: window.nativeText.data === 'Hello GlobalEmote ChannelEmote',
      outside: document.getElementById('outside').textContent,
      username: document.getElementById('username').textContent,
      focused: document.activeElement.id,
      visibleSize: getComputedStyle(document.querySelector('#message [data-twitch-addon]')).fontSize,
      images: Array.from(document.querySelectorAll('#message img')).map(img => img.alt),
      apiReferencesPreserved: window.fetch === window.originalAPIs.fetch && window.XMLHttpRequest === window.originalAPIs.xhr && window.Worker === window.originalAPIs.worker
    }));
    assert.equal(initial.nativeTextPreserved, true); assert.equal(initial.nativeTextUnchanged, true);
    assert.equal(initial.outside, 'GlobalEmote outside chat'); assert.equal(initial.username, 'GlobalEmote: ');
    assert.equal(initial.focused, 'native-control'); assert.equal(initial.visibleSize, '24px');
    assert.equal(initial.apiReferencesPreserved, true);
    await page.evaluate(() => { window.nativeText.data = 'Updated GlobalEmote'; });
    await page.waitForFunction(() => document.querySelector('#message [data-twitch-addon]')?.textContent === 'Updated ');
    assert.equal(await page.evaluate(() => document.getElementById('message').firstChild === window.nativeText), true);
    await page.evaluate(() => { const span = document.getElementById('message'); span.textContent = 'Replaced ChannelEmote'; window.nativeText = span.firstChild; });
    await page.waitForFunction(() => document.querySelector('#message img')?.alt === 'ChannelEmote');
    assert.equal(await page.evaluate(() => document.getElementById('message').firstChild === window.nativeText), true);
    await page.waitForFunction(() => window.__twitchTVAddons.pointBonusesClaimed === 1 && window.__twitchTVAddons.dropsClaimed === 1, null, { timeout: 22000 });
    assert.deepEqual(claims, { points: 1, drops: 1 }); assert.deepEqual(externalAuth, []); assert.deepEqual(errors, []);
    await page.evaluate(() => window.__twitchTVAddons.configure({ bttv: false }));
    assert.equal(await page.locator('#message img').count(), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('message')).fontSize), '24px');
    assert.equal(await page.locator('#message').textContent(), 'Replaced ChannelEmote');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'native-control');
    await page.evaluate(() => window.__twitchTVAddons.stop());
    console.log(JSON.stringify({ passed: true, emoteRendering: initial, claims, runtimeErrors: errors, externalAuthLeaks: externalAuth.length }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
