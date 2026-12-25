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

  return {
    SCENE_MODES: SCENE_MODES,
    createHypeRadar: createHypeRadar,
    analyzeTopics: analyzeTopics,
    formatPulse: formatPulse,
    isSpoilerText: isSpoilerText,
    applyScene: applyScene,
    sampleAmbientColor: sampleAmbientColor,
    previewThumbnail: previewThumbnail
  };
}));
