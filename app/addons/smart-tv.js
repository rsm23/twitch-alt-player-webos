(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) root.__twitchSmartTV = api;
}(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var STOP_WORDS = Object.create(null);
  (
    'the,and,for,that,this,with,you,are,was,not,but,have,from,they,what,just,like,can,all,your,his,her,its,out,get,got,one,too,now,how,why,who,when,where,will,would,could,should,about,into,over,then,than,them,been,being,were,there,their,here,some,more,very,really,only,still,also,even,back,good,well,much,make,know,think,look,want,give,most,going,dont,cant,wont,thats,youre,theyre,hes,shes,were,ive,im,its,lol,lmao,les,des,que,qui,pas,pour,une,sur,dans,est,avec,tout,mais,plus,vous,nous,cest,con,los,las,por,una,pero,como,para,esta,und,der,die,das,ist,nicht,mit,auf,ein,eine'
  )
    .split(',')
    .forEach(function (w) {
      STOP_WORDS[w] = true;
    });

  var HYPE_TERMS = /\b(kekw|lul|lulw|omegalul|pog|poggers|pogchamp|clutch|insane|holy|wtf|omg|letsgo|gg|ez|goat|cinema|absolute|w+|l+)\b/i;
  var SPOILER_REGEX = /\b([0-9]{1,2}\s*[-:]\s*[0-9]{1,2}|wins|won|lost|eliminated|swept|reverse sweep|champion|trophy|bracket|finals? score|spoiler|game\s*[345]|map\s*[345]|match point|series over|gg\s*wp)\b/i;

  var SCENE_MODES = {
    Esports: {
      latency: 'Low',
      spoilerShield: true,
      videoFit: 'Fit',
      chat: false,
      chatOverlay: false,
      videoPreset: 'Sports',
      contrast: 110,
      saturation: 120,
      dim: 100,
      warmTint: 'Off',
      audioEq: 'Off',
      nightAudio: 'Off'
    },
    Chill: {
      latency: 'Normal',
      spoilerShield: false,
      chat: true,
      chatOverlay: true,
      quietChatHide: true,
      videoPreset: 'Standard',
      contrast: 100,
      saturation: 100,
      dim: 100,
      warmTint: 'Off',
      audioEq: 'Off',
      nightAudio: 'Off'
    },
    Podcast: {
      latency: 'Stable',
      spoilerShield: false,
      chat: true,
      chatOverlay: false,
      videoPreset: 'Night OLED',
      contrast: 105,
      saturation: 95,
      dim: 70,
      warmTint: 'Warm',
      audioEq: 'Voice clarity',
      nightAudio: 'Normal'
    },
    Cinema: {
      latency: 'Normal',
      spoilerShield: false,
      chat: false,
      chatOverlay: false,
      hideChrome: true,
      hideCursor: true,
      videoPreset: 'Cinema',
      contrast: 108,
      saturation: 95,
      dim: 85,
      warmTint: 'Warm',
      audioEq: 'Crisp',
      nightAudio: 'Off'
    }
  };

  function createHypeRadar() {
    var samples = [];
    var cooldownUntil = 0;
    return {
      reset: function () {
        samples = [];
        cooldownUntil = 0;
      },
      isHypeWord: function (text) {
        return HYPE_TERMS.test(text || '');
      },
      record: function (msgCount, hypeHits, now) {
        now = now || Date.now();
        samples.push({ t: now, c: Math.max(0, Number(msgCount) || 0), h: Math.max(0, Number(hypeHits) || 0) });
        while (samples.length && now - samples[0].t > 30000) samples.shift();
        var recent = samples.filter(function (s) {
          return now - s.t <= 3500;
        });
        var older = samples.filter(function (s) {
          return now - s.t > 3500;
        });
        var recentSum = recent.reduce(function (a, s) {
          return a + s.c;
        }, 0);
        var recentHype = recent.reduce(function (a, s) {
          return a + s.h;
        }, 0);
        var recentRate = recent.length ? recentSum / Math.max(1, recent.length) : 0;
        var olderSum = older.reduce(function (a, s) {
          return a + s.c;
        }, 0);
        var baseline = Math.max(1.5, older.length ? olderSum / older.length : 1.5);
        var ratio = recentRate / baseline;
        var spiking = (recentRate >= 4 && ratio >= 2.8) || (recentHype >= 4 && ratio >= 2.2);
        var triggered = false;
        if (spiking && now >= cooldownUntil) {
          triggered = true;
          cooldownUntil = now + 35000;
        }
        return {
          rate: Number(recentRate.toFixed(1)),
          baseline: Number(baseline.toFixed(1)),
          ratio: Number(ratio.toFixed(1)),
          spiking: spiking,
          triggered: triggered
        };
      }
    };
  }

  function analyzeTopics(messages, emoteNames) {
    var wordCounts = Object.create(null);
    var emoteCounts = Object.create(null);
    var list = Array.isArray(messages) ? messages.slice(-150) : [];
    list.forEach(function (raw) {
      if (typeof raw !== 'string') return;
      var clean = raw
        .replace(/https?:\/\/\S+/gi, ' ')
        .replace(/^!\S+/g, ' ')
        .toLowerCase();
      var tokens = clean.match(/[a-z0-9\u00c0-\u024f]{3,20}/g) || [];
      tokens.forEach(function (tok) {
        if (STOP_WORDS[tok] || /^\d+$/.test(tok)) return;
        wordCounts[tok] = (wordCounts[tok] || 0) + 1;
      });
    });
    (Array.isArray(emoteNames) ? emoteNames.slice(-300) : []).forEach(function (name) {
      if (typeof name !== 'string' || !name.trim()) return;
      var key = name.trim();
      emoteCounts[key] = (emoteCounts[key] || 0) + 1;
    });
    var topics = Object.keys(wordCounts)
      .map(function (w) {
        return { word: w, count: wordCounts[w] };
      })
      .sort(function (a, b) {
        return b.count - a.count || (a.word < b.word ? -1 : 1);
      })
      .slice(0, 5);
    var emotes = Object.keys(emoteCounts)
      .map(function (e) {
        return { name: e, count: emoteCounts[e] };
      })
      .sort(function (a, b) {
        return b.count - a.count || (a.name < b.name ? -1 : 1);
      })
      .slice(0, 3);
    return { topics: topics, emotes: emotes, sampleSize: list.length };
  }

  function formatPulse(analysis) {
    if (!analysis || (!analysis.topics.length && !analysis.emotes.length)) {
      return 'Topic pulse · waiting for more chat messages';
    }
    var parts = [];
    if (analysis.topics.length) {
      parts.push(
        'Trending: ' +
          analysis.topics
            .map(function (t) {
              return t.word;
            })
            .join(' · ')
      );
    }
    if (analysis.emotes.length) {
      parts.push(
        'Top emotes: ' +
          analysis.emotes
            .map(function (e) {
              return e.name + ' ×' + e.count;
            })
            .join(' · ')
      );
    }
    return parts.join('   |   ');
  }

  function isSpoilerText(text, customTerms) {
    if (typeof text !== 'string' || !text.trim()) return false;
    if (SPOILER_REGEX.test(text)) return true;
    var lower = text.toLowerCase();
    var extras =
      typeof customTerms === 'string'
        ? customTerms
            .toLowerCase()
            .split(',')
            .map(function (s) {
              return s.trim();
            })
            .filter(Boolean)
        : Array.isArray(customTerms)
          ? customTerms
          : [];
    return extras.some(function (term) {
      return term && lower.indexOf(term) >= 0;
    });
  }

  function applyScene(prefs, sceneName) {
    var preset = SCENE_MODES[sceneName];
    if (!preset) return prefs;
    return Object.assign({}, prefs, preset, { activeScene: sceneName });
  }

  function sampleAmbientColor(video, canvas) {
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return null;
    try {
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      var r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (var i = 0; i < data.length; i += 4) {
        var pr = data[i],
          pg = data[i + 1],
          pb = data[i + 2];
        var max = Math.max(pr, pg, pb);
        var min = Math.min(pr, pg, pb);
        if (max < 18 || min > 240) continue;
        r += pr;
        g += pg;
        b += pb;
        n++;
      }
      if (!n) return null;
      r = Math.min(255, Math.round((r / n) * 1.15));
      g = Math.min(255, Math.round((g / n) * 1.15));
      b = Math.min(255, Math.round((b / n) * 1.15));
      return { r: r, g: g, b: b, css: 'rgb(' + r + ',' + g + ',' + b + ')' };
    } catch (e) {
      return { blocked: true };
    }
  }

  function previewThumbnail(login) {
    if (typeof login !== 'string' || !/^[a-zA-Z0-9_]{1,25}$/.test(login)) return '';
    return 'https://static-cdn.jtvnw.net/previews-ttv/live_user_' + login.toLowerCase() + '-320x180.jpg';
  }

  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();
  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }
  function rsEncode(data, ecCount) {
    var gen = [1];
    for (var i = 0; i < ecCount; i++) {
      var next = new Array(gen.length + 1).fill(0);
      var factor = GF_EXP[i];
      for (var j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], factor);
      }
      gen = next;
    }
    var msg = data.slice();
    for (var k = 0; k < ecCount; k++) msg.push(0);
    for (var m = 0; m < data.length; m++) {
      var coef = msg[m];
      if (coef !== 0) {
        for (var n = 0; n < gen.length; n++) msg[m + n] ^= gfMul(gen[n], coef);
      }
    }
    return msg.slice(data.length);
  }
  // QR Versions 1-10, Error Correction Level L: [totalDataCW, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW, alignCoords]
  var QR_VERSIONS = [
    null,
    [19, 7, 1, 19, 0, 0, []],
    [34, 10, 1, 34, 0, 0, [6, 18]],
    [55, 15, 1, 55, 0, 0, [6, 22]],
    [80, 20, 1, 80, 0, 0, [6, 26]],
    [108, 26, 1, 108, 0, 0, [6, 30]],
    [136, 18, 2, 68, 0, 0, [6, 34]],
    [156, 20, 2, 78, 0, 0, [6, 22, 38]],
    [194, 24, 2, 97, 0, 0, [6, 24, 42]],
    [232, 30, 2, 116, 0, 0, [6, 26, 46]],
    [274, 18, 2, 68, 2, 69, [6, 28, 50]]
  ];
  function encodeQR(text) {
    if (typeof text !== 'string' || !text.length) return null;
    var utf8 = unescape(encodeURIComponent(text));
    var bytes = [];
    for (var i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i) & 0xff);
    var ver = 0;
    for (var v = 1; v < QR_VERSIONS.length; v++) {
      var headerBits = v >= 10 ? 20 : 12;
      var capBytes = Math.floor((QR_VERSIONS[v][0] * 8 - headerBits) / 8);
      if (bytes.length <= capBytes) {
        ver = v;
        break;
      }
    }
    if (!ver) return null;
    var spec = QR_VERSIONS[ver];
    var totalDataCW = spec[0],
      ecPerBlock = spec[1],
      g1Blocks = spec[2],
      g1DataCW = spec[3],
      g2Blocks = spec[4],
      g2DataCW = spec[5],
      aligns = spec[6];
    var bits = [];
    function pushBits(val, len) {
      for (var b = len - 1; b >= 0; b--) bits.push((val >>> b) & 1);
    }
    pushBits(4, 4); // Byte mode
    pushBits(bytes.length, ver >= 10 ? 16 : 8);
    bytes.forEach(function (by) {
      pushBits(by, 8);
    });
    var totalBits = totalDataCW * 8;
    for (var t = 0; t < 4 && bits.length < totalBits; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var padBytes = [0xec, 0x11],
      padIdx = 0;
    while (bits.length < totalBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }
    var codewords = [];
    for (var ci = 0; ci < bits.length; ci += 8) {
      var cw = 0;
      for (var bi = 0; bi < 8; bi++) cw = (cw << 1) | bits[ci + bi];
      codewords.push(cw);
    }
    var blocks = [],
      ecs = [],
      offset = 0;
    for (var b1 = 0; b1 < g1Blocks; b1++) {
      var blk1 = codewords.slice(offset, offset + g1DataCW);
      offset += g1DataCW;
      blocks.push(blk1);
      ecs.push(rsEncode(blk1, ecPerBlock));
    }
    for (var b2 = 0; b2 < g2Blocks; b2++) {
      var blk2 = codewords.slice(offset, offset + g2DataCW);
      offset += g2DataCW;
      blocks.push(blk2);
      ecs.push(rsEncode(blk2, ecPerBlock));
    }
    var interleaved = [];
    var maxDataLen = Math.max(g1DataCW, g2DataCW);
    for (var di = 0; di < maxDataLen; di++) {
      for (var bk = 0; bk < blocks.length; bk++) {
        if (di < blocks[bk].length) interleaved.push(blocks[bk][di]);
      }
    }
    for (var ei = 0; ei < ecPerBlock; ei++) {
      for (var ek = 0; ek < ecs.length; ek++) interleaved.push(ecs[ek][ei]);
    }
    var size = 17 + ver * 4;
    var matrix = [];
    var reserved = [];
    for (var r = 0; r < size; r++) {
      matrix.push(new Uint8Array(size));
      reserved.push(new Uint8Array(size));
    }
    function setMod(row, col, dark, isFunc) {
      if (row < 0 || col < 0 || row >= size || col >= size) return;
      matrix[row][col] = dark ? 1 : 0;
      if (isFunc) reserved[row][col] = 1;
    }
    function placeFinder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = r0 + dr,
            cc = c0 + dc;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          var dark =
            dr >= 0 &&
            dr <= 6 &&
            dc >= 0 &&
            dc <= 6 &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(rr, cc, dark, true);
        }
      }
    }
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);
    for (var ti = 8; ti < size - 8; ti++) {
      setMod(6, ti, ti % 2 === 0, true);
      setMod(ti, 6, ti % 2 === 0, true);
    }
    setMod(size - 8, 8, true, true);
    for (var a1 = 0; a1 < aligns.length; a1++) {
      for (var a2 = 0; a2 < aligns.length; a2++) {
        var ar = aligns[a1],
          ac = aligns[a2];
        if (reserved[ar][ac]) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) {
          for (var dc2 = -2; dc2 <= 2; dc2++) {
            setMod(ar + dr2, ac + dc2, Math.max(Math.abs(dr2), Math.abs(dc2)) !== 1, true);
          }
        }
      }
    }
    // Reserve format areas
    for (var fi = 0; fi < 9; fi++) {
      reserved[8][fi] = 1;
      reserved[fi][8] = 1;
    }
    for (var fj = 0; fj < 8; fj++) {
      reserved[8][size - 1 - fj] = 1;
      reserved[size - 1 - fj][8] = 1;
    }
    // Version info for v >= 7
    if (ver >= 7) {
      var vRem = ver;
      for (var vb = 0; vb < 12; vb++) vRem = (vRem << 1) ^ ((vRem >>> 11) * 0x1f25);
      var vBits = (ver << 12) | vRem;
      for (var vi = 0; vi < 18; vi++) {
        var bit = (vBits >>> vi) & 1;
        var vr = Math.floor(vi / 3),
          vc = size - 11 + (vi % 3);
        setMod(vr, vc, bit, true);
        setMod(vc, vr, bit, true);
      }
    }
    // Place data bits with mask 0 ((r + c) % 2 === 0)
    var streamBits = [];
    interleaved.forEach(function (byteVal) {
      for (var sb = 7; sb >= 0; sb--) streamBits.push((byteVal >>> sb) & 1);
    });
    var bitPtr = 0,
      up = true;
    for (var col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = up ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var cc2 = col - dx;
          if (!reserved[row][cc2]) {
            var bitVal = bitPtr < streamBits.length ? streamBits[bitPtr++] : 0;
            if ((row + cc2) % 2 === 0) bitVal ^= 1;
            matrix[row][cc2] = bitVal;
          }
        }
      }
      up = !up;
    }
    // Format info: EC Level L (01) + Mask 0 (000) -> 5-bit data = 0b01000 = 8 -> BCH + XOR 0x5412 = 0x77C4
    var fmt = 0x77c4;
    var fCoords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (var fk = 0; fk < 15; fk++) {
      var fBit = (fmt >>> (14 - fk)) & 1;
      matrix[fCoords1[fk][0]][fCoords1[fk][1]] = fBit;
      if (fk < 8) matrix[size - 1 - fk][8] = fBit;
      else matrix[8][size - 15 + fk] = fBit;
    }
    return { version: ver, size: size, matrix: matrix };
  }

  var POS_SENTIMENT = /\b(w+|pog|poggers|pogchamp|clutch|gg|goat|ez|cinema|insane|clean|nice|massive)\b/i;
  var NEG_SENTIMENT = /\b(l+|rip|throw|threw|choke|choked|fail|cooked|oof|nt|dead|yikes)\b/i;
  var YES_SENTIMENT = /\b(yes|yep|yup|yeah|yea|true|agree|1|do it|oui|si|ja)\b/i;
  var NO_SENTIMENT = /\b(no|nah|nope|false|cap|2|dont|don't|non|nein)\b/i;

  function analyzeSentiment(messages) {
    var wCount = 0,
      lCount = 0,
      yesCount = 0,
      noCount = 0;
    var list = Array.isArray(messages) ? messages.slice(-60) : [];
    list.forEach(function (raw) {
      if (typeof raw !== 'string') return;
      var t = raw.trim();
      if (!t || t[0] === '!') return;
      if (POS_SENTIMENT.test(t)) wCount++;
      if (NEG_SENTIMENT.test(t)) lCount++;
      if (YES_SENTIMENT.test(t)) yesCount++;
      if (NO_SENTIMENT.test(t)) noCount++;
    });
    var wlTotal = wCount + lCount;
    var ynTotal = yesCount + noCount;
    var useYN = ynTotal > wlTotal && ynTotal >= 4;
    var total = useYN ? ynTotal : wlTotal;
    if (total < 4) return null;
    var left = useYN ? yesCount : wCount;
    var leftLabel = useYN ? 'YES' : 'W';
    var rightLabel = useYN ? 'NO' : 'L';
    var leftPct = Math.round((left / total) * 100);
    var rightPct = 100 - leftPct;
    var blocks = Math.max(0, Math.min(10, Math.round(leftPct / 10)));
    var bar =
      leftLabel +
      ' ' +
      leftPct +
      '% ' +
      new Array(blocks + 1).join('█') +
      new Array(11 - blocks).join('░') +
      ' ' +
      rightPct +
      '% ' +
      rightLabel;
    return {
      leftLabel: leftLabel,
      rightLabel: rightLabel,
      leftPct: leftPct,
      rightPct: rightPct,
      total: total,
      bar: bar
    };
  }

  function measureLuminance(video, canvas) {
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return null;
    try {
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      var sum = 0,
        count = data.length / 4;
      for (var i = 0; i < data.length; i += 4) {
        sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      }
      return { lum: count ? sum / count : 0 };
    } catch (e) {
      return { blocked: true };
    }
  }

  function detectFlash(prevLum, curLum) {
    return typeof prevLum === 'number' && typeof curLum === 'number' && prevLum < 75 && curLum - prevLum >= 95;
  }

  function buildSparklineData(history, width, height) {
    var w = width || 460,
      h = height || 68,
      pad = 6;
    var list = Array.isArray(history) ? history.slice(-30) : [];
    if (!list.length) return { points: '', markers: [], maxRate: 0 };
    var maxRate = Math.max(
      2,
      Math.max.apply(
        null,
        list.map(function (p) {
          return Number(p.rate) || 0;
        })
      )
    );
    var coords = [];
    var markers = [];
    var step = list.length > 1 ? (w - pad * 2) / (list.length - 1) : 0;
    list.forEach(function (item, idx) {
      var x = Math.round(pad + idx * step);
      var y = Math.round(h - pad - ((Number(item.rate) || 0) / maxRate) * (h - pad * 2));
      coords.push(x + ',' + y);
      if (item.ad) markers.push({ x: x, y: y, kind: 'ad' });
      if (item.bookmark) markers.push({ x: x, y: y, kind: 'bookmark' });
    });
    return { points: coords.join(' '), markers: markers, maxRate: Number(maxRate.toFixed(1)) };
  }

  function computeSyncSeek(currentTime, seekableStart, seekableEnd, targetDelaySec) {
    var target = Number(targetDelaySec);
    if (!isFinite(currentTime) || !isFinite(seekableStart) || !isFinite(seekableEnd) || !isFinite(target) || target < 2)
      return null;
    var delay = seekableEnd - currentTime;
    if (Math.abs(delay - target) <= 1.5) return null;
    var desired = seekableEnd - target;
    var clamped = Math.max(seekableStart, Math.min(seekableEnd - 1, desired));
    if (Math.abs(clamped - currentTime) < 1.2) return null;
    return Number(clamped.toFixed(2));
  }

  function formatUtcClock(now) {
    var dt = new Date(now || Date.now());
    function p2(n) {
      return n < 10 ? '0' + n : String(n);
    }
    return 'UTC ' + p2(dt.getUTCHours()) + ':' + p2(dt.getUTCMinutes()) + ':' + p2(dt.getUTCSeconds());
  }

  function createABLoop() {
    var a = null,
      b = null;
    return {
      get: function () {
        return { a: a, b: b };
      },
      reset: function () {
        a = null;
        b = null;
      },
      mark: function (timeSec) {
        var t = Math.max(0, Number(timeSec) || 0);
        if (a === null) {
          a = t;
          b = null;
          return { state: 'A', a: a, b: null };
        }
        if (b === null) {
          if (t <= a + 0.3) {
            a = t;
            return { state: 'A', a: a, b: null };
          }
          b = t;
          return { state: 'AB', a: a, b: b };
        }
        a = null;
        b = null;
        return { state: 'OFF', a: null, b: null };
      },
      shouldLoop: function (currentTime) {
        if (a !== null && b !== null && isFinite(currentTime) && currentTime >= b) return a;
        return null;
      }
    };
  }

  function parseSpotlightList(str) {
    if (typeof str !== 'string' || !str.trim()) return [];
    return str
      .toLowerCase()
      .split(',')
      .map(function (s) {
        return s.trim().replace(/^@/, '');
      })
      .filter(function (s, i, arr) {
        return /^[a-z0-9_]{1,25}$/.test(s) && arr.indexOf(s) === i;
      })
      .slice(0, 10);
  }

  function matchesSpotlight(username, broadcaster, list) {
    var name = typeof username === 'string' ? username.toLowerCase().trim() : '';
    if (!name) return false;
    if (broadcaster && name === String(broadcaster).toLowerCase()) return true;
    return Array.isArray(list) && list.indexOf(name) >= 0;
  }

  function cornerMaskCss(corners, opacityPct) {
    var alpha = Math.max(0.1, Math.min(0.75, (Number(opacityPct) || 40) / 100));
    var map = {
      TL: 'left:0;top:0;background:radial-gradient(ellipse at 0% 0%,rgba(0,0,0,' + alpha + ') 0%,rgba(0,0,0,0) 75%)',
      TR: 'right:0;top:0;background:radial-gradient(ellipse at 100% 0%,rgba(0,0,0,' + alpha + ') 0%,rgba(0,0,0,0) 75%)',
      BL: 'left:0;bottom:0;background:radial-gradient(ellipse at 0% 100%,rgba(0,0,0,' + alpha + ') 0%,rgba(0,0,0,0) 75%)',
      BR: 'right:0;bottom:0;background:radial-gradient(ellipse at 100% 100%,rgba(0,0,0,' + alpha + ') 0%,rgba(0,0,0,0) 75%)'
    };
    return (Array.isArray(corners) ? corners : [])
      .filter(function (c) {
        return Object.prototype.hasOwnProperty.call(map, c);
      })
      .map(function (c) {
        return { corner: c, css: 'position:fixed;width:24vw;height:18vh;pointer-events:none;' + map[c] };
      });
  }

  return {
    SCENE_MODES: SCENE_MODES,
    createHypeRadar: createHypeRadar,
    analyzeTopics: analyzeTopics,
    formatPulse: formatPulse,
    isSpoilerText: isSpoilerText,
    applyScene: applyScene,
    sampleAmbientColor: sampleAmbientColor,
    previewThumbnail: previewThumbnail,
    encodeQR: encodeQR,
    analyzeSentiment: analyzeSentiment,
    measureLuminance: measureLuminance,
    detectFlash: detectFlash,
    buildSparklineData: buildSparklineData,
    computeSyncSeek: computeSyncSeek,
    formatUtcClock: formatUtcClock,
    createABLoop: createABLoop,
    parseSpotlightList: parseSpotlightList,
    matchesSpotlight: matchesSpotlight,
    cornerMaskCss: cornerMaskCss
  };
}));
