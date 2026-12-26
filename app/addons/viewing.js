(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.__purpleViewing = api;
})(typeof window === 'undefined' ? this : window, function () {
  'use strict';
  var corners = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
  function clamp(n, min, max) {
    return Math.max(min, Math.min(n, max));
  }
  function quality(record, choice) {
    if (!record || !record.cap || choice === 'Audio only') return choice;
    return parseInt(choice, 10) <= record.cap ? choice : record.cap + 'p';
  }
  function learn(record, height, kind) {
    record = Object.assign({ faults: 0, cap: 0, healthy: 0 }, record);
    if (kind === 'stable') {
      if (++record.healthy >= 3) {
        record.cap = record.cap === 480 ? 720 : 0;
        record.faults = record.healthy = 0;
        if (!record.cap) record.reserve = false;
      }
    } else {
      record.last = kind;
      record.healthy = 0;
      if (kind === 'Ad fallback') {
        record.handoffs = (record.handoffs || 0) + 1;
        return record;
      }
      if (++record.faults >= 2) {
        record.reserve = kind === 'Buffer';
        record.cap = Math.min(record.cap || 1080, height > 720 ? 720 : 480);
        record.faults = 0;
      }
    }
    return record;
  }
  function defect(a, b) {
    if (!a || !b.playing || !a.playing || b.time < a.time || b.time - a.time > 4) return '';
    if (b.time === a.time) return b.buffer < 1 ? 'Buffer' : 'Playback';
    if (b.frames > 0 && b.frames === a.frames && b.buffer > 1) return 'Decoder';
    return '';
  }
  function matchRecording(list, at) {
    var candidates = (list || [])
      .map(function (e) {
        return e && e.node;
      })
      .filter(function (n) {
        var start = n && Date.parse(n.createdAt);
        return n && /^[0-9]+$/.test(n.id) && start <= at && at < start + Number(n.lengthSeconds) * 1000;
      })
      .sort(function (a, b) {
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
    if (!candidates.length) return null;
    var item = candidates[0];
    return { id: String(item.id), time: Math.floor((at - Date.parse(item.createdAt)) / 1000) };
  }
  function rank(names, live, previous, heat) {
    return names
      .filter(function (n) {
        return live[n] && live[n].live;
      })
      .map(function (n) {
        var count = live[n].viewers || 0,
          base = previous[n];
        var growth = typeof base === 'number' ? (count - base) / Math.max(20, base) : 0;
        return { name: n, score: Math.log(count + 1) * 0.18 + clamp(growth, -1, 2) * 4 + (heat[n] || 0) };
      })
      .sort(function (a, b) {
        return b.score - a.score;
      });
  }
  // Sample a 24 x 14 grid. Prefer quiet corners with less fine detail and motion.
  function analyze(data, prev, age, captions) {
    var light = [],
      cost = [0, 0, 0, 0],
      bright = [];
    for (var i = 0; i < 336; i++) {
      var x = i % 24,
        y = Math.floor(i / 24),
        p = i * 4;
      var l = (data[p] * 3 + data[p + 1] * 6 + data[p + 2]) / 10;
      light.push(l);
      var movement = prev ? Math.abs(l - prev[i]) : 0;
      age[i] = l > 182 && movement < 6 ? (age[i] || 0) + 1 : 0;
      if (age[i] >= 30) bright.push(i);
      if ((x < 8 || x >= 16) && (y < 6 || y >= 8)) {
        var k = (x >= 16 ? 1 : 0) + (y >= 8 ? 2 : 0);
        cost[k] +=
          movement * 2 + (x ? Math.abs(l - light[i - 1]) : 0) + (y ? Math.abs(l - light[i - 24]) : 0);
      }
    }
    if (captions) {
      cost[2] += 100000;
      cost[3] += 100000;
    }
    return { light: light, cost: cost, bright: bright };
  }
  function createPicture(ui) {
    var d = ui.document,
      host = ui.element(
        'div',
        d.body,
        'pointer-events:none;position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483638'
      );
    host.id = 'purple-picture';
    var mask = ui.element('canvas', host, 'position:absolute;width:100%;height:100%;filter:blur(8px)');
    mask.width = 24;
    mask.height = 14;
    var sample = d.createElement('canvas');
    sample.width = 24;
    sample.height = 14;
    var lens = ui.element(
      'canvas',
      host,
      'position:absolute;width:25vw;height:14.0625vw;display:none;border:2px solid #c8a9ff;border-radius:12px;background:black'
    );
    lens.width = 480;
    lens.height = 270;
    var pip = ui.element(
      'canvas',
      host,
      'display:none;position:absolute;bottom:6vh;left:4vw;width:32vw;height:18vw;border:3px solid #c8a9ff;background:black;border-radius:12px'
    );
    pip.width = 320;
    pip.height = 180;
    var css = ui.element('style', d.head),
      frames = [],
      play = [],
      age = [],
      last,
      blocked = false,
      source,
      lastSample = 0,
      corner = 0,
      lastMove = 0,
      playAt = 0,
      offer = 0,
      scene = '',
      lastFrame = 0;
    function position(k) {
      return (
        (k < 2 ? 'top:5vh;bottom:auto;' : 'bottom:5vh;top:auto;') +
        (k % 2 ? 'right:3vw;left:auto;' : 'left:3vw;right:auto;')
      );
    }
    function reset() {
      frames = [];
      play = [];
      age = [];
      last = null;
      blocked = false;
      lastMove = offer = lastSample = 0;
      pip.style.display = lens.style.display = mask.style.display = 'none';
      css.textContent = '';
      sample.width = 24;
    }
    function tick(s, now) {
      var v = s.video,
        p = s.p,
        active = !s.blocked && v && v.videoWidth && v.readyState >= 2 && !s.ad;
      if (source !== v || scene !== s.login) {
        reset();
        source = v;
        scene = s.login;
      }
      var auto = active && p.smartChat && s.overlay;
      var record = active && p.replayDirector !== 'Off' && s.live;
      if (!record) {
        if (frames.length) frames = [];
        if (play.length) play = [];
        offer = 0;
      }
      if (!active || !p.staticDim) {
        mask.style.display = 'none';
        age = [];
      }
      if (!active || s.region === 'Off') lens.style.display = 'none';
      if (!auto && css.textContent) css.textContent = '';
      if (!play.length) pip.style.display = 'none';
      if (!active) {
        last = null;
        return;
      }
      if (blocked || (!auto && !record && !p.staticDim && !p.reelEnabled && s.region === 'Off')) return;
      try {
        if (now - lastSample >= 1000 || !last) {
          var ctx = sample.getContext('2d');
          ctx.drawImage(v, 0, 0, 24, 14);
          var r = analyze(
            ctx.getImageData(0, 0, 24, 14).data,
            last,
            age,
            !!d.querySelector(
              '[data-a-target="player-captions-container"] span, .player-captions-container span'
            )
          );
          if (
            last &&
            p.reelEnabled &&
            s.live &&
            !s.replay &&
            r.light.reduce(function (total, l, i) {
              return total + Math.abs(l - last[i]);
            }, 0) >
              336 * 68
          )
            ui.sceneChange();
          last = r.light;
          lastSample = now;
          var rect = v.getBoundingClientRect();
          // Fit the static mask to the decoded picture, excluding black bars.
          var scale = Math.min(rect.width / v.videoWidth, rect.height / v.videoHeight);
          var width = scale * v.videoWidth,
            height = scale * v.videoHeight;
          if (p.staticDim && s.fit !== 'Fill' && p.magnifier === 'Off' && !s.second) {
            var m = mask.getContext('2d');
            m.clearRect(0, 0, 24, 14);
            m.fillStyle = 'rgba(0,0,0,' + p.staticDim / 100 + ')';
            r.bright.forEach(function (i) {
              m.fillRect(i % 24, Math.floor(i / 24), 1, 1);
            });
            Object.assign(mask.style, {
              display: 'block',
              left: rect.left + (rect.width - width) / 2 + 'px',
              top: rect.top + (rect.height - height) / 2 + 'px',
              width: width + 'px',
              height: height + 'px'
            });
          } else mask.style.display = 'none';
          if (auto) {
            var preferred = corners.indexOf(s.safeCorner);
            var remembered = ui.learnCorner(s, r.cost);
            var best = remembered.indexOf(Math.min.apply(null, remembered));
            if (preferred >= 0) corner = preferred;
            else if (!lastMove || (now - lastMove > 12000 && r.cost[best] < r.cost[corner] * 0.72)) {
              corner = best;
              lastMove = now;
            }
            var rule =
              'html body main > aside{' +
              position(corner).replace(/;/g, '!important;') +
              'height:39vh!important;max-height:39vh!important;overflow:hidden!important}';
            if (css.textContent !== rule) css.textContent = rule;
          }
        }
        if (s.region !== 'Off') {
          var k = corners.indexOf(s.region),
            factor = s.zoom;
          // The inset spans a quarter of the screen. Scale the crop accordingly.
          var sw = v.videoWidth / (4 * factor),
            sh = v.videoHeight / (4 * factor);
          lens
            .getContext('2d')
            .drawImage(
              v,
              (v.videoWidth - sw) * (k < 0 ? 0.5 : k % 2),
              (v.videoHeight - sh) * (k < 0 ? 0.5 : Math.floor(k / 2)),
              sw,
              sh,
              0,
              0,
              480,
              270
            );
          var dest = k < 0 ? 1 : 3 - k;
          Object.assign(lens.style, {
            display: 'block',
            top: dest < 2 ? '5vh' : 'auto',
            bottom: dest >= 2 ? '5vh' : 'auto',
            left: dest % 2 ? 'auto' : '3vw',
            right: dest % 2 ? '3vw' : 'auto'
          });
        }
        if (record && !v.paused && !s.replay && now - lastFrame >= 220) {
          lastFrame = now;
          var frame = frames.length >= 32 ? frames.shift() : d.createElement('canvas');
          if (frame.width !== 320) {
            frame.width = 320;
            frame.height = 180;
          }
          frame.getContext('2d').drawImage(v, 0, 0, 320, 180);
          frames.push(frame);
        }
        if (play.length) {
          var idx = Math.floor((now - playAt) / 500);
          if (idx >= play.length) {
            play = [];
            pip.style.display = 'none';
          } else {
            pip.style.display = 'block';
            var out = pip.getContext('2d');
            out.drawImage(play[idx], 0, 0);
            out.fillStyle = '#160f24';
            out.fillRect(6, 6, 104, 21);
            out.fillStyle = 'white';
            out.font = 'bold 12px sans-serif';
            out.fillText('REPLAY   ½×', 13, 21);
          }
        }
      } catch (e) {
        reset();
        blocked = true;
        ui.notice('Video sampling unavailable on this stream');
      }
    }
    function replay() {
      if (frames.length < 8) return ui.notice('Replay needs two seconds of accessible video');
      play = frames;
      frames = [];
      playAt = Date.now();
      offer = 0;
    }
    function hype(mode) {
      if (mode === 'Auto') replay();
      else if (mode === 'Offer' && frames.length >= 8) {
        offer = Date.now() + 10000;
        ui.notice('Replay ready · Yellow within 10 seconds');
      }
    }
    return {
      tick: tick,
      reset: reset,
      replay: replay,
      hype: hype,
      offered: function () {
        return offer > Date.now();
      }
    };
  }
  return {
    clamp: clamp,
    corners: corners,
    defect: defect,
    learn: learn,
    quality: quality,
    rank: rank,
    matchRecording: matchRecording,
    analyze: analyze,
    createPicture: createPicture
  };
});
