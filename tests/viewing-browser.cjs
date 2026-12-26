const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');
(async () => {
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.clock.install({ time: new Date('2026-03-20T14:00:00Z') });
    await page.clock.pauseAt(new Date('2026-03-20T14:00:02Z'));
    await page.route('**/*', async (r) => {
      if (r.request().isNavigationRequest())
        return r.fulfill({
          contentType: 'text/html',
          body: `<main><video muted></video><button aria-label="Afficher le chat" onclick="document.querySelector('aside').innerHTML='<div class=r-1xq2hnv>hello dragon</div><div class=r-1xq2hnv>blockedterm</div>';this.remove()">Chat</button><aside></aside></main>
 <script>
 const v=document.querySelector('video');let pos=100,frames=1;
 Object.defineProperties(v,{currentTime:{get:()=>pos,set:n=>pos=n},duration:{get:()=>location.pathname.includes('videos')?7200:Infinity},paused:{get:()=>false},readyState:{get:()=>4},videoWidth:{get:()=>1920},videoHeight:{get:()=>1080},buffered:{get:()=>({length:1,start:()=>70,end:()=>180})},seekable:{get:()=>({length:1,start:()=>70,end:()=>180})}});
 v.getVideoPlaybackQuality=()=>({totalVideoFrames:frames});
 window.testVideo={advance:()=>{pos++;frames+=30},jump:n=>pos=n};
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(source,...args){if(source!==v)return draw.call(this,source,...args);if(window.deny)throw Error('denied');this.fillStyle='#eee';this.fillRect(0,0,this.canvas.width,this.canvas.height);};
 </script>`
        });
      if (!r.request().url().includes('gql.twitch.tv')) return r.abort();
      const req = r.request().postDataJSON();
      const data = {};
      if (req.query.includes('PurpleArchive'))
        return r.fulfill({
          json: {
            data: {
              user: {
                videos: {
                  edges: [{ node: { id: '321', createdAt: '2026-03-20T13:00:00Z', lengthSeconds: 7200 } }]
                }
              }
            }
          }
        });
      for (const [k, name] of Object.entries(req.variables))
        data['u' + k.slice(1)] = {
          login: name,
          stream: { id: '1', game: { name: 'Chess' }, viewersCount: 200 }
        };
      return r.fulfill({ json: { data } });
    });
    await page.addInitScript(() => {
      if (!localStorage['purple.options']) {
        localStorage['purple.options'] = JSON.stringify({
          chatOverlay: true,
          smartChat: true,
          words: 'blockedterm',
          ghost: true,
          staticDim: 25,
          gameAware: true,
          replayDirector: 'Offer',
          green: 'What did I miss?',
          yellow: 'Instant replay',
          reelEnabled: true,
          learning: true,
          channelBanner: false
        });
        localStorage['purple.pins'] = JSON.stringify(['a', 'b', 'c']);
        localStorage['purple.gameRules'] = JSON.stringify({
          'game:Chess': { scene: 'Chill', corner: 'Top left' },
          'lens:example:Chess': { region: 'Center', zoom: 3 }
        });
      }
    });
    await page.addInitScript({ path: 'dist/app/webOSUserScripts/userScript.js' });
    await page.goto('https://lg.tv.twitch.tv/example');
    const key = (keyCode) =>
      page.evaluate(
        (keyCode) =>
          ['keydown', 'keyup'].forEach((type) =>
            document.body.dispatchEvent(new KeyboardEvent(type, { bubbles: true, keyCode }))
          ),
        keyCode
      );
    const click = (label) =>
      page.evaluate((label) => {
        let b = Array.from(document.querySelectorAll('#purple-panel button')).find(
          (b) => b.firstChild.textContent === label
        );
        if (!b) throw Error('Missing ' + label);
        b.click();
      }, label);
    async function step(n, advance = true) {
      for (let i = 0; i < n; i++) {
        if (advance) await page.evaluate(() => testVideo.advance());
        await page.clock.runFor(1000);
      }
    }
    await step(4);
    assert.equal(await page.locator('#purple-ghost img').count(), 3);
    assert.ok(
      await page.locator('aside').evaluate((a) => Math.abs(a.getBoundingClientRect().left - 57.6) < 1)
    );
    assert.equal(await page.locator('#purple-picture canvas').nth(1).isVisible(), true);
    await key(404);
    const text = await page.locator('#purple-panel').innerText();
    assert.match(text, /dragon/);
    assert.doesNotMatch(text, /blockedterm/);
    await key(461);
    await key(461);
    await key(461);
    await step(14);
    await key(405);
    await step(1);
    assert.match(await page.locator('#purple-time-machine').innerText(), /hello dragon/);
    await key(405);
    await step(1);
    await key(406);
    await click('Smart viewing');
    await click('Play slow replay');
    await step(1);
    assert.equal(await page.locator('#purple-picture canvas').nth(2).isVisible(), true);
    await page.evaluate(() => testVideo.jump(130));
    await step(1);
    await step(6, false);
    assert.ok(await page.evaluate(() => v.currentTime % 1 > 0));
    await step(2);
    await key(404);
    await click('Missed footage');
    await step(1);
    assert.equal(await page.evaluate(() => v.playbackRate), 1.15);
    await key(405);
    await step(1);
    await page.evaluate(() => (window.deny = true));
    await step(2);
    assert.equal(await page.locator('#purple-picture canvas').nth(1).isVisible(), false);
    await key(406);
    await click('Playback');
    await click('Bookmark moment');
    await page.evaluate(() => testVideo.jump(120));
    await step(1);

    if (await page.locator('#purple-panel').isVisible()) {
      await key(461);
      await key(461);
    }
    await key(406);
    await click('Smart viewing');
    await click('Personal highlights');
    await click('Play highlights');
    await page.waitForURL('**/videos/321');
    await step(1, false);
    assert.ok(await page.evaluate(() => v.currentTime > 3600));
    await page.evaluate(() => testVideo.jump(3900));
    await step(1, false);
    await page.waitForURL('**/example');
    await page.evaluate(() => {
      const p = JSON.parse(localStorage['purple.options']);
      p.tournament = 'Suggest';
      p.field = 'example,b';
      p.ghost = false;
      p.gameAware = true;
      p.reelEnabled = false;
      localStorage['purple.options'] = JSON.stringify(p);
      localStorage['purple.gameRules'] = JSON.stringify({ 'game:Chess': { scene: 'Cinema' } });
    });
    await page.reload();
    await step(3);
    assert.equal(await page.locator('aside').isVisible(), false);
    assert.match(await page.locator('#purple-controls-style').textContent(), /contrast\(108%/);
    assert.equal(await page.locator('#purple-ghost').isVisible(), false);
    await key(406);
    await click('Smart viewing');
    await click('Tournament director');
    assert.match(await page.locator('#purple-panel').innerText(), /Suggest/);
    await key(461);
    await click('Picture tools');
    await click('Game-aware settings');
    assert.equal(await page.locator('aside').isVisible(), true);
    assert.deepEqual(errors, []);
    console.log('Smart viewing browser checks passed');
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
