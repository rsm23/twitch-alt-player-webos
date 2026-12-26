const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { browserOptions } = require('../scripts/preview.cjs');

// A local animated test pattern exercises the real video decoder/Canvas path.
// The synthetic video stream has no audio track.
(async () => {
  const browser = await chromium.launch({ ...browserOptions(), args: ['--mute-audio'], headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.route('**/*', (r) =>
      r.request().isNavigationRequest()
        ? r.fulfill({
            contentType: 'text/html',
            body: `<main><video muted playsinline width="1920" height="1080"></video><aside></aside></main>
      <script>
      const v=document.querySelector('video');
      const surface=document.createElement('canvas');
      surface.width=640;surface.height=360;
      const ctx=surface.getContext('2d');
      let seq=0;
      function frame(){
        ctx.fillStyle='#061025';ctx.fillRect(0,0,640,360);
        ctx.fillStyle='#ef1166';ctx.fillRect(0,0,80,45);
        ctx.fillStyle='#eee';ctx.fillRect(80+(seq++%400),110,30,30);
      }
      frame();v.srcObject=surface.captureStream(12);v.play();setInterval(frame,80);
      </script>`
          })
        : r.abort()
    );
    await page.addInitScript(() => {
      localStorage['purple.options'] = JSON.stringify({
        chatOverlay: true,
        smartChat: true,
        replayDirector: 'Offer',
        blue: 'Play slow replay',
        channelBanner: false
      });
      localStorage['purple.gameRules'] = JSON.stringify({ 'lens:example:': { region: 'Top left', zoom: 2 } });
    });
    await page.addInitScript({ path: 'dist/app/webOSUserScripts/userScript.js' });
    await page.goto('https://lg.tv.twitch.tv/example');
    await page.waitForFunction(
      () =>
        v.currentTime > 3 && document.querySelectorAll('#purple-picture canvas')[1].style.display === 'block',
      null,
      { timeout: 10000 }
    );
    assert.deepEqual(
      await page.evaluate(() =>
        Array.from(
          document.querySelectorAll('#purple-picture canvas')[1].getContext('2d').getImageData(240, 135, 1, 1)
            .data
        )
          .slice(0, 3)
          .map((n) => n > 150)
      ),
      [true, false, false]
    );
    const before = await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 406 }));
      return v.currentTime;
    });
    await page.waitForFunction(
      (t) =>
        v.currentTime > t + 0.5 &&
        document.querySelectorAll('#purple-picture canvas')[2].style.display === 'block',
      before,
      { timeout: 5000 }
    );
    assert.equal(await page.locator('video').count(), 1);
    assert.deepEqual(errors, []);
    console.log('Live canvas feed showed a magnified corner and a simultaneous silent replay.');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
