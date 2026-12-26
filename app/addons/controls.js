(function (w, d) {
  'use strict';
  if (location.hostname !== 'lg.tv.twitch.tv' || w.top !== w || !w.__twitchTVAddons || !w.__twitchAltPlayer)
    return;
  var VERSION = '1.2.0',
    VIEWER_IDS = ['default', 'p2', 'p3'],
    addon = w.__twitchTVAddons,
    player = w.__twitchAltPlayer,
    smart = w.__twitchSmartTV || {
      SCENE_MODES: {},
      createHypeRadar: function () {
        return {
          reset: function () {},
          isHypeWord: function () {
            return false;
          },
          record: function () {
            return { rate: 0, baseline: 1.5, ratio: 0, spiking: false, triggered: false };
          }
        };
      },
      analyzeTopics: function () {
        return { topics: [], emotes: [], sampleSize: 0 };
      },
      formatPulse: function () {
        return '';
      },
      isSpoilerText: function () {
        return false;
      },
      applyScene: function (p) {
        return p;
      },
      sampleAmbientColor: function () {
        return null;
      },
      previewThumbnail: function () {
        return '';
      },
      encodeQR: function () {
        return null;
      },
      analyzeSentiment: function () {
        return null;
      },
      measureLuminance: function () {
        return null;
      },
      detectFlash: function () {
        return false;
      },
      buildSparklineData: function () {
        return { points: '', markers: [], maxRate: 0 };
      },
      computeSyncSeek: function () {
        return null;
      },
      formatUtcClock: function () {
        return '';
      },
      createABLoop: function () {
        return {
          get: function () {
            return { a: null, b: null };
          },
          reset: function () {},
          mark: function () {
            return { state: 'OFF' };
          },
          shouldLoop: function () {
            return null;
          }
        };
      },
      parseSpotlightList: function () {
        return [];
      },
      matchesSpotlight: function () {
        return false;
      },
      cornerMaskCss: function () {
        return [];
      }
    },
    i18n = w.__twitchPurpleI18n || {
      languages: ['English'],
      translate: function (_, key) {
        return key;
      }
    };
  var THEMES = {
    Purple: {
      bg: 'rgba(19,14,30,.97)',
      border: '1px solid #594479',
      accent: '#c5a5ff',
      focusBg: '#733adb',
      focusFg: '#ffffff',
      focusValFg: '#f4ecff',
      rowBg: '#241d33',
      rowFg: '#ffffff',
      valFg: '#e3d5ff',
      muted: '#c8bfd7'
    },
    'AMOLED Black': {
      bg: '#000000',
      border: '1px solid #2b2b2b',
      accent: '#c5a5ff',
      focusBg: '#733adb',
      focusFg: '#ffffff',
      focusValFg: '#f4ecff',
      rowBg: '#111111',
      rowFg: '#ffffff',
      valFg: '#d9c6ff',
      muted: '#9e9e9e'
    },
    'Midnight Blue': {
      bg: 'rgba(10,18,34,.97)',
      border: '1px solid #2b4c7e',
      accent: '#8ec5ff',
      focusBg: '#2563eb',
      focusFg: '#ffffff',
      focusValFg: '#eff6ff',
      rowBg: '#16243d',
      rowFg: '#ffffff',
      valFg: '#bfdbfe',
      muted: '#94a3b8'
    },
    Emerald: {
      bg: 'rgba(9,24,20,.97)',
      border: '1px solid #1f6f5b',
      accent: '#6ee7b7',
      focusBg: '#059669',
      focusFg: '#ffffff',
      focusValFg: '#ecfdf5',
      rowBg: '#133129',
      rowFg: '#ffffff',
      valFg: '#a7f3d0',
      muted: '#94b8ad'
    },
    'High Contrast': {
      bg: '#000000',
      border: '2px solid #ffffff',
      accent: '#ffe84d',
      focusBg: '#ffe84d',
      focusFg: '#000000',
      focusValFg: '#000000',
      rowBg: '#141414',
      rowFg: '#ffffff',
      valFg: '#ffffff',
      muted: '#ffffff'
    }
  };
  function readGlobal(key, fallback, temporary) {
    try {
      var raw = (temporary ? sessionStorage : localStorage).getItem('purple.' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function writeGlobal(key, value, temporary) {
    try {
      (temporary ? sessionStorage : localStorage).setItem('purple.' + key, JSON.stringify(value));
    } catch (e) {
      if (panel) notice('Storage unavailable · changes are temporary');
    }
  }
  var viewerState = readGlobal('viewer', null);
  if (!viewerState || typeof viewerState !== 'object' || VIEWER_IDS.indexOf(viewerState.active) < 0) {
    viewerState = { active: 'default', names: { default: 'Default', p2: 'Profile 2', p3: 'Profile 3' } };
  }
  viewerState.names = Object.assign(
    { default: 'Default', p2: 'Profile 2', p3: 'Profile 3' },
    viewerState.names || {}
  );
  function storageKey(key, temporary) {
    if (temporary || key === 'checked' || key === 'viewer') return 'purple.' + key;
    return viewerState.active === 'default' ? 'purple.' + key : 'purple.' + viewerState.active + '.' + key;
  }
  function read(key, fallback, temporary) {
    try {
      var raw = (temporary ? sessionStorage : localStorage).getItem(storageKey(key, temporary));
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value, temporary) {
    try {
      (temporary ? sessionStorage : localStorage).setItem(
        storageKey(key, temporary),
        JSON.stringify(value)
      );
    } catch (e) {
      if (panel) notice('Storage unavailable · changes are temporary');
    }
  }
  function defaultPrefs() {
    return {
      quality: 'Auto',
      gapRecovery: true, catchUp: true, repair: true, learning: false, volumeMemory: false,
      smartChat: false, staticDim: 0, gameAware: false, ghost: false, field: '', tournament: 'Off',
      replayDirector: 'Off', chatHistory: true, reelEnabled: false,
      startup: 'Home',
      activeScene: 'Custom',
      language: 'English',
      theme: 'Purple',
      menuSide: 'Right',
      menuScale: 'Normal',
      latency: 'Normal',
      syncDelay: 'Off',
      utcClock: false,
      adBlock: true,
      adNotice: true,
      adMuteFallback: false,
      adDimVeil: true,
      adCatchUp: true,
      channelBanner: true,
      spoilerShield: false,
      spoilerTerms: '',
      hypeRadar: false,
      hypePeek: true,
      hypeAutoBookmark: false,
      trueAudioOnly: true,
      audioScreen: 'Pure black',
      sleepFade: true,
      nightSchedule: 'Off',
      nightAudio: 'Off',
      horrorGuard: false,
      audioSpatial: 'Stereo',
      audioEq: 'Off',
      audioBoost: 100,
      audioDelay: 0,
      videoPreset: 'Standard',
      contrast: 100,
      saturation: 100,
      dim: 100,
      warmTint: 'Off',
      ambientGlow: false,
      maskTL: false,
      maskTR: false,
      maskBL: false,
      maskBR: false,
      maskOpacity: 40,
      videoFit: 'Fit',
      magnifier: 'Off',
      hideCursor: true,
      hideChrome: false,
      ccSize: 'Native',
      ccColor: 'Native',
      ccBg: 'Native',
      vodSpeed: 1,
      vodSkip: 30,
      vodResume: true,
      vodSilenceSkip: false,
      clipLoop: false,
      offlineAction: 'Stay',
      clock: 'Off',
      watchTimer: false,
      uptime: false,
      hudCorner: 'Top left',
      liveAlerts: true,
      patrolMinutes: 'Off',
      patrolHoldHype: true,
      blockedChannels: '',
      blockedCategories: '',
      chat: true,
      chatOverlay: false,
      chatTicker: 'Off',
      sentimentBar: false,
      spotlightUsers: '',
      spotlightBroadcaster: false,
      emoteRain: false,
      quietChatHide: false,
      chatBold: false,
      chatSpacing: 'Normal',
      size: 'Native',
      opacity: 100,
      width: 'Native',
      side: 'Native',
      bttv: true,
      seven: false,
      ffz: false,
      animatedEmotes: true,
      zeroWidthEmotes: true,
      chatRate: 'Off',
      chatTimestamps: false,
      chatShading: false,
      contrastNames: false,
      hideCommands: false,
      hideBadges: false,
      hideCaps: false,
      highlights: '',
      autoPoints: true,
      autoDrops: true,
      alerts: true,
      progress: false,
      recovery: true,
      smart: false,
      oled: false,
      pixelShift: false,
      safeMode: false,
      stats: false,
      updates: false,
      bots: false,
      repeat: false,
      spam: false,
      modsOnly: false,
      hideNotices: false,
      words: '',
      blockedUsers: '',
      pipCorner: 'Bottom right',
      pipSize: 'Medium',
      secondQuality: '480p',
      secondVolume: 50,
      autoDuck: true,
      red: 'Chat',
      green: 'Previous',
      yellow: 'Quality',
      blue: 'Settings',
      channelKeys: true,
      numberKeys: true
    };
  }
  var prefs = Object.assign(defaultPrefs(), read('options', {}));
  var historyList = read('recent', []),
    pins = read('pins', []),
    profiles = read('profiles', {}),
    bookmarks = read('bookmarks', []),
    mvPairs = read('mvPairs', []),
    watchStats = read('watchStats', { totalSeconds: 0, adBreaksTotal: 0, channels: {} });
  if (!watchStats || typeof watchStats !== 'object')
    watchStats = { totalSeconds: 0, adBreaksTotal: 0, channels: {} };
  if (!watchStats.channels || typeof watchStats.channels !== 'object') watchStats.channels = {};
  var VIDEO_PRESETS = {
    Standard: { contrast: 100, saturation: 100, dim: 100, warmTint: 'Off' },
    'Night OLED': { contrast: 105, saturation: 95, dim: 70, warmTint: 'Warm' },
    Sports: { contrast: 110, saturation: 120, dim: 100, warmTint: 'Off' },
    Cinema: { contrast: 108, saturation: 95, dim: 85, warmTint: 'Warm' }
  };
  var SECTION_KEYS = {
    Playback: [
      'quality', 'adBlock', 'adNotice', 'adMuteFallback', 'adDimVeil', 'adCatchUp', 'channelBanner',
      'spoilerShield', 'spoilerTerms', 'hypeRadar', 'hypePeek', 'hypeAutoBookmark', 'smart', 'recovery',
      'latency', 'syncDelay', 'utcClock', 'trueAudioOnly', 'audioScreen', 'vodSpeed', 'vodSkip', 'vodResume',
      'vodSilenceSkip', 'clipLoop', 'offlineAction', 'stats', 'clock', 'watchTimer', 'uptime', 'hudCorner',
      'sleepFade'
    ],
    'Video & Audio': [
      'nightSchedule', 'nightAudio', 'horrorGuard', 'audioSpatial', 'audioEq', 'audioBoost', 'audioDelay',
      'videoPreset', 'contrast', 'saturation', 'dim', 'warmTint', 'ambientGlow', 'maskTL', 'maskTR',
      'maskBL', 'maskBR', 'maskOpacity', 'videoFit', 'magnifier', 'hideCursor', 'hideChrome', 'ccSize',
      'ccColor', 'ccBg'
    ],
    Chat: [
      'chat', 'chatOverlay', 'chatTicker', 'sentimentBar', 'spotlightUsers', 'spotlightBroadcaster',
      'emoteRain', 'quietChatHide', 'chatBold', 'chatSpacing', 'size', 'opacity', 'width', 'side', 'bttv',
      'seven', 'ffz', 'animatedEmotes', 'zeroWidthEmotes', 'contrastNames', 'hideCommands', 'hideBadges',
      'hideCaps', 'chatRate', 'chatTimestamps', 'chatShading', 'highlights', 'modsOnly', 'hideNotices',
      'bots', 'repeat', 'spam', 'words', 'blockedUsers'
    ],
    Multiview: ['pipCorner', 'pipSize', 'secondQuality', 'secondVolume', 'autoDuck'],
    Remote: ['red', 'green', 'yellow', 'blue', 'channelKeys', 'numberKeys']
  };
  function inNightWindow(now, schedule) {
    var m = /^(\d\d):(\d\d)[–-](\d\d):(\d\d)$/.exec(schedule || '');
    if (!m) return false;
    var dt = new Date(now),
      cur = dt.getHours() * 60 + dt.getMinutes(),
      start = +m[1] * 60 + +m[2],
      end = +m[3] * 60 + +m[4];
    return start < end ? cur >= start && cur < end : cur >= start || cur < end;
  }
  function isNightActive(now) {
    return prefs.nightSchedule !== 'Off' && inNightWindow(now || Date.now(), prefs.nightSchedule);
  }
  function effectiveDim() {
    return isNightActive() ? Math.min(prefs.dim, 70) : prefs.dim;
  }
  function effectiveWarmTint() {
    return isNightActive() && prefs.warmTint === 'Off' ? 'Warm' : prefs.warmTint;
  }
  function effectiveNightAudio() {
    return isNightActive() && prefs.nightAudio === 'Off' ? 'Normal' : prefs.nightAudio;
  }
  function effectiveAudioEq() {
    var base = gameValue('audioEq', selected(login).audioEq || prefs.audioEq);
    return isNightActive() && base === 'Off' ? 'Bass cut' : base;
  }
  function effectiveVideoFit() {
    return gameValue('videoFit', selected(login).videoFit || prefs.videoFit);
  }
  function t(key) {
    return i18n.translate(prefs.language, key);
  }
  function activeTheme() {
    return THEMES[prefs.theme] || THEMES.Purple;
  }
  function channel() {
    return addon.channelFromPath(location.pathname);
  }
  function valid(login) {
    return typeof login === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(login);
  }
  function profile(login) {
    if (!login || !Object.prototype.hasOwnProperty.call(profiles, login)) return null;
    var p = profiles[login];
    if (typeof p.adBlock !== 'boolean') p.adBlock = prefs.adBlock;
    if (typeof p.videoFit !== 'string') p.videoFit = prefs.videoFit;
    if (typeof p.audioEq !== 'string') p.audioEq = prefs.audioEq;
    return p;
  }
  function selected(login) {
    return profile(login) || prefs;
  }
  var session, gameScene = {}, lastGameKey = '';
  function currentGame() {
    return login && liveCache[login] && liveCache[login].game || '';
  }
  function gameValue(key, fallback) {
    return !prefs.safeMode && prefs.gameAware && gameScene[key] !== undefined ? gameScene[key] : fallback;
  }
  function syncGame() {
    if (!session) return;
    gameScene = session.scene({ p: prefs, game: currentGame() });
  }
  function sessionState() {
    return {
      video: video, login: login, live: !!(video && login && !isVod()), vid: vodId(),
      viewer: viewerState.active, p: prefs, game: currentGame(), info: liveCache, pins: pins,
      pool: pins.concat(historyList).filter(function(n,i,a){ return valid(n) && a.indexOf(n) === i; }),
      blocked: prefs.safeMode || d.hidden || black.style.display === 'block',
      busy: !!page || zapperOpen || qrOpen, second: second, ad: player.adMuted, failed: player.failedHandoff && player.failedHandoff(login),
      overlay: gameValue('chatOverlay', prefs.chatOverlay) && gameValue('chat', selected(login).chat) && prefs.chatTicker === 'Off',
      fit: effectiveVideoFit(), replay: replayActive
    };
  }
  var reduced = read('reduced', {}, true);
  var audioMode = read('audioMode', false, true);
  var radioMode = read('radioMode', false, true);
  player.quality = function (login) {
    if (audioMode || radioMode) return 'Audio only';
    var preferred = selected(login).quality;
    if (prefs.learning && !prefs.safeMode) {
      preferred = session ? session.quality(login, preferred) :
        w.__purpleViewing.quality(read('reliability', {})['@' + login], preferred);
    }
    if (prefs.smart && reduced.login === login && reduced.until > Date.now())
      return w.__purpleViewing.quality({cap:parseInt(reduced.quality,10)},preferred);
    return preferred;
  };
  player.shouldHandle = function (login) {
    return selected(login).adBlock !== false;
  };
  player.muteFallback = !!prefs.adMuteFallback;
  addon.configure(prefs);
  if (
    location.pathname === '/' &&
    document.referrer.indexOf(location.origin + '/') !== 0 &&
    !read('started', false, true)
  ) {
    write('started', true, true);
    if (prefs.startup === 'Following') {
      location.replace('/following');
      return;
    }
    if (prefs.startup === 'Last channel' && valid(historyList[0])) {
      location.replace('/' + historyList[0]);
      return;
    }
  }
  var panel,
    toast,
    hud,
    banner,
    zapper,
    qrModal,
    tickerBar,
    spotlightCard,
    oledMasks,
    rainLayer,
    flashVeil,
    adVeil,
    glowLayer,
    style,
    black,
    blackClock,
    dimLayer,
    tintLayer,
    timeout,
    bannerTimer,
    flashTimer,
    spotlightTimer,
    rows = [],
    zapperOpen = false,
    zapperIndex = 0,
    zapperItems = [],
    qrOpen = false,
    qrMode = 'stream',
    page = '',
    index = 0,
    previousFocus,
    login,
    video,
    second,
    oldMute,
    loading,
    audioTarget = 'Main',
    layout = read('mvLayout', 'Picture in picture', true),
    idle = Date.now(),
    sessionStart = Date.now(),
    sleep = read('sleep', 0, true),
    sleepOnEnd = read('sleepOnEnd', false, true),
    sleepFadeOrigin = null,
    confirmReset = false;
  if (layout === 'Split') layout = 'Split 50/50';
  var lastTime,
    stall = 0,
    stable = 0,
    frames = 0,
    frameTime = 0,
    points = 0,
    drops = 0,
    lastMode = 'normal',
    adAutoMuted = false,
    preAdMute = false,
    wasLive = false,
    offlineAt = 0,
    offlineTimer = null,
    resumedVod = '',
    lastVodSave = 0,
    chatSec = 0,
    chatShownInSec = 0,
    lastShiftAt = 0,
    shiftStep = 0,
    lastClockDriftAt = 0,
    lastPointerMove = Date.now(),
    lastChatCount = -1,
    lastChatActivity = Date.now(),
    lastStatsSave = Date.now(),
    lastAdBreakCount = 0,
    lastNightActive = false,
    catchUpTimer = null,
    hypeRadar = smart.createHypeRadar(),
    hypePeekUntil = 0,
    hypeRatio = 0,
    hypeSpikeUntil = 0,
    replayActive = false,
    silenceSince = 0,
    silenceBoosting = false,
    duckUntil = 0,
    ambientCss = '',
    ambientBlocked = false,
    flashBlocked = false,
    lastLum = null,
    glowCanvas = null,
    lastGlowAt = 0,
    patrolNextAt = read('patrolNext', 0, true),
    sentimentText = '',
    energyHistory = [],
    lastEnergyAt = 0,
    abLoop = smart.createABLoop(),
    lastEdgeDelay = null;
  var SHIFT_OFFSETS = [
    [0, 0],
    [3, 0],
    [3, 3],
    [0, 3],
    [-3, 3],
    [-3, 0],
    [-3, -3],
    [0, -3]
  ];
  var liveCache = {},
    knownLive = Object.create(null),
    liveAt = 0,
    livePending = null,
    liveAlertTarget = '',
    liveAlertUntil = 0,
    nextLivePoll = Date.now() + 20000,
    audioNodes = typeof WeakMap === 'function' ? new WeakMap() : null;

  function element(tag, parent, css, text) {
    var n = d.createElement(tag);
    n.style.cssText = css || '';
    if (text) n.textContent = text;
    parent.appendChild(n);
    return n;
  }
  function notice(text) {
    if (!toast) return;
    toast.textContent = text;
    toast.style.display = 'block';
    clearTimeout(timeout);
    timeout = setTimeout(function () {
      toast.style.display = 'none';
    }, 4500);
  }
  function go(name) {
    if (valid(name)) location.assign('/' + name);
  }
  function previous() {
    var target = historyList.find(function (n) {
      return n !== login;
    });
    if (target) go(target);
    else notice('Watch another channel first');
  }
  function vodId() {
    var m = /\/videos\/(\d+)/i.exec(location.pathname);
    return m ? 'v:' + m[1] : '';
  }
  function isClip() {
    return /\/clips?\//i.test(location.pathname);
  }
  function isVod() {
    if (!video) return false;
    if (vodId() || isClip()) return true;
    return isFinite(video.duration) && video.duration > 0 && player.normalHeight === 0;
  }
  function formatViewers(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    return n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n);
  }
  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }
  function formatClock(now, mode) {
    var dt = new Date(now),
      h = dt.getHours(),
      m = pad2(dt.getMinutes());
    if (mode === '12h') return (h % 12 || 12) + ':' + m + (h >= 12 ? ' PM' : ' AM');
    return pad2(h) + ':' + m;
  }
  function formatClockSec(now) {
    var dt = new Date(now);
    return pad2(dt.getHours()) + ':' + pad2(dt.getMinutes()) + ':' + pad2(dt.getSeconds());
  }
  function formatDuration(ms) {
    var totalMin = Math.max(0, Math.floor(ms / 60000));
    var h = Math.floor(totalMin / 60),
      m = totalMin % 60;
    return h ? h + 'h ' + pad2(m) + 'm' : m + 'm';
  }
  function formatTimecode(sec) {
    var s = Math.max(0, Math.floor(sec));
    var h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60),
      r = s % 60;
    return h ? h + ':' + pad2(m) + ':' + pad2(r) : m + ':' + pad2(r);
  }
  function applyAudioFX(v) {
    if (!v || !audioNodes) return;
    var nightA = prefs.safeMode ? 'Off' : effectiveNightAudio();
    var eqMode = prefs.safeMode ? 'Off' : radioMode && effectiveAudioEq() === 'Off' ? 'Voice clarity' : effectiveAudioEq();
    var spatial = prefs.safeMode ? 'Stereo' : prefs.audioSpatial || 'Stereo';
    var boost = prefs.safeMode ? 100 : prefs.audioBoost;
    var delayMs = prefs.safeMode ? 0 : prefs.audioDelay;
    var needMeter = !prefs.safeMode && (prefs.volumeMemory || prefs.reelEnabled || prefs.vodSilenceSkip || (prefs.autoDuck && !!second && audioTarget === 'Both'));
    var horror = !prefs.safeMode && !!prefs.horrorGuard;
    var active =
      nightA !== 'Off' ||
      horror ||
      spatial !== 'Stereo' ||
      boost !== 100 ||
      delayMs > 0 ||
      eqMode !== 'Off' ||
      needMeter;
    var chain = audioNodes.get(v);
    if (!chain && !active) return;
    try {
      if (!chain) {
        var Ctx = w.AudioContext || w.webkitAudioContext;
        if (!Ctx) return;
        var ctx = new Ctx();
        var source = ctx.createMediaElementSource(v);
        var splitter = ctx.createChannelSplitter ? ctx.createChannelSplitter(2) : null;
        var merger = ctx.createChannelMerger ? ctx.createChannelMerger(2) : null;
        var gLL, gRL, gLR, gRR;
        var lowFilter = ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
        var midFilter = ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
        var comp = ctx.createDynamicsCompressor();
        var delay = ctx.createDelay ? ctx.createDelay(1.0) : null;
        var gain = ctx.createGain();
        var analyser = ctx.createAnalyser ? ctx.createAnalyser() : null;
        if (analyser) analyser.fftSize = 512;
        var cursor = source;
        if (splitter && merger) {
          gLL = ctx.createGain();
          gRL = ctx.createGain();
          gLR = ctx.createGain();
          gRR = ctx.createGain();
          source.connect(splitter);
          splitter.connect(gLL, 0);
          splitter.connect(gLR, 0);
          splitter.connect(gRL, 1);
          splitter.connect(gRR, 1);
          gLL.connect(merger, 0, 0);
          gRL.connect(merger, 0, 0);
          gLR.connect(merger, 0, 1);
          gRR.connect(merger, 0, 1);
          cursor = merger;
        }
        if (lowFilter) {
          cursor.connect(lowFilter);
          cursor = lowFilter;
        }
        if (midFilter) {
          cursor.connect(midFilter);
          cursor = midFilter;
        }
        cursor.connect(comp);
        cursor = comp;
        if (delay) {
          cursor.connect(delay);
          cursor = delay;
        }
        cursor.connect(gain);
        if (analyser) {
          gain.connect(analyser);
          analyser.connect(ctx.destination);
        } else {
          gain.connect(ctx.destination);
        }
        chain = {
          ctx: ctx,
          gLL: gLL,
          gRL: gRL,
          gLR: gLR,
          gRR: gRR,
          lowFilter: lowFilter,
          midFilter: midFilter,
          comp: comp,
          delay: delay,
          gain: gain,
          analyser: analyser,
          buf: analyser ? new Uint8Array(analyser.fftSize) : null
        };
        audioNodes.set(v, chain);
      }
      if (chain.ctx.state === 'suspended' && active) chain.ctx.resume().catch(function () {});
      var tNow = chain.ctx.currentTime;
      if (chain.gLL && chain.gRL && chain.gLR && chain.gRR) {
        if (spatial === 'Mono') {
          chain.gLL.gain.setValueAtTime(0.5, tNow);
          chain.gRL.gain.setValueAtTime(0.5, tNow);
          chain.gLR.gain.setValueAtTime(0.5, tNow);
          chain.gRR.gain.setValueAtTime(0.5, tNow);
        } else if (spatial === 'Center voice') {
          chain.gLL.gain.setValueAtTime(0.65, tNow);
          chain.gRL.gain.setValueAtTime(0.65, tNow);
          chain.gLR.gain.setValueAtTime(0.65, tNow);
          chain.gRR.gain.setValueAtTime(0.65, tNow);
        } else {
          chain.gLL.gain.setValueAtTime(1, tNow);
          chain.gRL.gain.setValueAtTime(0, tNow);
          chain.gLR.gain.setValueAtTime(0, tNow);
          chain.gRR.gain.setValueAtTime(1, tNow);
        }
      }
      if (chain.lowFilter && chain.midFilter) {
        if (eqMode === 'Voice clarity') {
          chain.lowFilter.type = 'highpass';
          chain.lowFilter.frequency.setValueAtTime(100, tNow);
          chain.lowFilter.gain.setValueAtTime(0, tNow);
          chain.midFilter.type = 'peaking';
          chain.midFilter.frequency.setValueAtTime(2800, tNow);
          chain.midFilter.Q.setValueAtTime(1.1, tNow);
          chain.midFilter.gain.setValueAtTime(5, tNow);
        } else if (eqMode === 'Bass cut') {
          chain.lowFilter.type = 'highpass';
          chain.lowFilter.frequency.setValueAtTime(140, tNow);
          chain.lowFilter.gain.setValueAtTime(0, tNow);
          chain.midFilter.type = 'lowshelf';
          chain.midFilter.frequency.setValueAtTime(220, tNow);
          chain.midFilter.gain.setValueAtTime(-6, tNow);
        } else if (eqMode === 'Crisp') {
          chain.lowFilter.type = 'lowshelf';
          chain.lowFilter.frequency.setValueAtTime(120, tNow);
          chain.lowFilter.gain.setValueAtTime(2, tNow);
          chain.midFilter.type = 'highshelf';
          chain.midFilter.frequency.setValueAtTime(4500, tNow);
          chain.midFilter.gain.setValueAtTime(4.5, tNow);
        } else {
          chain.lowFilter.type = 'peaking';
          chain.lowFilter.gain.setValueAtTime(0, tNow);
          chain.midFilter.type = 'peaking';
          chain.midFilter.gain.setValueAtTime(0, tNow);
        }
      }
      if (horror) {
        chain.comp.threshold.setValueAtTime(-12, tNow);
        chain.comp.knee.setValueAtTime(0, tNow);
        chain.comp.ratio.setValueAtTime(20, tNow);
        chain.comp.attack.setValueAtTime(0.001, tNow);
        chain.comp.release.setValueAtTime(0.15, tNow);
      } else if (nightA === 'Strong') {
        chain.comp.threshold.setValueAtTime(-36, tNow);
        chain.comp.knee.setValueAtTime(12, tNow);
        chain.comp.ratio.setValueAtTime(12, tNow);
        chain.comp.attack.setValueAtTime(0.003, tNow);
        chain.comp.release.setValueAtTime(0.2, tNow);
      } else if (nightA === 'Normal') {
        chain.comp.threshold.setValueAtTime(-24, tNow);
        chain.comp.knee.setValueAtTime(18, tNow);
        chain.comp.ratio.setValueAtTime(6, tNow);
        chain.comp.attack.setValueAtTime(0.005, tNow);
        chain.comp.release.setValueAtTime(0.25, tNow);
      } else {
        chain.comp.threshold.setValueAtTime(0, tNow);
        chain.comp.knee.setValueAtTime(0, tNow);
        chain.comp.ratio.setValueAtTime(1, tNow);
      }
      if (chain.delay) chain.delay.delayTime.setValueAtTime(Math.max(0, delayMs) / 1000, tNow);
      chain.gain.gain.setValueAtTime(boost / 100 * (session && login && prefs.volumeMemory && !prefs.safeMode ? session.gain(login) : 1), tNow);
    } catch (e) {
      if (active) notice('Audio boost unavailable on this stream');
    }
  }
  function showChannelBanner(force) {
    if (!banner || !login || (!force && (!prefs.channelBanner || prefs.safeMode))) return;
    var info = liveCache[login];
    var th = activeTheme();
    banner.style.background = th.bg;
    banner.style.border = ambientCss && prefs.ambientGlow ? '2px solid ' + ambientCss : th.border;
    banner.textContent = '';
    var top = element('div', banner, 'display:flex;justify-content:space-between;align-items:baseline;gap:20px');
    var pinMark = pins.indexOf(login) >= 0 ? '★ ' : '';
    element('span', top, 'font-size:32px;font-weight:700', pinMark + login);
    var meta = [];
    if (info && info.live) {
      meta.push('● LIVE');
      if (prefs.spoilerShield) {
        meta.push('Spoiler Shield');
      } else {
        if (info.viewers) meta.push(formatViewers(info.viewers));
        if (info.game) meta.push(info.game);
        if (info.startedAt) meta.push('Up ' + formatDuration(Date.now() - info.startedAt));
      }
    }
    if (player.normalHeight) meta.push(player.normalHeight + 'p');
    else meta.push(selected(login).quality);
    element('span', top, 'font-size:21px;color:' + th.accent, meta.join('  ·  '));
    if (info && info.title && !prefs.spoilerShield) {
      element(
        'div',
        banner,
        'margin-top:6px;font-size:21px;color:' + th.valFg + ';overflow:hidden;white-space:nowrap;text-overflow:ellipsis',
        info.title
      );
    }
    banner.style.display = 'block';
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () {
      if (banner) banner.style.display = 'none';
    }, 5200);
  }
  function applySceneMode(name) {
    if (!smart.SCENE_MODES[name]) return;
    prefs = smart.applyScene(prefs, name);
    save();
    notice('Scene · ' + name);
    if (page) render();
  }
  function runTopicPulse() {
    var lines = d.querySelectorAll('main > aside .r-1xq2hnv,main > aside [data-a-target="chat-line-message"]');
    var texts = [],
      emotes = [];
    Array.prototype.forEach.call(lines, function (line) {
      var user = line.querySelector('.r-19fr07j,[data-a-target="chat-message-username"]');
      var msg = '';
      var walker = d.createTreeWalker(line, 4);
      while (walker.nextNode()) {
        var parent = walker.currentNode.parentElement;
        if (!parent.closest('[data-twitch-addon],[data-purple-ts]') && (!user || !user.contains(parent)))
          msg += walker.currentNode.data;
      }
      if (msg.trim()) texts.push(msg.trim());
      Array.prototype.forEach.call(line.querySelectorAll('[data-twitch-addon] img, img[alt]'), function (img) {
        if (user && user.contains(img)) return;
        if (img.hasAttribute('data-purple-badge-hidden')) return;
        if (/moderator|broadcaster|vip|subscriber|prime|partner|founder|gifter|turbo|verified/i.test(img.alt || ''))
          return;
        if (img.alt) emotes.push(img.alt);
      });
    });
    var summary = smart.formatPulse(smart.analyzeTopics(texts, emotes));
    if (toast) {
      toast.textContent = summary;
      toast.style.display = 'block';
      clearTimeout(timeout);
      timeout = setTimeout(function () {
        toast.style.display = 'none';
      }, 7500);
    }
    return summary;
  }
  function toggleInstantReplay() {
    if (!video || !login || isVod()) return notice('Instant replay works on live streams');
    if (!video.seekable || !video.seekable.length) return notice('Live replay buffer unavailable');
    var start = video.seekable.start(video.seekable.length - 1);
    var end = video.seekable.end(video.seekable.length - 1);
    if (!replayActive) {
      var target = Math.max(start, video.currentTime - 15);
      if (video.currentTime - target < 3) return notice('Not enough live buffer yet');
      video.currentTime = target;
      replayActive = true;
      notice('⏪ Instant replay · -15s (press again for live)');
    } else {
      video.currentTime = Math.max(start, end - 2);
      replayActive = false;
      notice('● Back to live');
    }
  }
  function closeZapper() {
    zapperOpen = false;
    if (zapper) zapper.style.display = 'none';
  }
  function renderZapper() {
    if (!zapper || !zapperOpen) return;
    var th = activeTheme();
    zapper.style.background = th.bg;
    zapper.style.border = th.border;
    zapper.textContent = '';
    var header = element('div', zapper, 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px');
    element('span', header, 'font-size:24px;font-weight:700;color:' + th.accent, t('Live TV Guide'));
    element(
      'span',
      header,
      'font-size:18px;color:' + th.muted,
      '‹ › Browse     OK Tune in     Yellow Multiview PiP     Back Close'
    );
    var strip = element('div', zapper, 'display:flex;gap:16px;overflow-x:auto;padding:4px 2px');
    if (!zapperItems.length) {
      element('div', strip, 'font-size:22px;padding:24px;color:' + th.muted, 'Pin favorite channels or watch streams to populate the TV Guide.');
      return;
    }
    zapperIndex = Math.max(0, Math.min(zapperIndex, zapperItems.length - 1));
    zapperItems.forEach(function (name, i) {
      var focused = i === zapperIndex;
      var info = liveCache[name];
      var isLive = !!(info && info.live);
      var card = element(
        'button',
        strip,
        'flex:0 0 300px;text-align:left;border:' +
          (focused ? '3px solid ' + th.focusBg : '2px solid rgba(255,255,255,.15)') +
          ';border-radius:14px;padding:10px;background:' +
          (focused ? th.focusBg : th.rowBg) +
          ';color:' +
          (focused ? th.focusFg : th.rowFg) +
          ';font:inherit;cursor:pointer'
      );
      var thumbBox = element(
        'div',
        card,
        'width:100%;height:152px;border-radius:10px;overflow:hidden;background:#120d1d;display:flex;align-items:center;justify-content:center;position:relative;margin-bottom:8px'
      );
      var thumbUrl = isLive ? smart.previewThumbnail(name) : '';
      if (thumbUrl) {
        var img = element('img', thumbBox, 'width:100%;height:100%;object-fit:cover;display:block');
        img.src = thumbUrl;
        img.alt = name;
        img.onerror = function () {
          img.remove();
          element('span', thumbBox, 'font-size:36px;font-weight:700;color:' + th.accent, name.slice(0, 2).toUpperCase());
        };
      } else {
        element('span', thumbBox, 'font-size:36px;font-weight:700;color:' + th.accent, name.slice(0, 2).toUpperCase());
      }
      var badgeText = isLive
        ? prefs.spoilerShield
          ? '● LIVE'
          : '● LIVE' + (info.viewers ? ' · ' + formatViewers(info.viewers) : '')
        : 'Offline';
      element(
        'span',
        thumbBox,
        'position:absolute;left:8px;top:8px;font-size:15px;font-weight:700;padding:3px 8px;border-radius:6px;background:' +
          (isLive ? 'rgba(220,38,38,.9)' : 'rgba(0,0,0,.72)') +
          ';color:#fff',
        badgeText
      );
      var pinPrefix = pins.indexOf(name) >= 0 ? '★ ' : '';
      element('div', card, 'font-size:21px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', pinPrefix + name);
      var sub = isLive && !prefs.spoilerShield
        ? info.game || info.title || 'Live'
        : isLive
          ? 'Live'
          : formatNextSchedule(info) || 'Offline';
      element(
        'div',
        card,
        'font-size:16px;color:' + (focused ? th.focusValFg : th.valFg) + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px',
        sub
      );
      card.onclick = function () {
        closeZapper();
        go(name);
      };
      if (focused) {
        card.focus();
        strip.scrollLeft = Math.max(0, card.offsetLeft - strip.clientWidth / 2 + card.clientWidth / 2);
      }
    });
  }
  function openZapper() {
    if (page) close();
    zapperItems = sortedChannels(
      pins.concat(
        historyList.filter(function (n) {
          return pins.indexOf(n) < 0;
        })
      )
    );
    if (!zapperItems.length && login) zapperItems = [login];
    zapperIndex = Math.max(0, zapperItems.indexOf(login));
    zapperOpen = true;
    zapper.style.display = 'block';
    renderZapper();
    refreshLive(false).then(function () {
      if (zapperOpen) {
        zapperItems = sortedChannels(zapperItems);
        renderZapper();
      }
    });
  }
  function formatTwitchTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60),
      r = s % 60;
    return (h ? h + 'h' : '') + (m ? m + 'm' : '') + r + 's';
  }
  function formatNextSchedule(info) {
    if (!info || !info.nextAt || info.nextAt <= Date.now()) return '';
    var dt = new Date(info.nextAt),
      nowDt = new Date();
    var sameDay = dt.toDateString() === nowDt.toDateString();
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var when = (sameDay ? 'Today ' : days[dt.getDay()] + ' ') + formatClock(info.nextAt, prefs.clock === '12h' ? '12h' : '24h');
    return 'Next: ' + when + (info.nextGame && !prefs.spoilerShield ? ' · ' + info.nextGame : '');
  }
  function buildQrUrl(mode) {
    if (mode === 'chat' && login) return 'https://www.twitch.tv/popout/' + login + '/chat';
    var vid = vodId();
    if (vid) {
      var tSuffix = video && isFinite(video.currentTime) && video.currentTime > 5 ? '?t=' + formatTwitchTime(video.currentTime) : '';
      return 'https://www.twitch.tv/videos/' + vid.slice(2) + tSuffix;
    }
    if (isClip()) return 'https://www.twitch.tv' + location.pathname;
    if (login) return 'https://www.twitch.tv/' + login;
    return 'https://www.twitch.tv/';
  }
  function closeQr() {
    qrOpen = false;
    if (qrModal) qrModal.style.display = 'none';
  }
  function renderQrModal() {
    if (!qrModal || !qrOpen) return;
    var th = activeTheme();
    var url = buildQrUrl(qrMode);
    var encoded = smart.encodeQR(url);
    qrModal.style.background = th.bg;
    qrModal.style.border = th.border;
    qrModal.textContent = '';
    element('div', qrModal, 'font-size:20px;letter-spacing:3px;color:' + th.accent + ';font-weight:700', t('Scan QR on phone'));
    element(
      'div',
      qrModal,
      'font-size:30px;font-weight:700;margin:8px 0 18px',
      qrMode === 'chat' && login ? 'Mobile Chat · ' + login : login ? 'Open ' + login + ' on Phone' : 'Open Stream / VOD on Phone'
    );
    var qrWrap = element(
      'div',
      qrModal,
      'background:#ffffff;padding:18px;border-radius:16px;display:inline-block;margin:0 auto 16px'
    );
    if (encoded) {
      var ns = 'http://www.w3.org/2000/svg';
      var svg = d.createElementNS(ns, 'svg');
      svg.setAttribute('width', '280');
      svg.setAttribute('height', '280');
      svg.setAttribute('viewBox', '0 0 ' + encoded.size + ' ' + encoded.size);
      svg.setAttribute('shape-rendering', 'crispEdges');
      var bgRect = d.createElementNS(ns, 'rect');
      bgRect.setAttribute('width', String(encoded.size));
      bgRect.setAttribute('height', String(encoded.size));
      bgRect.setAttribute('fill', '#ffffff');
      svg.appendChild(bgRect);
      for (var r = 0; r < encoded.size; r++) {
        for (var c = 0; c < encoded.size; c++) {
          if (encoded.matrix[r][c]) {
            var rect = d.createElementNS(ns, 'rect');
            rect.setAttribute('x', String(c));
            rect.setAttribute('y', String(r));
            rect.setAttribute('width', '1');
            rect.setAttribute('height', '1');
            rect.setAttribute('fill', '#000000');
            svg.appendChild(rect);
          }
        }
      }
      qrWrap.appendChild(svg);
    } else {
      element('div', qrWrap, 'color:#111;padding:24px;font-size:20px', 'URL too long for QR');
    }
    element(
      'div',
      qrModal,
      'font-size:18px;color:' + th.valFg + ';word-break:break-all;margin-bottom:16px',
      url
    );
    var btnRow = element('div', qrModal, 'display:flex;gap:12px;justify-content:center');
    if (login) {
      var modeBtn = element(
        'button',
        btnRow,
        'font:inherit;font-size:20px;border:0;border-radius:10px;padding:10px 18px;background:' +
          th.focusBg +
          ';color:' +
          th.focusFg +
          ';cursor:pointer',
        qrMode === 'chat' ? 'Switch to Stream URL' : 'Switch to Mobile Chat'
      );
      modeBtn.onclick = function () {
        qrMode = qrMode === 'chat' ? 'stream' : 'chat';
        renderQrModal();
      };
    }
    var closeBtn = element(
      'button',
      btnRow,
      'font:inherit;font-size:20px;border:0;border-radius:10px;padding:10px 18px;background:' +
        th.rowBg +
        ';color:' +
        th.rowFg +
        ';cursor:pointer',
      t('Close')
    );
    closeBtn.onclick = closeQr;
    element(
      'div',
      qrModal,
      'font-size:17px;color:' + th.muted + ';margin-top:14px',
      '‹ › Switch Stream / Chat     Back Close'
    );
  }
  function openQr(mode) {
    if (page) close();
    if (zapperOpen) closeZapper();
    qrMode = mode || 'stream';
    qrOpen = true;
    qrModal.style.display = 'block';
    renderQrModal();
  }
  function updateTicker() {
    if (!tickerBar) return;
    if ((replayActive && prefs.chatHistory) || prefs.safeMode || prefs.chatTicker === 'Off' || !login) {
      tickerBar.style.display = 'none';
      return;
    }
    var lines = d.querySelectorAll('main > aside .r-1xq2hnv,main > aside [data-a-target="chat-line-message"]');
    var items = [];
    for (var i = lines.length - 1; i >= 0 && items.length < 8; i--) {
      var line = lines[i];
      if (line.hasAttribute('data-purple-hidden')) continue;
      var user = line.querySelector('.r-19fr07j,[data-a-target="chat-message-username"]');
      var name = user ? user.textContent.replace(/[:\s]/g, '') : '';
      var isPriv =
        (login && name.toLowerCase() === login) ||
        !!line.querySelector(
          'img[alt*="Moderator" i],img[alt*="Broadcaster" i],img[alt*="VIP" i],[data-badge="moderator"],[data-badge="broadcaster"],[data-badge="vip"]'
        );
      var isHi = line.hasAttribute('data-purple-highlight');
      if (prefs.chatTicker === 'Mods & highlights' && !isPriv && !isHi) continue;
      var msg = '';
      var walker = d.createTreeWalker(line, 4);
      while (walker.nextNode()) {
        var parent = walker.currentNode.parentElement;
        if (!parent.closest('[data-twitch-addon],[data-purple-ts]') && (!user || !user.contains(parent)))
          msg += walker.currentNode.data;
      }
      msg = msg.trim();
      if (msg) items.unshift((name ? name + ': ' : '') + msg);
    }
    if (!items.length) {
      tickerBar.style.display = 'none';
      return;
    }
    var th = activeTheme();
    tickerBar.style.background = th.bg;
    tickerBar.style.borderTop = th.border;
    tickerBar.textContent = items.join('     •     ');
    tickerBar.style.display = 'block';
  }
  function pushEnergyPoint(rate, flags) {
    energyHistory.push({
      rate: Number(rate) || 0,
      ad: !!(flags && flags.ad),
      bookmark: !!(flags && flags.bookmark)
    });
    while (energyHistory.length > 30) energyHistory.shift();
  }
  function renderSparklineSvg(parent, th) {
    var data = smart.buildSparklineData(energyHistory, 480, 66);
    var box = element(
      'div',
      parent,
      'background:' + th.rowBg + ';border-radius:12px;padding:10px 12px;margin-bottom:10px'
    );
    element(
      'div',
      box,
      'font-size:15px;color:' + th.muted + ';margin-bottom:6px;display:flex;justify-content:space-between',
      'Live Hype Energy Timeline (peak ' + data.maxRate + ' msg/s · ● ad · ★ bookmark)'
    );
    var ns = 'http://www.w3.org/2000/svg';
    var svg = d.createElementNS(ns, 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '66');
    svg.setAttribute('viewBox', '0 0 480 66');
    if (data.points) {
      var poly = d.createElementNS(ns, 'polyline');
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', th.accent);
      poly.setAttribute('stroke-width', '3');
      poly.setAttribute('points', data.points);
      svg.appendChild(poly);
      data.markers.forEach(function (m) {
        var dot = d.createElementNS(ns, 'circle');
        dot.setAttribute('cx', String(m.x));
        dot.setAttribute('cy', String(m.y));
        dot.setAttribute('r', '5');
        dot.setAttribute('fill', m.kind === 'ad' ? '#f59e0b' : '#a970ff');
        svg.appendChild(dot);
      });
    } else {
      var lineEl = d.createElementNS(ns, 'line');
      lineEl.setAttribute('x1', '6');
      lineEl.setAttribute('y1', '58');
      lineEl.setAttribute('x2', '474');
      lineEl.setAttribute('y2', '58');
      lineEl.setAttribute('stroke', 'rgba(255,255,255,.2)');
      lineEl.setAttribute('stroke-width', '2');
      svg.appendChild(lineEl);
    }
    box.appendChild(svg);
  }
  function showSpotlight(user, text) {
    if (!spotlightCard || prefs.safeMode) return;
    var th = activeTheme();
    spotlightCard.style.background = th.bg;
    spotlightCard.style.border = th.border;
    spotlightCard.textContent = '';
    element('div', spotlightCard, 'font-size:16px;letter-spacing:2px;color:' + th.accent + ';font-weight:700', '🎯 SPOTLIGHT · ' + user);
    element('div', spotlightCard, 'font-size:22px;margin-top:4px;color:' + th.rowFg, text.slice(0, 160));
    spotlightCard.style.display = 'block';
    clearTimeout(spotlightTimer);
    spotlightTimer = setTimeout(function () {
      if (spotlightCard) spotlightCard.style.display = 'none';
    }, 8000);
  }
  function triggerEmoteRain() {
    if (!rainLayer || prefs.safeMode) return;
    var imgs = d.querySelectorAll('main > aside [data-twitch-addon] img, main > aside img[alt]');
    var urls = [];
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.hasAttribute('data-purple-badge-hidden')) return;
      if (/moderator|broadcaster|vip|subscriber|prime|partner|founder|gifter|turbo|verified/i.test(img.alt || ''))
        return;
      if (img.src && urls.indexOf(img.src) < 0 && urls.length < 8) urls.push(img.src);
    });
    var fallbackIcons = ['🔥', '🎉', '⚡', '💜'];
    var count = 12;
    for (var i = 0; i < count; i++) {
      (function (idx) {
        var left = 8 + Math.floor(Math.random() * 82);
        var delay = Math.floor(Math.random() * 650);
        var node;
        if (urls.length) {
          node = d.createElement('img');
          node.src = urls[idx % urls.length];
          node.style.cssText =
            'position:fixed;left:' +
            left +
            'vw;bottom:-60px;height:46px;width:auto;opacity:.92;pointer-events:none;transition:transform 4s ease-out,opacity 4s ease-out;transform:translateY(0)';
        } else {
          node = d.createElement('span');
          node.textContent = fallbackIcons[idx % fallbackIcons.length];
          node.style.cssText =
            'position:fixed;left:' +
            left +
            'vw;bottom:-60px;font-size:40px;opacity:.92;pointer-events:none;transition:transform 4s ease-out,opacity 4s ease-out;transform:translateY(0)';
        }
        node.setAttribute('data-purple-rain-item', '1');
        rainLayer.appendChild(node);
        setTimeout(function () {
          node.style.transform = 'translateY(-110vh)';
          node.style.opacity = '0';
        }, 30 + delay);
        setTimeout(function () {
          if (node.parentNode) node.remove();
        }, 4400 + delay);
      })(i);
    }
  }
  function toggleABLoop() {
    if (!video || !isVod()) return notice('A-B loop works on VODs and Clips');
    var res = abLoop.mark(video.currentTime);
    if (res.state === 'A') notice('🔁 Point A set at ' + formatTimecode(res.a));
    else if (res.state === 'AB') {
      video.currentTime = res.a;
      notice('🔁 Looping ' + formatTimecode(res.a) + ' – ' + formatTimecode(res.b));
    } else {
      notice('A-B loop cleared');
    }
  }
  function stepFrame(dir) {
    if (!video || !isVod()) return notice('Frame step works on VODs and Clips');
    video.pause();
    var max = isFinite(video.duration) ? video.duration : Infinity;
    video.currentTime = Math.max(0, Math.min(max, video.currentTime + dir * (1 / 30)));
    notice('🎞️ Frame ' + (dir > 0 ? '+1' : '-1') + ' · ' + video.currentTime.toFixed(2) + 's');
  }
  function enterRadioMode() {
    close();
    radioMode = true;
    write('radioMode', true, true);
    black.style.display = 'block';
    updateBlackClock(Date.now(), true);
    if (video) applyAudioFX(video);
    if (prefs.trueAudioOnly && login && !audioMode) {
      audioMode = true;
      write('audioMode', true, true);
      location.reload();
    }
  }
  function audioMeterTick() {
    if (d.hidden || prefs.safeMode || !video) return;
    if (isVod() && !video.paused) {
      var loopTarget = abLoop.shouldLoop(video.currentTime);
      if (loopTarget !== null) video.currentTime = loopTarget;
    }
    if (video.paused) return;
    if (prefs.horrorGuard && !flashBlocked && video.videoWidth && video.videoHeight) {
      if (!glowCanvas) {
        glowCanvas = d.createElement('canvas');
        glowCanvas.width = 16;
        glowCanvas.height = 9;
      }
      var lumRes = smart.measureLuminance(video, glowCanvas);
      if (lumRes && lumRes.blocked) {
        flashBlocked = true;
      } else if (lumRes && typeof lumRes.lum === 'number') {
        if (smart.detectFlash(lastLum, lumRes.lum) && flashVeil) {
          flashVeil.style.display = 'block';
          clearTimeout(flashTimer);
          flashTimer = setTimeout(function () {
            if (flashVeil) flashVeil.style.display = 'none';
          }, 600);
        }
        lastLum = lumRes.lum;
      }
    }
    if (!audioNodes) return;
    var needDuck = prefs.autoDuck && !!second && audioTarget === 'Both';
    var needSilence = prefs.vodSilenceSkip && !session.recoveringVod() && isVod() && !isClip();
    if (!needDuck && !needSilence && !prefs.volumeMemory && !prefs.reelEnabled) return;
    var chain = audioNodes.get(video);
    if (!chain) {
      applyAudioFX(video);
      chain = audioNodes.get(video);
    }
    if (!chain || !chain.analyser || !chain.buf) return;
    try {
      chain.analyser.getByteTimeDomainData(chain.buf);
      var sum = 0;
      for (var i = 0; i < chain.buf.length; i++) {
        var norm = (chain.buf[i] - 128) / 128;
        sum += norm * norm;
      }
      var rms = Math.sqrt(sum / chain.buf.length);
      var now = Date.now();
      if (session && login && !isVod()) session.meter(rms, chain, now);
      if (needDuck && second) {
        var baseVol = prefs.secondVolume / 100;
        if (rms > 0.06) {
          duckUntil = now + 900;
          second.volume = baseVol * 0.2;
        } else if (now >= duckUntil) {
          second.volume = baseVol;
        }
      }
      if (needSilence) {
        if (rms < 0.012) {
          if (!silenceSince) silenceSince = now;
          if (!silenceBoosting && now - silenceSince >= 2500) {
            silenceBoosting = true;
            video.playbackRate = 2;
          }
        } else if (rms >= 0.02) {
          silenceSince = 0;
          if (silenceBoosting) {
            silenceBoosting = false;
            video.playbackRate = prefs.vodSpeed;
          }
        }
      }
    } catch (e) {}
  }
  function resetSection(sectionName) {
    var keys = SECTION_KEYS[sectionName];
    if (!keys) return;
    var base = defaultPrefs();
    keys.forEach(function (k) {
      prefs[k] = base[k];
    });
    save();
    notice('Reset ' + sectionName + ' to defaults');
    render();
  }
  function switchViewer(id) {
    if (VIEWER_IDS.indexOf(id) < 0 || id === viewerState.active) return;
    viewerState.active = id;
    writeGlobal('viewer', viewerState);
    prefs = Object.assign(defaultPrefs(), read('options', {}));
    if (session) session.reset();
    syncGame();
    historyList = read('recent', []);
    pins = read('pins', []);
    profiles = read('profiles', {});
    bookmarks = read('bookmarks', []);
    mvPairs = read('mvPairs', []);
    watchStats = read('watchStats', { totalSeconds: 0, adBreaksTotal: 0, channels: {} });
    if (!watchStats || !watchStats.channels) watchStats = { totalSeconds: 0, adBreaksTotal: 0, channels: {} };
    player.muteFallback = !!prefs.adMuteFallback;
    addon.configure(prefs);
    if (video) {
      if (profile(login)) video.volume = profile(login).volume / 100;
      else if (initialVolume !== undefined) video.volume = initialVolume;
      applyAudioFX(video);
    }
    paint();
    refreshLive(true);
    notice('Profile · ' + (viewerState.names[id] || id));
    render();
  }
  function addBookmark() {
    if (!login && !vodId() && !isClip()) return notice('Open a stream or VOD to bookmark');
    var vid = vodId(),
      timeSec = video && (vid || isClip()) && isFinite(video.currentTime) ? Math.floor(video.currentTime) : 0,
      liveUp =
        login && liveCache[login] && liveCache[login].live && liveCache[login].startedAt
          ? formatDuration(Date.now() - liveCache[login].startedAt)
          : '';
    var label = vid
      ? 'VOD ' + vid.slice(2) + ' · ' + formatTimecode(timeSec)
      : isClip()
        ? 'Clip · ' + formatTimecode(timeSec)
        : login + ' · ' + (liveUp ? 'Up ' + liveUp : formatClock(Date.now(), '24h'));
    bookmarks = [{ label: label, path: location.pathname, time: timeSec, savedAt: Date.now() }]
      .concat(bookmarks)
      .slice(0, 25);
    write('bookmarks', bookmarks);
    if (session && !isVod()) session.moment('Bookmark', true);
    pushEnergyPoint(hypeRatio || 1, { bookmark: true });
    notice('Bookmarked · ' + label);
  }
  function openBookmark(bm) {
    if (!bm || typeof bm.path !== 'string' || bm.path[0] !== '/') return;
    var m = /\/videos\/(\d+)/i.exec(bm.path);
    if (m && bm.time > 0) {
      var positions = read('vodPos', {});
      positions['v:' + m[1]] = bm.time;
      write('vodPos', positions);
    }
    location.assign(bm.path);
  }
  function saveMultiviewPair() {
    if (!login || !second || !second.title) return notice('Start a second stream first');
    var pair = { main: login, second: second.title, layout: layout };
    mvPairs = [pair]
      .concat(
        mvPairs.filter(function (p) {
          return !(p.main === pair.main && p.second === pair.second);
        })
      )
      .slice(0, 8);
    write('mvPairs', mvPairs);
    notice('Saved pair · ' + pair.main + ' + ' + pair.second);
    render();
  }
  function launchMultiviewPair(pair) {
    if (!pair || !valid(pair.main) || !valid(pair.second) || pair.main === pair.second) return;
    var targetLayout = pair.layout === 'Split' ? 'Split 50/50' : pair.layout || 'Picture in picture';
    layout = targetLayout;
    write('mvLayout', layout, true);
    if (login === pair.main && video) {
      startSecond(pair.second);
    } else {
      write('swapSecond', { channel: pair.second, layout: targetLayout }, true);
      go(pair.main);
    }
  }
  function refreshLive(force, alertOnNew) {
    if (typeof addon.liveStatus !== 'function') return Promise.resolve(liveCache);
    var pool = [];
    var field = session && prefs.tournament !== 'Off' ? session.participants({p:prefs,pins:pins}) : [];
    (login ? [login] : []).concat(field,pins,historyList).forEach(function (n) {
      if (valid(n) && pool.indexOf(n) < 0 && pool.length < 20) pool.push(n);
    });
    if (!pool.length) return Promise.resolve(liveCache);
    if (!force && Date.now() - liveAt < 45000) return Promise.resolve(liveCache);
    if (livePending) return livePending;
    livePending = addon
      .liveStatus(pool)
      .then(function (map) {
        livePending = null;
        if (map && typeof map === 'object') {
          Object.keys(map).forEach(function (k) {
            var info = map[k];
            var nowLive = !!(info && info.live);
            if (
              alertOnNew &&
              prefs.liveAlerts &&
              pins.indexOf(k) >= 0 &&
              k !== login &&
              knownLive[k] === false &&
              nowLive
            ) {
              liveAlertTarget = k;
              liveAlertUntil = Date.now() + 10000;
              notice(
                '● ' +
                  k +
                  ' just went live' +
                  (info.game ? ' · ' + info.game : '') +
                  ' (Green to jump)'
              );
            }
            if (pins.indexOf(k) >= 0) knownLive[k] = nowLive;
            liveCache[k] = info;
          });
          liveAt = Date.now();
          if (page === 'Channels' || page === 'Multiview') render();
          if (banner && banner.style.display === 'block' && login && map[login]) showChannelBanner(true);
        }
        return liveCache;
      })
      .catch(function () {
        livePending = null;
        return liveCache;
      });
    return livePending;
  }
  function liveLabel(name, fallback) {
    var info = liveCache[name];
    if (!info) return fallback;
    if (!info.live) {
      var sched = formatNextSchedule(info);
      if (sched) return (fallback === '★' ? '★ ' : '') + sched;
      return fallback === '★' ? '★ Offline' : 'Offline';
    }
    if (prefs.spoilerShield) return '● LIVE';
    var parts = ['● LIVE'];
    if (info.viewers) parts.push(formatViewers(info.viewers));
    if (info.game) parts.push(info.game);
    return parts.join(' · ');
  }
  function sortedChannels(list) {
    return list.slice().sort(function (a, b) {
      var aPin = pins.indexOf(a) >= 0 ? 1 : 0,
        bPin = pins.indexOf(b) >= 0 ? 1 : 0;
      if (aPin !== bPin) return bPin - aPin;
      var aLive = liveCache[a] && liveCache[a].live ? 1 : 0,
        bLive = liveCache[b] && liveCache[b].live ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      if (aLive && bLive) return (liveCache[b].viewers || 0) - (liveCache[a].viewers || 0);
      return 0;
    });
  }
  function surfChannel(dir) {
    var source = pins.length ? pins : historyList;
    if (!source.length) return notice('Pin favorite channels to surf with CH+/CH-');
    refreshLive(false).then(function () {
      var liveOnly = source.filter(function (n) {
        return liveCache[n] && liveCache[n].live;
      });
      var pool = liveOnly.length ? liveOnly : source;
      if (pool.length === 1 && pool[0] === login) return notice('No other favorite channels available');
      var idx = pool.indexOf(login);
      var next =
        idx < 0
          ? pool[dir > 0 ? 0 : pool.length - 1]
          : pool[(idx + dir + pool.length) % pool.length];
      notice(
        'Switching to ' +
          next +
          (liveOnly.length ? ' (' + (pool.indexOf(next) + 1) + '/' + pool.length + ' live)' : '')
      );
      go(next);
    });
  }
  function cancelOfflineSwitch() {
    if (offlineTimer) {
      clearTimeout(offlineTimer);
      offlineTimer = null;
    }
    if (offlineAt) {
      offlineAt = 0;
      notice('Auto-switch cancelled');
    }
  }
  function triggerSleepNow() {
    sleep = 0;
    sleepOnEnd = false;
    write('sleep', 0, true);
    write('sleepOnEnd', false, true);
    if (video && sleepFadeOrigin !== null) video.volume = sleepFadeOrigin;
    sleepFadeOrigin = null;
    stopSecond();
    if (video) video.pause();
    black.style.display = 'block';
    updateBlackClock(Date.now(), true);
  }
  function triggerOfflineSwitch() {
    if (sleepOnEnd) {
      triggerSleepNow();
      return;
    }
    if (radioMode) {
      refreshLive(true).then(function () {
        var nextRadio = pins.find(function (n) {
          return n !== login && liveCache[n] && liveCache[n].live;
        });
        if (nextRadio) go(nextRadio);
      });
      return;
    }
    if (offlineAt || prefs.offlineAction === 'Stay') return;
    offlineAt = Date.now();
    notice('Stream ended · switching in 8s (press any key to cancel)');
    offlineTimer = setTimeout(function () {
      offlineTimer = null;
      if (!offlineAt) return;
      offlineAt = 0;
      if (prefs.offlineAction === 'Following') {
        location.assign('/following');
        return;
      }
      refreshLive(true).then(function () {
        var next = pins.find(function (n) {
          return n !== login && liveCache[n] && liveCache[n].live;
        });
        if (next) go(next);
        else location.assign('/following');
      });
    }, 8000);
  }
  function updateBlackClock(now, forceMove) {
    if (!blackClock) return;
    if (black.style.display !== 'block' || (!radioMode && prefs.audioScreen !== 'Drifting clock')) {
      blackClock.style.display = 'none';
      return;
    }
    blackClock.style.display = 'block';
    if (radioMode) {
      var rInfo = login && liveCache[login];
      var rGame = rInfo && rInfo.game && !prefs.spoilerShield ? ' · ' + rInfo.game : '';
      blackClock.textContent =
        '🎧 RADIO  ·  ' +
        (login || 'Twitch') +
        rGame +
        '   ' +
        formatClock(now, prefs.clock === '12h' ? '12h' : '24h') +
        '   (CH+/CH- station · OK exit)';
    } else {
      blackClock.textContent =
        formatClock(now, prefs.clock === '12h' ? '12h' : '24h') + (login ? '  ·  ' + login : '');
    }
    if (forceMove || now - lastClockDriftAt >= 30000) {
      lastClockDriftAt = now;
      var leftPct = 8 + Math.floor(Math.random() * 44);
      var topPct = 12 + Math.floor(Math.random() * 72);
      blackClock.style.left = leftPct + 'vw';
      blackClock.style.top = topPct + 'vh';
    }
  }
  function enterAudioOnly() {
    close();
    black.style.display = 'block';
    updateBlackClock(Date.now(), true);
    if (prefs.trueAudioOnly && login && !audioMode) {
      audioMode = true;
      write('audioMode', true, true);
      location.reload();
    }
  }
  function exitAudioOnly() {
    black.style.display = 'none';
    if (blackClock) blackClock.style.display = 'none';
    var wasRadio = radioMode;
    radioMode = false;
    write('radioMode', false, true);
    if (audioMode) {
      audioMode = false;
      write('audioMode', false, true);
      location.reload();
    } else if (wasRadio && video) {
      applyAudioFX(video);
    }
  }
  function seekVod(delta) {
    if (!video || !isVod()) return notice('VOD skip works on recorded videos and clips');
    var max = isFinite(video.duration) ? video.duration : Infinity;
    video.currentTime = Math.max(0, Math.min(max, video.currentTime + delta));
    notice((delta > 0 ? '+' : '') + delta + 's');
  }
  function exportBackup() {
    var payload = JSON.stringify({
      v: 1,
      options: prefs,
      pins: pins,
      profiles: profiles,
      bookmarks: bookmarks,
      mvPairs: mvPairs
    });
    return btoa(unescape(encodeURIComponent(payload)));
  }
  function importBackup(code) {
    if (!code) return;
    try {
      var data = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (!data || data.v !== 1 || !data.options || typeof data.options !== 'object') throw Error();
      var base = defaultPrefs();
      Object.keys(base).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(data.options, k) && typeof data.options[k] === typeof base[k]) {
          base[k] = data.options[k];
        }
      });
      prefs = base;
      if (Array.isArray(data.pins)) {
        pins = data.pins
          .map(function (n) {
            return typeof n === 'string' ? n.toLowerCase() : '';
          })
          .filter(function (n, i, arr) {
            return valid(n) && arr.indexOf(n) === i;
          })
          .slice(0, 30);
      }
      if (data.profiles && typeof data.profiles === 'object' && !Array.isArray(data.profiles)) {
        var cleanProfiles = {};
        Object.keys(data.profiles).forEach(function (k) {
          var p = data.profiles[k];
          if (valid(k) && p && typeof p === 'object') {
            cleanProfiles[k] = {
              chat: typeof p.chat === 'boolean' ? p.chat : prefs.chat,
              quality: typeof p.quality === 'string' ? p.quality : prefs.quality,
              adBlock: typeof p.adBlock === 'boolean' ? p.adBlock : prefs.adBlock,
              videoFit: typeof p.videoFit === 'string' ? p.videoFit : prefs.videoFit,
              audioEq: typeof p.audioEq === 'string' ? p.audioEq : prefs.audioEq,
              volume: typeof p.volume === 'number' && isFinite(p.volume) ? Math.max(0, Math.min(100, p.volume)) : 100
            };
          }
        });
        profiles = cleanProfiles;
      }
      if (Array.isArray(data.bookmarks)) {
        bookmarks = data.bookmarks
          .filter(function (b) {
            return b && typeof b.label === 'string' && typeof b.path === 'string' && b.path[0] === '/';
          })
          .slice(0, 25);
        write('bookmarks', bookmarks);
      }
      if (Array.isArray(data.mvPairs)) {
        mvPairs = data.mvPairs
          .filter(function (p) {
            return p && valid(p.main) && valid(p.second) && p.main !== p.second;
          })
          .slice(0, 8);
        write('mvPairs', mvPairs);
      }
      write('pins', pins);
      save();
      notice('Backup imported');
      render();
    } catch (e) {
      notice('Invalid backup code');
    }
  }
  function resetAll() {
    ['gameRules', 'reliability', 'reel', 'options', 'recent', 'pins', 'profiles', 'vodPos', 'bookmarks', 'mvPairs', 'watchStats'].forEach(function (k) {
      try {
        localStorage.removeItem(storageKey(k, false));
      } catch (e) {}
    });
    ['reduced', 'started', 'sleep', 'sleepOnEnd', 'retry', 'audioMode', 'radioMode', 'swapSecond', 'mvLayout', 'patrolNext'].forEach(
      function (k) {
        try {
          sessionStorage.removeItem('purple.' + k);
        } catch (e) {}
      }
    );
    prefs = defaultPrefs();
    if (session) session.reset();
    syncGame();
    historyList = [];
    pins = [];
    profiles = {};
    bookmarks = [];
    mvPairs = [];
    watchStats = { totalSeconds: 0, adBreaksTotal: 0, channels: {} };
    reduced = {};
    audioMode = false;
    radioMode = false;
    sleep = 0;
    sleepOnEnd = false;
    sleepFadeOrigin = null;
    confirmReset = false;
    if (black) black.style.display = 'none';
    if (blackClock) blackClock.style.display = 'none';
    stopSecond();
    player.muteFallback = false;
    if (video) {
      if (initialVolume !== undefined) video.volume = initialVolume;
      if (isVod()) video.playbackRate = 1;
      if (isClip()) video.loop = false;
      applyAudioFX(video);
    }
    addon.configure(prefs);
    paint();
    notice('Settings reset to defaults');
    render();
  }
  function save() {
    syncGame();
    write('options', prefs);
    write('profiles', profiles);
    player.muteFallback = !!prefs.adMuteFallback;
    addon.configure(prefs);
    if (video) {
      applyAudioFX(video);
      if (isVod()) video.playbackRate = prefs.vodSpeed;
      if (isClip()) video.loop = prefs.clipLoop;
    }
    if (second) second.volume = prefs.secondVolume / 100;
    paint();
  }
  function close() {
    panel.style.display = 'none';
    page = '';
    confirmReset = false;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }
  function open(name) {
    if (!page) previousFocus = d.activeElement;
    page = name;
    index = 0;
    confirmReset = false;
    panel.style.display = 'block';
    if (name === 'Channels' || name === 'Multiview') refreshLive(false);
    render();
  }
  function row(name, value, fn) {
    rows.push({ name: name, value: value, run: fn || function () {} });
  }
  function option(label, key, choices, obj) {
    obj = obj || prefs;
    choices = choices || [false, true];
    var rawVal = typeof obj[key] === 'boolean' ? (obj[key] ? 'On' : 'Off') : String(obj[key]);
    row(t(label), t(rawVal), function (dir) {
      var cur = choices.indexOf(obj[key]);
      if (cur < 0) cur = 0;
      obj[key] = choices[(cur + dir + choices.length) % choices.length];
      save();
      if ((key === 'chatOverlay' && prefs.chatOverlay) || (key === 'smartChat' && prefs.smartChat)) {
        selected(login).chat = true;
        prefs.chatTicker = 'Off';
        prefs.chatOverlay = true;
        save();
      }
      if (key === 'tournament' && prefs.tournament !== 'Off') refreshLive(true);
      if (['chatHistory','spoilerShield','modsOnly','bots','hideCommands','hideCaps','spam'].indexOf(key) >= 0)
        session.clearChat();
      if (key === 'smart' && !prefs.smart) {
        reduced = {};
        write('reduced', {}, true);
      }
      if (key === 'videoPreset' && VIDEO_PRESETS[prefs.videoPreset]) {
        Object.assign(prefs, VIDEO_PRESETS[prefs.videoPreset]);
        save();
      }
      if (key === 'patrolMinutes') {
        patrolNextAt = prefs.patrolMinutes === 'Off' ? 0 : Date.now() + Number(prefs.patrolMinutes) * 60000;
        write('patrolNext', patrolNextAt, true);
      }
      if (key === 'updates' && prefs.updates) checkUpdate(true);
      if (key === 'volume' && video) video.volume = obj.volume / 100;
      render();
    });
  }
  function edit(title, value, done, maxLen) {
    var box = element(
      'input',
      panel,
      'width:100%;font:inherit;background:white;color:#181322;padding:12px;box-sizing:border-box'
    );
    box.placeholder = title;
    box.value = value;
    box.maxLength = maxLen || 180;
    box.focus();
    box.select();
    var finished = false;
    function finish(commit) {
      if (finished) return;
      finished = true;
      if (commit) done(box.value.trim());
      if (page) render();
    }
    box.onkeydown = function (e) {
      e.stopPropagation();
      if (e.keyCode === 13 || e.keyCode === 461 || e.keyCode === 27) {
        e.preventDefault();
        finish(e.keyCode === 13);
      }
    };
    box.onchange = function () {
      finish(true);
    };
  }
  function quality() {
    option('Quality', 'quality', ['Auto', 'Source', '1080p', '720p', '480p', 'Audio only'], selected(login));
    row(t('Apply & reopen stream'), '↻', function () {
      write('reduced', {}, true);
      location.reload();
    });
  }
  function render() {
    var th = activeTheme();
    panel.textContent = '';
    rows = [];
    element(
      'div',
      panel,
      'font-size:.76em;letter-spacing:4px;color:' + th.accent + ';font-weight:700',
      'NO ADS PURPLE  /  ' + VERSION + '  ·  ' + (viewerState.names[viewerState.active] || 'Default')
    );
    element('div', panel, 'font-size:1.5em;font-weight:bold;margin:10px 0 20px', t(page));
    if (page === 'Settings') {
      [
        'Playback',
        'Quick toggles',
        'Smart viewing',
        'Live TV Guide',
        'Scene modes',
        'Video & Audio',
        'Channels',
        'Chat',
        'Rewards',
        'Multiview',
        'Remote',
        'Preferences',
        'Diagnostics'
      ].forEach(function (n) {
        row(t(n), n === 'Live TV Guide' ? '⊞' : '›', function () {
          if (n === 'Live TV Guide') openZapper();
          else open(n);
        });
      });
      row(t('Audio only'), prefs.trueAudioOnly ? t('Low-bandwidth audio') : 'Black screen', enterAudioOnly);
      row(t('Twitch Radio'), '🎧', enterRadioMode);
      row(t('Close'), 'Back', close);
    } else if (session && session.settings(sessionState(), page)) {
      // Session pages use the same keyboard, focus, and Return handling as Settings.
    } else if (page === 'Scene modes') {
      Object.keys(smart.SCENE_MODES).forEach(function (name) {
        row(name, prefs.activeScene === name ? '● Active' : 'Apply', function () {
          applySceneMode(name);
        });
      });
    } else if (page === 'Quick toggles') {
      row(t('Live TV Guide'), '⊞', openZapper);
      row(t('Scan QR on phone'), '▦', function () {
        openQr('stream');
      });
      row(t('Scene modes'), prefs.activeScene, function () {
        open('Scene modes');
      });
      row(t('Topic pulse'), '✦', function () {
        close();
        runTopicPulse();
      });
      if (login && !isVod()) {
        row(t('Instant replay (-15s)'), replayActive ? 'Back to live' : '⏪', function () {
          close();
          toggleInstantReplay();
        });
      }
      option('Spoiler Shield', 'spoilerShield');
      option('Hype Radar', 'hypeRadar');
      option('Cinema chat ticker', 'chatTicker', ['Off', 'All filtered', 'Mods & highlights']);
      option('Crowd sentiment bar', 'sentimentBar');
      option('Couch magnifier', 'magnifier', ['Off', 'Center', 'Top left', 'Top right', 'Bottom left', 'Bottom right']);
      option('Channel patrol', 'patrolMinutes', ['Off', 2, 5, 10, 15]);
      option('Jumpscare & flash guard', 'horrorGuard');
      option('Voice focus', 'audioSpatial', ['Stereo', 'Center voice', 'Mono']);
      option('Watch-party sync (sec)', 'syncDelay', ['Off', 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30]);
      option('UTC sync clock', 'utcClock');
      option('Spotlight broadcaster', 'spotlightBroadcaster');
      option('Hype emote rain', 'emoteRain');
      row(t('Twitch Radio'), '🎧', enterRadioMode);
      option('Show chat', 'chat', null, selected(login));
      option('Floating overlay', 'chatOverlay');
      option('Ad handling', 'adBlock', null, selected(login));
      option('Screen dim %', 'dim', [100, 85, 70, 55, 40, 25]);
      option('Warm night tint', 'warmTint', ['Off', 'Warm', 'Amber']);
      option('Night audio', 'nightAudio', ['Off', 'Normal', 'Strong']);
      option('Audio EQ', 'audioEq', ['Off', 'Voice clarity', 'Bass cut', 'Crisp'], selected(login));
      option('Safe mode', 'safeMode');
      if (login) {
        row(t('Channel banner'), 'Show', function () {
          close();
          showChannelBanner(true);
        });
      }
      row(t('Remote guide'), '›', function () {
        open('Remote guide');
      });
      row(t('Audio only'), prefs.trueAudioOnly ? t('Low-bandwidth audio') : 'Black screen', enterAudioOnly);
    } else if (page === 'Remote guide') {
      row('RED', prefs.red);
      row('GREEN', prefs.green);
      row('YELLOW', prefs.yellow);
      row('BLUE', prefs.blue);
      row('Hold OK (0.7s)', 'Settings');
      row('Hold Back (0.7s)', 'Twitch Home');
      row('CH+ / CH-', prefs.channelKeys ? 'Surf live favorites' : 'Off');
      row(
        'Keys 1–9',
        prefs.numberKeys && pins.length
          ? pins
              .slice(0, 9)
              .map(function (n, idx) {
                return idx + 1 + ':' + n;
              })
              .join('  ')
          : prefs.numberKeys
            ? 'Pin favorites first'
            : 'Off'
      );
      row('Rewind / Fast-Forward', 'VOD skip (±' + prefs.vodSkip + 's)');
      row('Guide / Key 0', 'Live TV Guide (Zapper Strip)');
    } else if (page === 'Quality') quality();
    else if (page === 'Playback') {
      quality();
      option('Ad handling', 'adBlock', null, selected(login));
      option('Ad-break indicator', 'adNotice');
      option('Mute if backup fails', 'adMuteFallback');
      option('Ad-break dim veil', 'adDimVeil');
      option('Post-ad catch-up', 'adCatchUp');
      option('Channel banner', 'channelBanner');
      option('Spoiler Shield', 'spoilerShield');
      row(t('Custom spoiler words'), prefs.spoilerTerms || 'Edit', function () {
        edit('Comma-separated spoiler words', prefs.spoilerTerms, function (v) {
          prefs.spoilerTerms = v;
          save();
        });
      });
      option('Hype Radar', 'hypeRadar');
      option('Peek chat on hype', 'hypePeek');
      option('Auto-bookmark hype', 'hypeAutoBookmark');
      if (login && !isVod()) {
        row(t('Instant replay (-15s)'), replayActive ? 'Back to live' : '⏪', function () {
          close();
          toggleInstantReplay();
        });
      }
      option('Smart quality', 'smart');
      option('Auto recovery', 'recovery');
      option('Live delay', 'latency', ['Normal', 'Low', 'Stable']);
      option('Watch-party sync (sec)', 'syncDelay', ['Off', 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30]);
      option('UTC sync clock', 'utcClock');
      option('Low-bandwidth audio', 'trueAudioOnly');
      option('Audio-only screen', 'audioScreen', ['Pure black', 'Drifting clock']);
      option('VOD speed', 'vodSpeed', [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]);
      option('VOD skip (sec)', 'vodSkip', [10, 30, 60]);
      option('Remember VOD position', 'vodResume');
      option('VOD silence fast-forward', 'vodSilenceSkip');
      option('Auto-loop Clips', 'clipLoop');
      if (isVod()) {
        var ab = abLoop.get();
        row(
          t('A-B loop'),
          ab.a !== null && ab.b !== null
            ? formatTimecode(ab.a) + '–' + formatTimecode(ab.b)
            : ab.a !== null
              ? 'Point A ' + formatTimecode(ab.a)
              : 'Mark A',
          function () {
            toggleABLoop();
            render();
          }
        );
        row('Step frame -1', '-33ms', function () {
          stepFrame(-1);
        });
        row('Step frame +1', '+33ms', function () {
          stepFrame(1);
        });
        row('Skip back', '-' + prefs.vodSkip + 's', function () {
          seekVod(-prefs.vodSkip);
        });
        row('Skip forward', '+' + prefs.vodSkip + 's', function () {
          seekVod(prefs.vodSkip);
        });
      }
      row(t('Bookmark moment'), '★', addBookmark);
      row(t('Bookmarks'), String(bookmarks.length), function () {
        open('Bookmarks');
      });
      option('When stream ends', 'offlineAction', ['Stay', 'Next live favorite', 'Following']);
      option('Statistics', 'stats');
      option('HUD clock', 'clock', ['Off', '24h', '12h']);
      option('Watch timer', 'watchTimer');
      option('Stream uptime', 'uptime');
      option('HUD corner', 'hudCorner', ['Top left', 'Top right', 'Bottom left', 'Bottom right']);
      row(
        t('Sleep timer'),
        sleep
          ? Math.ceil((sleep - Date.now()) / 60000) + ' min'
          : sleepOnEnd
            ? 'On stream end'
            : t('Off'),
        function () {
          open('Sleep timer');
        }
      );
    } else if (page === 'Bookmarks') {
      row(t('Bookmark moment'), '+', function () {
        addBookmark();
        render();
      });
      bookmarks.forEach(function (bm, i) {
        row(bm.label, 'OK Open · ‹ Del', function (dir) {
          if (dir < 0) {
            bookmarks = bookmarks.filter(function (_, idx) {
              return idx !== i;
            });
            write('bookmarks', bookmarks);
            render();
          } else {
            openBookmark(bm);
          }
        });
      });
      if (bookmarks.length) {
        row('Clear bookmarks', '×', function () {
          bookmarks = [];
          write('bookmarks', []);
          render();
        });
      }
    } else if (page === 'Video & Audio') {
      option('Night schedule', 'nightSchedule', ['Off', '21:00–07:00', '22:00–07:00', '23:00–07:00', '00:00–08:00']);
      option('Night audio', 'nightAudio', ['Off', 'Normal', 'Strong']);
      option('Jumpscare & flash guard', 'horrorGuard');
      option('Voice focus', 'audioSpatial', ['Stereo', 'Center voice', 'Mono']);
      option('Audio EQ', 'audioEq', ['Off', 'Voice clarity', 'Bass cut', 'Crisp'], selected(login));
      option('Volume boost %', 'audioBoost', [100, 125, 150, 175, 200]);
      option('Audio delay (ms)', 'audioDelay', [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500]);
      option('Video preset', 'videoPreset', Object.keys(VIDEO_PRESETS));
      option('Contrast %', 'contrast', [80, 90, 100, 110, 120, 130]);
      option('Saturation %', 'saturation', [70, 85, 100, 115, 130]);
      option('Screen dim %', 'dim', [100, 85, 70, 55, 40, 25]);
      option('Warm night tint', 'warmTint', ['Off', 'Warm', 'Amber']);
      option('Ambient glow', 'ambientGlow');
      row(
        t('OLED corner masks'),
        [prefs.maskTL && 'TL', prefs.maskTR && 'TR', prefs.maskBL && 'BL', prefs.maskBR && 'BR']
          .filter(Boolean)
          .join(' ') || t('Off'),
        function () {
          open('OLED corner masks');
        }
      );
      option('Video fit', 'videoFit', ['Fit', 'Fill', 'Zoom 110%', 'Zoom 125%'], selected(login));
      option('Couch magnifier', 'magnifier', ['Off', 'Center', 'Top left', 'Top right', 'Bottom left', 'Bottom right']);
      option('Hide idle cursor', 'hideCursor');
      option('Hide player chrome', 'hideChrome');
      option('Captions size', 'ccSize', ['Native', 24, 32, 40, 48]);
      option('Captions color', 'ccColor', ['Native', 'White', 'Yellow', 'Cyan']);
      option('Captions background %', 'ccBg', ['Native', 0, 50, 75, 100]);
    } else if (page === 'OLED corner masks') {
      option('Top-left mask', 'maskTL');
      option('Top-right mask', 'maskTR');
      option('Bottom-left mask', 'maskBL');
      option('Bottom-right mask', 'maskBR');
      option('Mask opacity %', 'maskOpacity', [20, 30, 40, 50, 60]);
    } else if (page === 'Sleep timer') {
      function timer(m) {
        if (!Number.isInteger(m) || m < 0 || m > 1440) return notice('Enter 0–1440 minutes');
        if (video && sleepFadeOrigin !== null) video.volume = sleepFadeOrigin;
        sleepFadeOrigin = null;
        sleep = m ? Date.now() + m * 60000 : 0;
        write('sleep', sleep, true);
        open('Playback');
      }
      option('30s gentle fade-out', 'sleepFade');
      row('Sleep when stream ends', sleepOnEnd ? t('On') : t('Off'), function () {
        sleepOnEnd = !sleepOnEnd;
        write('sleepOnEnd', sleepOnEnd, true);
        render();
      });
      [0, 15, 30, 60, 90].forEach(function (m) {
        row(m ? m + ' minutes' : 'Cancel timer', '', function () {
          timer(m);
        });
      });
      row('Custom minutes', '…', function () {
        edit('Minutes', '', function (v) {
          timer(Number(v));
        });
      });
    } else if (page === 'Viewer profile') {
      VIEWER_IDS.forEach(function (id) {
        row(viewerState.names[id] || id, viewerState.active === id ? '● Active' : 'Switch', function () {
          switchViewer(id);
        });
      });
      row('Rename active profile', viewerState.names[viewerState.active] || '', function () {
        edit(
          'Profile name',
          viewerState.names[viewerState.active] || '',
          function (v) {
            if (!v) return;
            viewerState.names[viewerState.active] = v.slice(0, 24);
            writeGlobal('viewer', viewerState);
            notice('Renamed profile');
          },
          24
        );
      });
    } else if (page === 'Reorder pins') {
      pins.forEach(function (n, i) {
        row(i + 1 + '. ' + n, '‹ Up · Down ›', function (dir) {
          var nextIdx = i + dir;
          if (nextIdx < 0 || nextIdx >= pins.length) return;
          var copy = pins.slice();
          var item = copy.splice(i, 1)[0];
          copy.splice(nextIdx, 0, item);
          pins = copy;
          write('pins', pins);
          index = nextIdx;
          render();
        });
      });
      row('Done', 'Back', function () {
        open('Channels');
      });
    } else if (page === 'Channels') {
      if (login) {
        var pinned = pins.indexOf(login) >= 0;
        row((pinned ? 'Unpin ' : 'Pin ') + login, '★', function () {
          pins = pinned
            ? pins.filter(function (n) {
                return n !== login;
              })
            : [login].concat(pins);
          write('pins', pins);
          refreshLive(true);
          render();
        });
        row('Remember for ' + login, profile(login) ? t('On') : t('Off'), function () {
          if (profile(login)) {
            delete profiles[login];
            if (video && initialVolume !== undefined) video.volume = initialVolume;
          } else {
            Object.defineProperty(profiles, login, {
              enumerable: true,
              configurable: true,
              value: {
                chat: prefs.chat,
                quality: prefs.quality,
                adBlock: prefs.adBlock,
                videoFit: prefs.videoFit,
                audioEq: prefs.audioEq,
                volume: video ? Math.round(video.volume * 10) * 10 : 100
              }
            });
          }
          save();
          render();
        });
        if (profile(login)) {
          option('Channel volume %', 'volume', [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], profile(login));
          option('Channel ad handling', 'adBlock', null, profile(login));
          option('Channel video fit', 'videoFit', ['Fit', 'Fill', 'Zoom 110%', 'Zoom 125%'], profile(login));
          option('Channel audio EQ', 'audioEq', ['Off', 'Voice clarity', 'Bass cut', 'Crisp'], profile(login));
        }
        row(t('Channel banner'), 'Show', function () {
          close();
          showChannelBanner(true);
        });
      }
      row(t('Go to channel'), '→', function () {
        edit('Twitch login', '', function (v) {
          var target = v.toLowerCase();
          if (valid(target)) go(target);
          else notice('Enter a valid Twitch login');
        });
      });
      row(t('Live TV Guide'), '⊞', openZapper);
      row(t('Scan QR on phone'), '▦', function () {
        openQr('stream');
      });
      option('Channel patrol', 'patrolMinutes', ['Off', 2, 5, 10, 15]);
      option('Hold patrol on hype', 'patrolHoldHype');
      if (pins.length > 1) {
        row(t('Reorder pins'), '↕', function () {
          open('Reorder pins');
        });
      }
      option('Favorite live alerts', 'liveAlerts');
      row(t('Blocked channels'), prefs.blockedChannels || 'Edit', function () {
        edit('Comma-separated logins to hide on Browse', prefs.blockedChannels, function (v) {
          prefs.blockedChannels = v;
          save();
        });
      });
      row(t('Blocked categories'), prefs.blockedCategories || 'Edit', function () {
        edit('Comma-separated games/categories to hide', prefs.blockedCategories, function (v) {
          prefs.blockedCategories = v;
          save();
        });
      });
      row(t('Previous channel'), '↩', previous);
      row(t('Refresh live status'), '↻', function () {
        refreshLive(true);
      });
      sortedChannels(
        pins.concat(
          historyList.filter(function (n) {
            return pins.indexOf(n) < 0;
          })
        )
      ).forEach(function (n) {
        var pinSlot = pins.indexOf(n);
        var label = pinSlot >= 0 && pinSlot < 9 ? pinSlot + 1 + '. ' + n : n;
        row(label, liveLabel(n, pinSlot >= 0 ? '★' : 'Recent'), function () {
          go(n);
        });
      });
      row(t('Clear recent channels'), '', function () {
        historyList = [];
        write('recent', []);
        render();
      });
    } else if (page === 'Chat') {
      option('Show chat', 'chat', null, selected(login));
      row(t('Topic pulse'), '✦', function () {
        close();
        runTopicPulse();
      });
      option('Cinema chat ticker', 'chatTicker', ['Off', 'All filtered', 'Mods & highlights']);
      option('Crowd sentiment bar', 'sentimentBar');
      option('Spotlight broadcaster', 'spotlightBroadcaster');
      row(t('Chatter spotlight'), prefs.spotlightUsers || 'Edit', function () {
        edit('Up to 10 comma-separated usernames', prefs.spotlightUsers, function (v) {
          prefs.spotlightUsers = v;
          save();
        });
      });
      option('Hype emote rain', 'emoteRain');
      row('Trigger emote rain', '🎉', function () {
        close();
        triggerEmoteRain();
      });
      option('Floating overlay', 'chatOverlay');
      option('Quiet chat auto-hide', 'quietChatHide');
      option('Bold chat text', 'chatBold');
      option('Chat line spacing', 'chatSpacing', ['Normal', 'Compact', 'Relaxed']);
      option('Text size', 'size', ['Native', 22, 28, 34, 40]);
      option('Opacity %', 'opacity', [100, 85, 70, 50, 30]);
      option('Width', 'width', ['Native', 20, 25, 30, 35, 40]);
      option('Position', 'side', ['Native', 'Left', 'Right']);
      option('BetterTTV', 'bttv');
      option('7TV', 'seven');
      option('FrankerFaceZ', 'ffz');
      option('Animated emotes', 'animatedEmotes');
      option('Zero-width emotes', 'zeroWidthEmotes');
      option('High-contrast usernames', 'contrastNames');
      option('Hide !commands & links', 'hideCommands');
      option('Hide chat badges', 'hideBadges');
      option('Hide ALL-CAPS', 'hideCaps');
      option('Chat pace limit', 'chatRate', ['Off', '1 / sec', '2 / sec', '3 / sec']);
      option('Chat timestamps', 'chatTimestamps');
      option('Alternating rows', 'chatShading');
      row(t('Highlight keywords'), prefs.highlights || 'Edit', function () {
        edit('Comma-separated words or users', prefs.highlights, function (v) {
          prefs.highlights = v;
          save();
        });
      });
      option('Mods & VIPs only', 'modsOnly');
      option('Hide sub & gift notices', 'hideNotices');
      option('Hide common bots', 'bots');
      option('Hide repeats', 'repeat');
      option('Hide emote spam', 'spam');
      row(t('Blocked words'), prefs.words || 'Edit', function () {
        edit('Comma-separated words', prefs.words, function (v) {
          prefs.words = v;
          save();
        });
      });
      row(t('Blocked users'), prefs.blockedUsers || 'Edit', function () {
        edit('Comma-separated usernames', prefs.blockedUsers, function (v) {
          prefs.blockedUsers = v;
          save();
        });
      });
    } else if (page === 'Rewards') {
      option('Claim bonus points', 'autoPoints');
      option('Claim earned Drops', 'autoDrops');
      option('Claim notifications', 'alerts');
      option('Drop progress', 'progress');
    } else if (page === 'Remote') {
      var actions = [
        'Settings',
        'Chat',
        'Previous',
        'Quality',
        'Channels',
        'Go to channel',
        'TV Guide',
        'QR handoff',
        'Magnifier',
        'Channel patrol',
        'Horror guard',
        'Voice focus',
        'A-B loop',
        'Radio mode',
        'Emote rain',
        'Scene mode',
        'Topic pulse',
        'Instant replay',
        'Smart viewing', 'What did I miss?', 'Personal highlights', 'Play slow replay', 'Ghost multiview', 'Tournament director',
        'Spoiler Shield',
        'Channel info',
        'Remote guide',
        'Bookmark',
        'Audio only',
        'Switch audio',
        'Swap streams',
        'Night audio',
        'Night dim',
        'Ad block',
        'Statistics',
        'Off'
      ];
      ['red', 'green', 'yellow', 'blue'].forEach(function (k) {
        option(k.toUpperCase(), k, actions);
      });
      option('CH+/CH- favorite surfing', 'channelKeys');
      option('Number keys 1–9 pins', 'numberKeys');
      row(t('Remote guide'), '›', function () {
        open('Remote guide');
      });
    } else if (page === 'Reset section') {
      Object.keys(SECTION_KEYS).forEach(function (sec) {
        row(t(sec), 'Reset', function () {
          resetSection(sec);
        });
      });
    } else if (page === 'Watch stats') {
      row('Total watch time', formatDuration((watchStats.totalSeconds || 0) * 1000));
      row('All-time ad breaks handled', String(watchStats.adBreaksTotal || 0));
      var topCh = Object.keys(watchStats.channels || {})
        .map(function (ch) {
          return [ch, watchStats.channels[ch] || 0];
        })
        .sort(function (a, b) {
          return b[1] - a[1];
        })
        .slice(0, 5);
      topCh.forEach(function (entry, idx) {
        row(idx + 1 + '. ' + entry[0], formatDuration(entry[1] * 1000), function () {
          go(entry[0]);
        });
      });
      row('Clear watch stats', '×', function () {
        watchStats = { totalSeconds: 0, adBreaksTotal: 0, channels: {} };
        write('watchStats', watchStats);
        notice('Watch stats cleared');
        render();
      });
    } else if (page === 'Preferences') {
      row(t('Viewer profile'), viewerState.names[viewerState.active] || 'Default', function () {
        open('Viewer profile');
      });
      option('UI language', 'language', i18n.languages);
      option('Menu theme', 'theme', Object.keys(THEMES));
      option('Menu side', 'menuSide', ['Right', 'Left']);
      option('Menu scale', 'menuScale', ['Compact', 'Normal', 'Large']);
      option('Start on', 'startup', ['Home', 'Following', 'Last channel']);
      option('Dim idle overlays', 'oled');
      option('OLED pixel shift', 'pixelShift');
      option('Safe mode', 'safeMode');
      option('Update alerts', 'updates');
      row(t('Check for updates'), '↻', function () {
        checkUpdate(true);
      });
      row(t('Export backup code'), 'Copy', function () {
        edit('Backup code (copy)', exportBackup(), function () {}, 12000);
      });
      row(t('Import backup code'), 'Paste', function () {
        edit('Paste backup code', '', importBackup, 12000);
      });
      row(t('Reset section'), '›', function () {
        open('Reset section');
      });
      row(
        confirmReset ? t('Confirm reset all settings') : t('Reset all settings'),
        confirmReset ? 'Press OK' : 'Defaults',
        function () {
          if (!confirmReset) {
            confirmReset = true;
            render();
          } else {
            resetAll();
          }
        }
      );
    } else if (page === 'Diagnostics') {
      renderSparklineSvg(panel, th);
      var activeAd = player.enabled && player.shouldHandle(login);
      row('Version', VERSION);
      row('Viewer profile', viewerState.names[viewerState.active] || 'Default');
      row('Safe mode', prefs.safeMode ? 'On (overlays paused)' : 'Off');
      row('Night schedule', isNightActive() ? 'Active (' + prefs.nightSchedule + ')' : prefs.nightSchedule);
      row('Ad handling', activeAd ? 'Active (' + player.mode + ')' : 'Bypassed / Off');
      row('Ad breaks handled', player.adBreaks + ' · Restored ' + player.returnsToNormal);
      row(
        'Resolutions',
        (player.normalHeight || 0) + 'p normal · ' + (player.alternateHeight || 0) + 'p alt'
      );
      row('Emotes loaded', String(addon.emotesLoaded || 0) + ' · Decorated ' + (addon.messagesDecorated || 0));
      row('Rewards claimed', 'Points ' + addon.pointBonusesClaimed + ' · Drops ' + addon.dropsClaimed);
      row(t('Watch stats'), formatDuration((watchStats.totalSeconds || 0) * 1000), function () {
        open('Watch stats');
      });
      row('Last error', player.lastError || addon.lastError || 'None');
      if (Array.isArray(player.events) && player.events.length) {
        player.events
          .slice(-5)
          .reverse()
          .forEach(function (ev) {
            row('Event ' + formatClockSec(ev.time), ev.mode);
          });
      }
      row('Refresh diagnostics', '↻', render);
    } else if (page === 'Multiview') {
      row(t('Second channel'), second ? second.title : 'Enter login', function () {
        edit('Twitch login', '', startSecond);
      });
      var layouts = ['Picture in picture', 'Split 50/50', 'Split 70/30'];
      row(t('Layout'), layout, function (dir) {
        layout = layouts[(layouts.indexOf(layout) + dir + layouts.length) % layouts.length];
        write('mvLayout', layout, true);
        paint();
        render();
      });
      option('PiP corner', 'pipCorner', ['Bottom right', 'Top right', 'Bottom left', 'Top left']);
      option('PiP size', 'pipSize', ['Small', 'Medium', 'Large']);
      option('Second quality', 'secondQuality', ['360p', '480p', '720p']);
      option('Second volume %', 'secondVolume', [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
      option('Multiview Auto-Duck', 'autoDuck');
      row(t('Listen to'), t(audioTarget), function () {
        switchAudio();
        render();
      });
      row(t('Swap Main ↔ Second'), '⇄', swapStreams);
      if (login && second && second.title) {
        row('Save current pair', '★', saveMultiviewPair);
      }
      row(t('Stop second stream'), '×', function () {
        stopSecond();
        render();
      });
      mvPairs.forEach(function (p, i) {
        row('★ ' + p.main + ' + ' + p.second, p.layout + ' · ‹ Del', function (dir) {
          if (dir < 0) {
            mvPairs = mvPairs.filter(function (_, idx) {
              return idx !== i;
            });
            write('mvPairs', mvPairs);
            render();
          } else {
            launchMultiviewPair(p);
          }
        });
      });
      sortedChannels(
        pins.concat(historyList).filter(function (n, i, list) {
          return n !== login && list.indexOf(n) === i;
        })
      ).forEach(function (n) {
        row(n, liveLabel(n, 'Play second'), function () {
          startSecond(n);
        });
      });
    }
    var list = element('div', panel, 'max-height:66vh;overflow:auto');
    index = Math.max(0, Math.min(index, rows.length - 1));
    rows.forEach(function (r, i) {
      var focused = i === index;
      var button = element(
        'button',
        list,
        'display:flex;width:100%;justify-content:space-between;align-items:center;font:inherit;text-align:left;border:0;border-radius:12px;margin-bottom:5px;padding:14px 16px;color:' +
          (focused ? th.focusFg : th.rowFg) +
          ';background:' +
          (focused ? th.focusBg : th.rowBg)
      );
      element('span', button, '', r.name);
      element(
        'span',
        button,
        'max-width:52%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:' +
          (focused ? th.focusValFg : th.valFg),
        r.value
      );
      button.onclick = function () {
        index = i;
        r.run(1);
      };
      if (focused) {
        button.focus();
        list.scrollTop = Math.max(0, button.offsetTop - list.offsetTop - list.clientHeight / 2);
      }
    });
    element(
      'div',
      panel,
      'font-size:.8em;margin-top:18px;color:' + th.muted,
      t('↑ ↓  Browse     ‹ ›  Change     OK  Select     Back  Return')
    );
  }
  function paint() {
    var th = activeTheme(),
      chat = 'main > aside',
      rules = [];
    var shift = prefs.pixelShift ? SHIFT_OFFSETS[shiftStep % SHIFT_OFFSETS.length] : [0, 0];
    if (panel) {
      var scaleMap = { Compact: ['480px', '21px'], Normal: ['580px', '25px'], Large: ['680px', '29px'] };
      var sc = scaleMap[prefs.menuScale] || scaleMap.Normal;
      panel.style.width = sc[0];
      panel.style.fontSize = sc[1];
      panel.style.background = th.bg;
      panel.style.border = th.border;
      if (prefs.menuSide === 'Left') {
        panel.style.left = '3vw';
        panel.style.right = 'auto';
      } else {
        panel.style.right = '3vw';
        panel.style.left = 'auto';
      }
    }
    if (toast) {
      toast.style.background = th.bg;
      toast.style.border = th.border;
    }
    if (hud) {
      hud.style.background = th.bg;
      hud.style.border = th.border;
      var hudPos = {
        'Top left': ['4vh', 'auto', 'auto', '3vw'],
        'Top right': ['4vh', '3vw', 'auto', 'auto'],
        'Bottom left': ['auto', 'auto', '5vh', '3vw'],
        'Bottom right': ['auto', '3vw', '5vh', 'auto']
      }[prefs.hudCorner] || ['4vh', 'auto', 'auto', '3vw'];
      hud.style.top = hudPos[0];
      hud.style.right = hudPos[1];
      hud.style.bottom = hudPos[2];
      hud.style.left = hudPos[3];
      hud.style.transform = prefs.pixelShift ? 'translate(' + shift[0] + 'px,' + shift[1] + 'px)' : '';
    }
    if (prefs.safeMode) {
      if (dimLayer) dimLayer.style.display = 'none';
      if (tintLayer) tintLayer.style.display = 'none';
      if (adVeil) adVeil.style.display = 'none';
      if (flashVeil) flashVeil.style.display = 'none';
      if (glowLayer) glowLayer.style.display = 'none';
      if (tickerBar) tickerBar.style.display = 'none';
      if (spotlightCard) spotlightCard.style.display = 'none';
      if (oledMasks) oledMasks.textContent = '';
      style.textContent = '';
      return;
    }
    rules.push('html.purple-hide-cursor,html.purple-hide-cursor *{cursor:none!important}');
    if (prefs.spoilerShield) {
      rules.push(
        '[data-a-target="player-seekbar"],[data-a-target="player-seekbar-duration"],[data-a-target="player-seekbar-current-time"],.seekbar-bar,[class*="seekbar" i]{opacity:0!important;pointer-events:none!important}'
      );
    }
    if (prefs.hideChrome) {
      rules.push(
        'html.purple-chrome-idle [data-a-target="player-overlay-click-handler"] ~ div:not([data-a-target="player-captions-container"]),html.purple-chrome-idle .player-overlay-background{opacity:0!important;transition:opacity .4s ease!important}'
      );
    }
    var tickerActive = prefs.chatTicker !== 'Off' && !!login;
    var chatVisible = !tickerActive && (gameValue('chat', selected(login).chat) || hypePeekUntil > Date.now());
    if (!chatVisible) rules.push(chat + '{display:none!important}');
    if (tickerActive && (!second || !(layout === 'Split 50/50' || layout === 'Split 70/30'))) {
      rules.push('video[data-purple-main]{width:100vw!important;max-width:100vw!important}');
    }
    if (prefs.size !== 'Native')
      rules.push(
        chat +
          ' span:not([data-bttv-text-host]){font-size:' +
          prefs.size +
          'px!important;line-height:1.3!important}'
      );
    if (prefs.chatBold)
      rules.push(chat + ' span:not([data-bttv-text-host]){font-weight:700!important}');
    if (prefs.chatSpacing === 'Compact')
      rules.push(chat + ' .r-1xq2hnv,' + chat + ' [data-a-target="chat-line-message"]{padding:1px 4px!important;line-height:1.15!important}');
    else if (prefs.chatSpacing === 'Relaxed')
      rules.push(chat + ' .r-1xq2hnv,' + chat + ' [data-a-target="chat-line-message"]{padding:6px 8px!important;line-height:1.55!important}');
    var isSplit = layout === 'Split 50/50' || layout === 'Split 70/30';
    if (gameValue('chatOverlay', prefs.chatOverlay) && chatVisible) {
      var ow = prefs.width === 'Native' ? 28 : prefs.width;
      var pos =
        prefs.side === 'Left'
          ? 'left:2vw!important;right:auto!important;'
          : 'right:2vw!important;left:auto!important;';
      var shiftCss = prefs.pixelShift ? 'transform:translate(' + shift[0] + 'px,' + shift[1] + 'px)!important;' : '';
      rules.push(
        chat +
          '{position:fixed!important;top:3vh!important;bottom:3vh!important;height:94vh!important;transform:none!important;' +
          pos +
          shiftCss +
          'width:' +
          ow +
          'vw!important;max-width:' +
          ow +
          'vw!important;z-index:2147483640!important;background:rgba(12,10,18,.58)!important;border-radius:16px!important;padding:12px!important;box-sizing:border-box!important;text-shadow:0 1px 4px #000!important;transition:opacity .5s ease!important}'
      );
      if (!second || !isSplit) {
        rules.push('video[data-purple-main]{width:100vw!important;max-width:100vw!important}');
      }
    } else {
      if (prefs.width !== 'Native')
        rules.push(chat + '{width:' + prefs.width + 'vw!important;flex-basis:' + prefs.width + 'vw!important}');
      if (prefs.side !== 'Native')
        rules.push(chat + '{order:' + (prefs.side === 'Left' ? -10 : 10) + '!important}');
    }
    rules.push(
      chat +
        '{opacity:' +
        prefs.opacity / 100 +
        '!important} [data-purple-hidden],[data-purple-throttled],[data-purple-badge-hidden],[data-purple-browse-hidden]{display:none!important}'
    );
    rules.push(
      '[data-purple-highlight]{background:rgba(145,96,234,.28)!important;border-left:4px solid #a970ff!important;padding-left:8px!important;border-radius:6px!important}'
    );
    if (prefs.hideBadges) {
      rules.push(
        chat + ' [data-a-target="chat-badge"],' + chat + ' .chat-badge,' + chat + ' img[data-badge]{display:none!important}'
      );
    }
    if (prefs.chatShading) {
      rules.push(
        chat +
          ' .r-1xq2hnv:nth-child(even),' +
          chat +
          ' [data-a-target="chat-line-message"]:nth-child(even){background:rgba(255,255,255,.06)!important;border-radius:6px!important;padding:2px 6px!important}'
      );
    }
    rules.push('html.purple-idle main > aside{opacity:.18!important}');
    rules.push('html.purple-chat-quiet main > aside{opacity:0!important;pointer-events:none!important}');
    if (prefs.ccSize !== 'Native' || prefs.ccColor !== 'Native' || prefs.ccBg !== 'Native') {
      var ccParts = [];
      if (prefs.ccSize !== 'Native') ccParts.push('font-size:' + prefs.ccSize + 'px!important');
      if (prefs.ccColor !== 'Native') {
        var colors = { White: '#ffffff', Yellow: '#ffe84d', Cyan: '#67f5ff' };
        ccParts.push('color:' + (colors[prefs.ccColor] || '#ffffff') + '!important');
      }
      if (prefs.ccBg !== 'Native')
        ccParts.push('background-color:rgba(0,0,0,' + prefs.ccBg / 100 + ')!important');
      var ccRule = ccParts.join(';');
      rules.push(
        'video::cue{' +
          ccRule +
          '} [data-a-target="player-captions-container"] span,.player-captions-container span{' +
          ccRule +
          '}'
      );
    }
    if (dimLayer) {
      var dimOpacity = Math.max(0, Math.min(0.85, (100 - effectiveDim()) / 100));
      dimLayer.style.display = dimOpacity > 0 ? 'block' : 'none';
      dimLayer.style.opacity = String(dimOpacity);
    }
    if (tintLayer) {
      var effTint = effectiveWarmTint();
      var tintAlpha = effTint === 'Amber' ? 0.22 : effTint === 'Warm' ? 0.12 : 0;
      tintLayer.style.display = tintAlpha > 0 ? 'block' : 'none';
      tintLayer.style.opacity = String(tintAlpha);
    }
    if (glowLayer) {
      if (prefs.ambientGlow && ambientCss) {
        glowLayer.style.display = 'block';
        glowLayer.style.background =
          'radial-gradient(ellipse at center, ' + ambientCss + ' 0%, rgba(0,0,0,0) 74%)';
      } else {
        glowLayer.style.display = 'none';
      }
    }
    if (oledMasks) {
      oledMasks.textContent = '';
      var activeCorners = [
        prefs.maskTL && 'TL',
        prefs.maskTR && 'TR',
        prefs.maskBL && 'BL',
        prefs.maskBR && 'BR'
      ].filter(Boolean);
      smart.cornerMaskCss(activeCorners, prefs.maskOpacity).forEach(function (m) {
        var el = element('div', oledMasks, m.css);
        el.setAttribute('data-purple-mask', m.corner);
      });
    }
    if (prefs.ambientGlow && ambientCss) {
      rules.push('video[data-purple-main]{box-shadow:0 0 90px ' + ambientCss + '!important}');
    }
    if (gameValue('contrast', prefs.contrast) !== 100 || gameValue('saturation', prefs.saturation) !== 100) {
      rules.push(
        'video[data-purple-main]{filter:contrast(' +
          gameValue('contrast', prefs.contrast) +
          '%) saturate(' +
          gameValue('saturation', prefs.saturation) +
          '%)!important}'
      );
    }
    if (!second || !isSplit) {
      var fit = effectiveVideoFit();
      if (fit === 'Fill') rules.push('video[data-purple-main]{object-fit:cover!important}');
      if (prefs.magnifier !== 'Off') {
        var origins = {
          Center: '50% 50%',
          'Top left': '0% 0%',
          'Top right': '100% 0%',
          'Bottom left': '0% 100%',
          'Bottom right': '100% 100%'
        };
        rules.push(
          'video[data-purple-main]{transform-origin:' +
            (origins[prefs.magnifier] || '50% 50%') +
            '!important;transform:scale(2)!important;transition:transform .25s ease!important}'
        );
      } else if (fit === 'Zoom 110%') {
        rules.push('video[data-purple-main]{transform:scale(1.1)!important}');
      } else if (fit === 'Zoom 125%') {
        rules.push('video[data-purple-main]{transform:scale(1.25)!important}');
      }
    }
    if (second) {
      var secondActive = audioTarget === 'Second' || audioTarget === 'Both';
      var mainActive = audioTarget === 'Main' || audioTarget === 'Both';
      var sizes = {
        Small: 'width:24vw;height:13.5vw;',
        Medium: 'width:32vw;height:18vw;',
        Large: 'width:42vw;height:23.6vw;'
      };
      var corners = {
        'Bottom right': 'right:3vw;bottom:5vh;',
        'Top right': 'right:3vw;top:5vh;',
        'Bottom left': 'left:3vw;bottom:5vh;',
        'Top left': 'left:3vw;top:5vh;'
      };
      var secondBorder = secondActive
        ? 'border:4px solid #a970ff;box-shadow:0 0 22px rgba(169,112,255,.55);'
        : 'border:3px solid rgba(255,255,255,.25);';
      var splitSecondW = layout === 'Split 70/30' ? '30vw' : '50vw';
      var splitMainW = layout === 'Split 70/30' ? '70vw' : '50vw';
      second.style.cssText =
        'position:fixed;z-index:2147483642;object-fit:contain;background:black;box-sizing:border-box;' +
        secondBorder +
        (isSplit
          ? 'right:0;top:0;width:' + splitSecondW + ';height:100vh;'
          : (corners[prefs.pipCorner] || corners['Bottom right']) + (sizes[prefs.pipSize] || sizes.Medium));
      if (isSplit) {
        var mainBorder = mainActive ? 'outline:4px solid #a970ff!important;outline-offset:-4px!important;' : '';
        rules.push(
          'video[data-purple-main]{position:fixed!important;inset:0 auto auto 0!important;left:0!important;top:0!important;width:' +
            splitMainW +
            '!important;height:100vh!important;object-fit:contain!important;background:black;z-index:2147483641!important;' +
            mainBorder +
            '}'
        );
      }
    }
    style.textContent = rules.join('\n');
  }
  function boostContrast(el) {
    if (!el) return;
    if (!prefs.contrastNames) {
      if (el.hasAttribute('data-purple-contrast')) {
        el.style.color = el.getAttribute('data-purple-orig-color') || '';
        el.removeAttribute('data-purple-contrast');
        el.removeAttribute('data-purple-orig-color');
      }
      return;
    }
    if (el.hasAttribute('data-purple-contrast')) return;
    var rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(w.getComputedStyle(el).color || '');
    if (!rgb) return;
    var r = +rgb[1],
      g = +rgb[2],
      b = +rgb[3];
    var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum < 110) {
      el.setAttribute('data-purple-orig-color', el.style.color || '');
      el.setAttribute('data-purple-contrast', '1');
      el.style.color =
        'rgb(' +
        Math.round(r + (255 - r) * 0.55) +
        ',' +
        Math.round(g + (255 - g) * 0.55) +
        ',' +
        Math.round(b + (255 - b) * 0.55) +
        ')';
    }
  }
  function filterBrowse() {
    var blockedCh = prefs.blockedChannels
      .toLowerCase()
      .split(',')
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var blockedCat = prefs.blockedCategories
      .toLowerCase()
      .split(',')
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var active = !login && (blockedCh.length > 0 || blockedCat.length > 0);
    if (!active) {
      Array.prototype.forEach.call(d.querySelectorAll('[data-purple-browse-hidden]'), function (el) {
        el.removeAttribute('data-purple-browse-hidden');
      });
      return;
    }
    var cards = d.querySelectorAll('article, [data-a-target*="card" i], main a[href^="/"]');
    Array.prototype.forEach.call(cards, function (el) {
      if (el.closest('#purple-panel')) return;
      var card = el.closest('article,[data-a-target*="card" i]') || el;
      var link = card.matches('a[href^="/"]') ? card : card.querySelector('a[href^="/"]');
      var slug = link ? addon.channelFromPath(link.getAttribute('href') || '') : null;
      var text = (card.textContent || '').toLowerCase();
      var hide =
        (slug && blockedCh.indexOf(slug) >= 0) ||
        blockedCat.some(function (cat) {
          return text.indexOf(cat) >= 0;
        });
      if (hide && !card.hasAttribute('data-purple-browse-hidden'))
        card.setAttribute('data-purple-browse-hidden', '1');
      if (!hide && card.hasAttribute('data-purple-browse-hidden'))
        card.removeAttribute('data-purple-browse-hidden');
    });
  }
  function filterChat() {
    var seen = Object.create(null),
      words = prefs.words
        .toLowerCase()
        .split(',')
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean),
      blockedUsers = prefs.blockedUsers
        .toLowerCase()
        .split(',')
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean),
      highlightTerms = prefs.highlights
        .toLowerCase()
        .split(',')
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean),
      spotlightList = smart.parseSpotlightList(prefs.spotlightUsers),
      spotlightActive = spotlightList.length > 0 || prefs.spotlightBroadcaster,
      rateLimit = prefs.chatRate === 'Off' ? 0 : parseInt(prefs.chatRate, 10) || 0,
      nowSec = Math.floor(Date.now() / 1000);
    if (nowSec !== chatSec) {
      chatSec = nowSec;
      chatShownInSec = 0;
    }
    var notices = d.querySelectorAll(
      'main > aside [data-a-target="user-notice-line"],main > aside [data-test-selector="user-notice-line"],main > aside .user-notice-line'
    );
    Array.prototype.forEach.call(notices, function (el) {
      if (prefs.hideNotices && !el.hasAttribute('data-purple-hidden')) el.setAttribute('data-purple-hidden', '');
      if (!prefs.hideNotices && el.hasAttribute('data-purple-hidden')) el.removeAttribute('data-purple-hidden');
    });
    var lines = d.querySelectorAll(
      'main > aside .r-1xq2hnv,main > aside [data-a-target="chat-line-message"]'
    );
    Array.prototype.forEach.call(lines, function (line) {
      var user = line.querySelector('.r-19fr07j,[data-a-target="chat-message-username"]');
      var name = user ? user.textContent.replace(/[:\s]/g, '').toLowerCase() : '';
      boostContrast(user);
      if (user) {
        Array.prototype.forEach.call(line.querySelectorAll('img'), function (img) {
          if (img.closest('[data-twitch-addon]')) return;
          var beforeUser = !!(img.compareDocumentPosition(user) & 4);
          var badgeAlt = /subscriber|prime|bits|cheer|partner|founder|gifter|turbo|verified|moderator|vip|broadcaster/i.test(
            img.alt || ''
          );
          if (prefs.hideBadges && (beforeUser || badgeAlt)) {
            if (!img.hasAttribute('data-purple-badge-hidden')) img.setAttribute('data-purple-badge-hidden', '1');
          } else if (img.hasAttribute('data-purple-badge-hidden')) {
            img.removeAttribute('data-purple-badge-hidden');
          }
        });
      }
      var rawText = '',
        images = line.querySelectorAll('img:not([data-purple-badge-hidden])').length;
      var walker = d.createTreeWalker(line, 4);
      while (walker.nextNode()) {
        var parent = walker.currentNode.parentElement;
        if (!parent.closest('[data-twitch-addon],[data-purple-ts]') && (!user || !user.contains(parent)))
          rawText += walker.currentNode.data;
      }
      rawText = rawText.trim();
      if (!(replayActive && prefs.chatHistory) && spotlightActive && name && rawText && !line.hasAttribute('data-purple-spot-seen')) {
        line.setAttribute('data-purple-spot-seen', '1');
        if (smart.matchesSpotlight(name, prefs.spotlightBroadcaster ? login : '', spotlightList)) {
          showSpotlight(user ? user.textContent.replace(/[:\s]/g, '') : name, rawText);
        }
      }
      var text = rawText.toLowerCase();
      var letters = rawText.replace(/[^A-Za-z]/g, '');
      var upperCount = (letters.match(/[A-Z]/g) || []).length;
      var isCapsSpam = letters.length >= 8 && upperCount / letters.length >= 0.8;
      var isPrivileged =
        (login && name === login) ||
        !!line.querySelector(
          'img[alt*="Moderator" i],img[alt*="Broadcaster" i],img[alt*="VIP" i],img[alt*="Staff" i],[data-badge="moderator"],[data-badge="broadcaster"],[data-badge="vip"]'
        );
      var isHighlighted =
        highlightTerms.length > 0 &&
        ((name && highlightTerms.indexOf(name) >= 0) ||
          highlightTerms.some(function (term) {
            return text.indexOf(term) >= 0;
          }));
      if (isHighlighted && !line.hasAttribute('data-purple-highlight'))
        line.setAttribute('data-purple-highlight', '1');
      if (!isHighlighted && line.hasAttribute('data-purple-highlight'))
        line.removeAttribute('data-purple-highlight');

      if (prefs.chatTimestamps) {
        if (!line.querySelector('[data-purple-ts]')) {
          var ts = d.createElement('span');
          ts.setAttribute('data-purple-ts', '1');
          ts.style.cssText = 'color:#a89ec0;font-size:.82em;margin-right:8px';
          ts.textContent = formatClock(Date.now(), '24h');
          line.insertBefore(ts, line.firstChild);
        }
      } else {
        var oldTs = line.querySelector('[data-purple-ts]');
        if (oldTs) oldTs.remove();
      }

      var hide =
        (prefs.bots && /^(nightbot|streamelements|streamlabs|moobot|fossabot|wizebot)$/.test(name)) ||
        (blockedUsers.length && name && blockedUsers.indexOf(name) >= 0) ||
        (prefs.modsOnly && !isPrivileged) ||
        (prefs.hideCommands && (/^!\S+/.test(text) || /(?:https?:\/\/|www\.)\S+/i.test(text))) ||
        (prefs.hideCaps && isCapsSpam) ||
        (prefs.spoilerShield && smart.isSpoilerText(rawText, prefs.spoilerTerms)) ||
        (prefs.hideNotices && !name && /\b(subscribed|gifted|cheered|raiding|hype train)\b/i.test(text)) ||
        (prefs.spam && images >= 6) ||
        (prefs.repeat && text && seen[text]) ||
        words.some(function (word) {
          return text.indexOf(word) >= 0;
        });
      seen[text] = true;
      if (hide && !line.hasAttribute('data-purple-hidden')) line.setAttribute('data-purple-hidden', '');
      if (!hide && line.hasAttribute('data-purple-hidden')) line.removeAttribute('data-purple-hidden');

      if (rateLimit > 0) {
        if (!line.hasAttribute('data-purple-seen')) {
          line.setAttribute('data-purple-seen', '1');
          if (!hide && !isPrivileged && !isHighlighted) {
            if (chatShownInSec >= rateLimit) line.setAttribute('data-purple-throttled', '1');
            else chatShownInSec++;
          }
        }
      } else if (line.hasAttribute('data-purple-throttled')) {
        line.removeAttribute('data-purple-throttled');
      }
    });
  }
  function stopSecond() {
    clearTimeout(loading);
    if (second) {
      second.onerror = null;
      second.pause();
      second.removeAttribute('src');
      second.load();
      second.remove();
      second = null;
    }
    if (audioTarget !== 'Main' && video) video.muted = oldMute;
    audioTarget = 'Main';
    paint();
  }
  function applySecondAudio() {
    if (!second || !video) return;
    second.volume = prefs.secondVolume / 100;
    if (audioTarget === 'Main') {
      video.muted = oldMute;
      second.muted = true;
    } else if (audioTarget === 'Second') {
      video.muted = true;
      second.muted = false;
    } else {
      video.muted = oldMute;
      second.muted = false;
      applyAudioFX(video);
    }
    paint();
  }
  function switchAudio() {
    if (!second || !video || second.readyState < 2) return notice('Start a second stream first');
    if (audioTarget === 'Main') {
      oldMute = video.muted;
      audioTarget = 'Second';
    } else if (audioTarget === 'Second') {
      audioTarget = 'Both';
    } else {
      audioTarget = 'Main';
    }
    applySecondAudio();
    notice('Audio · ' + audioTarget);
  }
  function swapStreams() {
    if (!second || !second.title || !login) return notice('Start a second stream first');
    var target = second.title;
    write('swapSecond', { channel: login, layout: layout }, true);
    go(target);
  }
  function startSecond(name) {
    name = name.toLowerCase();
    if (!video || !login || !valid(name) || name === login)
      return notice('Choose a different channel while watching live');
    stopSecond();
    if (page) close();
    var v = (second = element('video', d.body));
    v.setAttribute('data-purple-second', '');
    v.title = name;
    v.muted = true;
    v.volume = prefs.secondVolume / 100;
    v.autoplay = true;
    oldMute = video.muted;
    audioTarget = 'Main';
    paint();
    function fail() {
      if (second === v) {
        stopSecond();
        notice('Second stream unavailable · check channel or TV support');
      }
    }
    v.onerror = fail;
    loading = setTimeout(fail, 18000);
    v.onplaying = function () {
      if (second === v) clearTimeout(loading);
    };
    player
      .secondary(name, parseInt(prefs.secondQuality, 10) || 480)
      .then(function (url) {
        if (second !== v) return;
        v.src = url;
        return v.play();
      })
      .catch(fail);
  }
  function checkUpdate(manual) {
    if (!manual && Date.now() - readGlobal('checked', 0) < 86400000) return;
    writeGlobal('checked', Date.now());
    w.fetch('https://api.github.com/repos/rsm23/violet-no-ads-webos/releases/latest', { credentials: 'omit' })
      .then(function (r) {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(function (data) {
        var parts = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(data.tag_name);
        if (!parts) throw Error();
        var installed = VERSION.split('.').map(Number);
        var firstDifference = installed.findIndex(function (part, i) {
          return part !== Number(parts[i + 1]);
        });
        if (firstDifference >= 0 && Number(parts[firstDifference + 1]) > installed[firstDifference])
          notice(data.tag_name + ' available in Homebrew Channel');
        else if (manual) notice('No newer release found');
      })
      .catch(function () {
        if (manual) notice('Could not check for updates');
      });
  }
  function action(name) {
    if (name === 'Chat') {
      var target = selected(login);
      target.chat = !target.chat;
      save();
      notice(target.chat ? 'Chat enabled' : 'Chat hidden');
    } else if (name === 'Previous') previous();
    else if (name === 'TV Guide') openZapper();
    else if (name === 'QR handoff') openQr('stream');
    else if (name === 'Magnifier') {
      var mags = ['Off', 'Center', 'Top left', 'Top right', 'Bottom left', 'Bottom right'];
      prefs.magnifier = mags[(mags.indexOf(prefs.magnifier) + 1) % mags.length];
      save();
      notice(prefs.magnifier === 'Off' ? 'Magnifier off' : '🔎 Zoom · ' + prefs.magnifier + ' (2×)');
    } else if (name === 'Channel patrol') {
      var patrolOpts = ['Off', 2, 5, 10, 15];
      prefs.patrolMinutes = patrolOpts[(patrolOpts.indexOf(prefs.patrolMinutes) + 1) % patrolOpts.length];
      patrolNextAt = prefs.patrolMinutes === 'Off' ? 0 : Date.now() + Number(prefs.patrolMinutes) * 60000;
      write('patrolNext', patrolNextAt, true);
      save();
      notice(prefs.patrolMinutes === 'Off' ? 'Channel patrol off' : '📺 Channel patrol · every ' + prefs.patrolMinutes + 'm');
    } else if (name === 'Horror guard') {
      prefs.horrorGuard = !prefs.horrorGuard;
      save();
      notice(prefs.horrorGuard ? 'Jumpscare & flash guard on' : 'Jumpscare & flash guard off');
    } else if (name === 'Voice focus') {
      var spModes = ['Stereo', 'Center voice', 'Mono'];
      prefs.audioSpatial = spModes[(spModes.indexOf(prefs.audioSpatial) + 1) % spModes.length];
      save();
      notice('Voice focus · ' + prefs.audioSpatial);
    } else if (name === 'A-B loop') toggleABLoop();
    else if (name === 'Radio mode') enterRadioMode();
    else if (name === 'Emote rain') triggerEmoteRain();
    else if (name === 'Scene mode') {
      var sceneList = Object.keys(smart.SCENE_MODES);
      if (sceneList.length) {
        var nextScene = sceneList[(sceneList.indexOf(prefs.activeScene) + 1) % sceneList.length];
        applySceneMode(nextScene);
      }
    } else if (name === 'Topic pulse') runTopicPulse();
    else if (name === 'Play slow replay') session.replay();
    else if (['Smart viewing','What did I miss?','Personal highlights','Ghost multiview','Tournament director'].indexOf(name) >= 0) open(name);
    else if (name === 'Instant replay') toggleInstantReplay();
    else if (name === 'Spoiler Shield') {
      prefs.spoilerShield = !prefs.spoilerShield;
      save();
      notice(prefs.spoilerShield ? 'Spoiler Shield enabled' : 'Spoiler Shield off');
    } else if (name === 'Channel info') showChannelBanner(true);
    else if (name === 'Remote guide') open('Remote guide');
    else if (name === 'Bookmark') addBookmark();
    else if (name === 'Go to channel') {
      open('Channels');
      edit('Twitch login', '', function (v) {
        var dest = v.toLowerCase();
        if (valid(dest)) go(dest);
        else notice('Enter a valid Twitch login');
      });
    } else if (name === 'Statistics') {
      prefs.stats = !prefs.stats;
      save();
    } else if (name === 'Audio only') enterAudioOnly();
    else if (name === 'Switch audio') switchAudio();
    else if (name === 'Swap streams') swapStreams();
    else if (name === 'Night audio') {
      var levels = ['Off', 'Normal', 'Strong'];
      prefs.nightAudio = levels[(levels.indexOf(prefs.nightAudio) + 1) % levels.length];
      save();
      notice('Night audio · ' + prefs.nightAudio);
    } else if (name === 'Night dim') {
      var dims = [100, 70, 40];
      prefs.dim = dims[(dims.indexOf(prefs.dim) + 1) % dims.length];
      save();
      notice('Screen dim · ' + prefs.dim + '%');
    } else if (name === 'Ad block') {
      var adTarget = selected(login);
      adTarget.adBlock = !adTarget.adBlock;
      save();
      notice(adTarget.adBlock ? 'Ad handling enabled' : 'Ad handling bypassed');
    } else open(name);
  }
  var held = null,
    replay = false,
    returnInOverlay = false;
  function input(e) {
    if (replay || !panel) return;
    idle = Date.now();
    if (offlineAt) cancelOfflineSwitch();
    var key = e.keyCode,
      back = key === 461 || key === 27 || key === 10009;
    function eat() {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (key === 461 && returnInOverlay) {
      eat();
      return;
    }
    var blackScreen = black.style.display === 'block';
    if (key === 461 && (page || qrOpen || zapperOpen || blackScreen)) returnInOverlay = true;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
    if (blackScreen) {
      eat();
      if (radioMode && (key === 427 || key === 428 || key === 33 || key === 34)) {
        if (!e.repeat) surfChannel(key === 427 || key === 33 ? 1 : -1);
        return;
      }
      exitAudioOnly();
      return;
    }
    if (qrOpen) {
      eat();
      if (back || key === 13) closeQr();
      else if ((key === 37 || key === 39) && login) {
        qrMode = qrMode === 'chat' ? 'stream' : 'chat';
        renderQrModal();
      }
      return;
    }
    if (zapperOpen) {
      eat();
      if (back || key === 48 || key === 458) {
        closeZapper();
      } else if (key === 37 || key === 39) {
        if (zapperItems.length) {
          zapperIndex = (zapperIndex + (key === 39 ? 1 : -1) + zapperItems.length) % zapperItems.length;
          renderZapper();
        }
      } else if (key === 13 && zapperItems[zapperIndex]) {
        var tuneTarget = zapperItems[zapperIndex];
        closeZapper();
        go(tuneTarget);
      } else if (key === 405 && zapperItems[zapperIndex]) {
        var pipTarget = zapperItems[zapperIndex];
        closeZapper();
        startSecond(pipTarget);
      }
      return;
    }
    if (page) {
      eat();
      if (held && held.long) return;
      if (back) {
        if (page === 'Settings') close();
        else if (['What did I miss?', 'Personal highlights', 'Picture tools', 'Ghost multiview', 'Tournament director'].indexOf(page) >= 0) open('Smart viewing');
        else if (page === 'Reorder pins') open('Channels');
        else if (page === 'Bookmarks') open('Playback');
        else if (page === 'Viewer profile' || page === 'Reset section') open('Preferences');
        else if (page === 'OLED corner masks') open('Video & Audio');
        else if (page === 'Watch stats') open('Diagnostics');
        else if (page === 'Remote guide') open('Remote');
        else open('Settings');
      } else if (key === 38 || key === 40) {
        index = (index + (key === 40 ? 1 : -1) + rows.length) % rows.length;
        render();
      } else if (key === 13 || key === 37 || key === 39) rows[index].run(key === 37 ? -1 : 1);
      return;
    }
    if (key === 405 && session && session.offer()) {
      eat();
      if (!e.repeat) session.replay();
      return;
    }
    if (key === 404 && liveAlertTarget && Date.now() < liveAlertUntil) {
      eat();
      if (!e.repeat) {
        var jumpTo = liveAlertTarget;
        liveAlertTarget = '';
        liveAlertUntil = 0;
        go(jumpTo);
      }
      return;
    }
    if (prefs.channelKeys && (key === 427 || key === 428 || key === 33 || key === 34)) {
      eat();
      if (!e.repeat) surfChannel(key === 427 || key === 33 ? 1 : -1);
      return;
    }
    if ((key === 458 || (key === 48 && !e.ctrlKey && !e.altKey && !e.metaKey))) {
      eat();
      if (!e.repeat) openZapper();
      return;
    }
    if (prefs.numberKeys && key >= 49 && key <= 57 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      var pinTarget = pins[key - 49];
      if (pinTarget) {
        eat();
        if (!e.repeat) {
          if (pinTarget !== login) go(pinTarget);
          else notice('Already watching ' + pinTarget);
        }
        return;
      }
    }
    if ((key === 412 || key === 417) && isVod()) {
      eat();
      if (!e.repeat) seekVod(key === 417 ? prefs.vodSkip : -prefs.vodSkip);
      return;
    }
    var color = { 403: 'red', 404: 'green', 405: 'yellow', 406: 'blue' }[key];
    if (color && prefs[color] !== 'Off') {
      eat();
      if (!e.repeat) action(prefs[color]);
      return;
    }
    if (key !== 13 && !back) return;
    eat();
    if (held || e.repeat) return;
    held = { key: key, target: e.target, event: e };
    held.timer = setTimeout(function () {
      held.long = true;
      if (back) location.assign('/');
      else open('Settings');
    }, 700);
  }
  function release(e) {
    if (e.keyCode === 461 && returnInOverlay) {
      returnInOverlay = false;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (!held || e.keyCode !== held.key) {
      if (page && !panel.querySelector('input')) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      return;
    }
    var h = held;
    held = null;
    clearTimeout(h.timer);
    if (h.long || h.key === 461) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (h.long) return;
    }
    replay = true;
    try {
      var event = new KeyboardEvent('keydown', {
        key: h.event.key,
        code: h.event.code,
        keyCode: h.key,
        which: h.key,
        bubbles: true,
        cancelable: true
      });
      var beforeBack = h.key === 461 && location.href;
      if (!h.target.dispatchEvent(event)) return;
      if (h.key === 13 && h.target.matches && h.target.matches('button,a,[role=button]')) h.target.click();
      // webOS delivers Return to this app, so give the platform its usual turn after Twitch.
      var system = w.PalmSystem || w.webOSSystem;
      if (h.key === 461 && location.href === beforeBack && system && typeof system.platformBack === 'function') {
        system.platformBack();
      }
    } finally {
      replay = false;
    }
  }
  function monitor(now) {
    var buffer = 0,
      end = 0,
      delay = null;
    if (video.buffered.length)
      buffer = Math.max(0, video.buffered.end(video.buffered.length - 1) - video.currentTime);
    if (video.seekable.length) {
      end = video.seekable.end(video.seekable.length - 1);
      delay = end - video.currentTime;
    }
    lastEdgeDelay = delay;
    var playing = !video.paused && !video.ended && !video.seeking && !!login;
    if (playing && !isVod() && video.readyState >= 2) wasLive = true;
    if (playing && lastTime === video.currentTime) {
      stall++;
      stable = 0;
    } else {
      stall = 0;
      stable = playing ? stable + 1 : 0;
    }
    lastTime = video.currentTime;
    if (wasLive && login && (sleepOnEnd || radioMode || prefs.offlineAction !== 'Stay') && !offlineAt) {
      if (video.ended) {
        triggerOfflineSwitch();
      } else if (stall === 14) {
        refreshLive(true).then(function () {
          if (liveCache[login] && !liveCache[login].live && wasLive) triggerOfflineSwitch();
        });
      }
    }
    var latency = gameValue('latency', prefs.latency);
    if (login && prefs.learning && !prefs.safeMode && session && latency === 'Normal' && session.reserve(login)) latency = 'Stable';
    if (playing && !replayActive && !isVod() && delay !== null && end > 6 && player.normalHeight > 0) {
      if (prefs.syncDelay !== 'Off') {
        var syncTarget = smart.computeSyncSeek(
          video.currentTime,
          video.seekable.start(video.seekable.length - 1),
          end,
          Number(prefs.syncDelay)
        );
        if (syncTarget !== null) video.currentTime = syncTarget;
      } else if (latency !== 'Normal' && delay < 60 && end > 12) {
        var target = latency === 'Low' ? 2 : 9;
        if (delay > target + 4 || (latency === 'Stable' && stable === 4 && delay < 5)) {
          var seek = end - target;
          if (seek >= video.seekable.start(video.seekable.length - 1)) video.currentTime = seek;
        }
      }
    }
    var lastRetry = read('retry', 0, true);
    if (!second && !page && black.style.display !== 'block' && now - lastRetry > 60000) {
      if (prefs.smart && stall >= 6 && video.videoHeight > 480) {
        write(
          'reduced',
          { login: login, quality: video.videoHeight > 720 ? '720p' : '480p', until: now + 180000 },
          true
        );
        write('retry', now, true);
        location.reload();
        return;
      }
      if (prefs.recovery && (stall >= 15 || video.error) && login && !video.ended) {
        write('retry', now, true);
        location.reload();
        return;
      }
      if (reduced.login === login && now >= reduced.until && stable >= 60) {
        write('reduced', {}, true);
        location.reload();
        return;
      }
    }
    var count = video.getVideoPlaybackQuality
      ? video.getVideoPlaybackQuality().totalVideoFrames
      : video.webkitDecodedFrameCount;
    var fps = frameTime && count >= frames ? Math.round(((count - frames) * 1000) / (now - frameTime)) : '—';
    frames = count;
    frameTime = now;
    return (
      video.videoWidth +
      '×' +
      video.videoHeight +
      '   ' +
      fps +
      ' fps   ' +
      (player.bandwidth ? (player.bandwidth / 1e6).toFixed(1) : '—') +
      ' Mbps   Buffer ' +
      buffer.toFixed(1) +
      's   Edge ' +
      (delay === null ? '—' : delay.toFixed(1) + 's')
    );
  }
  var initialVolume;
  function tick() {
    if (d.hidden) {
      stall = stable = 0;
      return;
    }
    var now = Date.now(),
      current = channel(),
      v = d.querySelector('video:not([data-purple-second])');
    if (current !== login || v !== video) {
      if (second) stopSecond();
      if (offlineTimer) {
        clearTimeout(offlineTimer);
        offlineTimer = null;
        offlineAt = 0;
      }
      if (video) {
        video.removeAttribute('data-purple-main');
        if (profile(login) && initialVolume !== undefined) video.volume = initialVolume;
      }
      video = v;
      login = current;
      stall = stable = frameTime = 0;
      lastTime = null;
      wasLive = false;
      adAutoMuted = false;
      replayActive = false;
      abLoop.reset();
      lastEdgeDelay = null;
      hypePeekUntil = 0;
      hypeSpikeUntil = 0;
      hypeRadar.reset();
      silenceSince = 0;
      silenceBoosting = false;
      ambientBlocked = false;
      flashBlocked = false;
      lastLum = null;
      ambientCss = '';
      sentimentText = '';
      if (video) {
        initialVolume = video.volume;
        video.setAttribute('data-purple-main', '');
        if (profile(login)) video.volume = profile(login).volume / 100;
        applyAudioFX(video);
        if (isVod()) video.playbackRate = prefs.vodSpeed;
        if (isClip()) video.loop = prefs.clipLoop;
      }
      paint();
      if (login && !isVod()) {
        refreshLive(false);
        showChannelBanner(false);
      }
      var pendingSwap = read('swapSecond', null, true);
      if (video && login && pendingSwap && valid(pendingSwap.channel) && pendingSwap.channel !== login) {
        write('swapSecond', null, true);
        if (pendingSwap.layout) layout = pendingSwap.layout === 'Split' ? 'Split 50/50' : pendingSwap.layout;
        startSecond(pendingSwap.channel);
      }
    }
    var gameKey = (login || '') + '/' + currentGame();
    if (session) session.bind(sessionState());
    if (lastGameKey !== gameKey) {
      lastGameKey = gameKey;
      syncGame();
      paint();
      if (video) applyAudioFX(video);
    }
    if (session && login && player.failedHandoff && player.failedHandoff(login) && !prefs.safeMode)
      session.interrupted(login, video, now);
    if (prefs.recovery && player.checkRecovery && !isVod() && !isClip()) {
      player.checkRecovery(login, function () {
        if (!prefs.recovery || d.hidden || channel() !== current || page || second ||
            black.style.display === 'block' || Date.now() - read('retry', 0, true) < 60000) return false;
        write('retry', Date.now(), true);
        location.reload();
        return true;
      }, !video || video.error || stall >= 10 || video.readyState < 2);
    }
    if (video && isVod() && !session.recoveringVod() && !silenceBoosting && video.playbackRate !== prefs.vodSpeed) {
      video.playbackRate = prefs.vodSpeed;
    } else if (video && !isVod() && !(session && session.catching()) && video.playbackRate !== 1) {
      video.playbackRate = 1;
    }
    if (video && isClip()) {
      video.loop = prefs.clipLoop;
      if (prefs.clipLoop && video.ended) {
        video.currentTime = 0;
        video.play().catch(function () {});
      }
    }
    var vid = vodId();
    if (video && vid && prefs.vodResume) {
      var positions = read('vodPos', {});
      if (resumedVod !== vid) {
        resumedVod = vid;
        var savedPos = Number(positions[vid]) || 0;
        if (savedPos > 15 && (!isFinite(video.duration) || savedPos < video.duration - 15)) {
          video.currentTime = savedPos;
          notice('Resumed at ' + formatTimecode(savedPos));
        }
      } else if (now - lastVodSave >= 10000 && !video.paused && isFinite(video.currentTime)) {
        lastVodSave = now;
        var posSec = Math.floor(video.currentTime);
        if (posSec > 15 && (!isFinite(video.duration) || posSec < video.duration - 15)) {
          positions[vid] = posSec;
          var keys = Object.keys(positions);
          while (keys.length > 30) {
            delete positions[keys.shift()];
          }
        } else {
          delete positions[vid];
        }
        write('vodPos', positions);
      }
    }
    if (video && login && !video.paused && historyList[0] !== login) {
      historyList = [login]
        .concat(
          historyList.filter(function (n) {
            return n !== login;
          })
        )
        .slice(0, 12);
      write('recent', historyList);
    }
    if (prefs.liveAlerts && pins.length && now >= nextLivePoll) {
      nextLivePoll = now + 180000;
      refreshLive(true, Object.keys(knownLive).length > 0);
    }
    if (prefs.uptime && login && !isVod() && (!liveCache[login] || now - liveAt > 120000)) {
      refreshLive(false);
    }
    if (sleep) {
      var remaining = sleep - now;
      if (remaining <= 0) {
        triggerSleepNow();
      } else if (prefs.sleepFade && remaining <= 30000 && video) {
        if (sleepFadeOrigin === null) sleepFadeOrigin = video.volume;
        var ratio = Math.max(0, remaining / 30000);
        video.volume = sleepFadeOrigin * ratio;
        if (second) second.volume = (prefs.secondVolume / 100) * ratio;
      }
    }
    if (video && login && !video.paused && !video.ended) {
      watchStats.totalSeconds = (watchStats.totalSeconds || 0) + 1;
      watchStats.channels[login] = (watchStats.channels[login] || 0) + 1;
      if (now - lastStatsSave >= 30000) {
        lastStatsSave = now;
        write('watchStats', watchStats);
      }
    }
    if (player.adBreaks > lastAdBreakCount) {
      watchStats.adBreaksTotal = (watchStats.adBreaksTotal || 0) + (player.adBreaks - lastAdBreakCount);
      lastAdBreakCount = player.adBreaks;
      write('watchStats', watchStats);
      pushEnergyPoint(hypeRatio || 1, { ad: true });
    }
    if (player.adMuted && video && !adAutoMuted) {
      preAdMute = video.muted;
      video.muted = true;
      adAutoMuted = true;
      if (adVeil && prefs.adDimVeil && !prefs.safeMode) adVeil.style.display = 'flex';
      if (prefs.adNotice) notice('Backup unavailable · muted during ad break');
    } else if (!player.adMuted && adAutoMuted) {
      if (video) video.muted = preAdMute;
      adAutoMuted = false;
      if (adVeil) adVeil.style.display = 'none';
      if (prefs.adNotice) notice('Ad break ended · audio restored');
    }
    if (player.mode !== lastMode) {
      if (prefs.adNotice) {
        if (player.mode === 'alternate') notice('Ad break · switching to alternate stream');
        else if (lastMode === 'alternate') notice('Ad break ended · restored quality');
      }
      if (
        prefs.adCatchUp &&
        player.mode === 'normal' &&
        (lastMode === 'alternate' || lastMode === 'ad-muted') &&
        video &&
        login &&
        !isVod()
      ) {
        clearTimeout(catchUpTimer);
        catchUpTimer = setTimeout(function () {
          if (replayActive || !video || !video.seekable || !video.seekable.length || video.paused) return;
          var edge = video.seekable.end(video.seekable.length - 1);
          var start = video.seekable.start(video.seekable.length - 1);
          if (edge - video.currentTime > 4 && edge - 2.5 >= start) {
            video.currentTime = edge - 2.5;
          }
        }, 3000);
      }
      lastMode = player.mode;
    }
    var hidePtr = !prefs.safeMode && prefs.hideCursor && !page && !!video && now - lastPointerMove > 3000;
    d.documentElement.classList.toggle('purple-hide-cursor', hidePtr);
    var chromeIdle = !prefs.safeMode && prefs.hideChrome && !page && !!video && now - idle > 3000;
    d.documentElement.classList.toggle('purple-chrome-idle', chromeIdle);
    var chatLines = d.querySelectorAll('main > aside .r-1xq2hnv,main > aside [data-a-target="chat-line-message"]');
    if (chatLines.length !== lastChatCount) {
      lastChatCount = chatLines.length;
      lastChatActivity = now;
    }
    if (hypePeekUntil && now >= hypePeekUntil) {
      hypePeekUntil = 0;
      paint();
    }
    if (
      !prefs.safeMode &&
      (prefs.words ||
        prefs.blockedUsers ||
        prefs.highlights ||
        prefs.bots ||
        prefs.spam ||
        prefs.repeat ||
        prefs.modsOnly ||
        prefs.hideNotices ||
        prefs.hideCommands ||
        prefs.hideBadges ||
        prefs.hideCaps ||
        prefs.spoilerShield ||
        prefs.spotlightUsers ||
        prefs.spotlightBroadcaster ||
        prefs.contrastNames ||
        prefs.chatTimestamps ||
        prefs.chatRate !== 'Off' ||
        d.querySelector(
          '[data-purple-hidden],[data-purple-throttled],[data-purple-highlight],[data-purple-ts],[data-purple-contrast],[data-purple-badge-hidden]'
        ))
    )
      filterChat();
    var activity = session.chat(sessionState(), chatLines, now);
    if (activity.count) lastChatActivity = now;
    if ((prefs.hypeRadar || prefs.replayDirector !== 'Off' || prefs.reelEnabled || prefs.chatHistory) && !prefs.safeMode && login && !isVod()) {
      var deltaLines = activity.count;
      var hypeHits = activity.hits;
      var hypeRes = hypeRadar.record(deltaLines, hypeHits, now);
      if (now - lastEnergyAt >= 60000 || hypeRes.triggered) {
        lastEnergyAt = now;
        pushEnergyPoint(hypeRes.rate, {});
      }
      if (hypeRes.spiking && prefs.hypeRadar) {
        hypeRatio = hypeRes.ratio;
        hypeSpikeUntil = now + 8000;
      }
      if (hypeRes.triggered && prefs.hypeRadar && !replayActive) {
        if (prefs.hypePeek && !selected(login).chat) {
          hypePeekUntil = now + 12000;
          paint();
          notice('🔥 Hype spike (×' + hypeRes.ratio + ') · peeking chat');
        } else {
          notice('🔥 Hype spike (×' + hypeRes.ratio + ')');
        }
        if (prefs.hypeAutoBookmark) {
          addBookmark();
        }
        if (prefs.emoteRain) {
          triggerEmoteRain();
        }
      }
      if (hypeRes.triggered && session && !replayActive) session.hype();
    }
    if (session) session.tick(sessionState(), now);
    if (prefs.ambientGlow && !prefs.safeMode && video && !video.paused && !ambientBlocked && now - lastGlowAt >= 500) {
      lastGlowAt = now;
      if (!glowCanvas) {
        glowCanvas = d.createElement('canvas');
        glowCanvas.width = 16;
        glowCanvas.height = 9;
      }
      var sampled = smart.sampleAmbientColor(video, glowCanvas);
      if (sampled && sampled.blocked) {
        ambientBlocked = true;
      } else if (sampled && sampled.css && sampled.css !== ambientCss) {
        ambientCss = sampled.css;
        paint();
      }
    }
    if (prefs.sentimentBar && !replayActive && !prefs.safeMode && login && chatLines.length) {
      var recentMsgs = [];
      for (var si = Math.max(0, chatLines.length - 60); si < chatLines.length; si++) {
        recentMsgs.push(chatLines[si].textContent || '');
      }
      var sRes = smart.analyzeSentiment(recentMsgs);
      sentimentText = sRes ? sRes.bar : '';
    } else {
      sentimentText = '';
    }
    if (
      prefs.patrolMinutes !== 'Off' &&
      prefs.tournament === 'Off' && !replayActive &&
      !page &&
      !zapperOpen &&
      !qrOpen &&
      !second &&
      black.style.display !== 'block'
    ) {
      if (!patrolNextAt) {
        patrolNextAt = now + Number(prefs.patrolMinutes) * 60000;
        write('patrolNext', patrolNextAt, true);
      } else if (now >= patrolNextAt) {
        if (prefs.patrolHoldHype && hypeSpikeUntil > now) {
          patrolNextAt = now + 20000;
          write('patrolNext', patrolNextAt, true);
          notice('📺 Patrol paused · Hype spike active');
        } else {
          patrolNextAt = now + Number(prefs.patrolMinutes) * 60000;
          write('patrolNext', patrolNextAt, true);
          surfChannel(1);
        }
      }
    }
    updateTicker();
    var chatQuiet =
      !prefs.safeMode &&
      prefs.chatOverlay &&
      prefs.quietChatHide &&
      selected(login).chat &&
      !page &&
      now - lastChatActivity > 20000;
    d.documentElement.classList.toggle('purple-chat-quiet', chatQuiet);
    var nightNow = isNightActive(now);
    if (nightNow !== lastNightActive) {
      lastNightActive = nightNow;
      paint();
      if (video) applyAudioFX(video);
    }
    if (prefs.pixelShift && now - lastShiftAt >= 120000) {
      lastShiftAt = now;
      shiftStep = (shiftStep + 1) % SHIFT_OFFSETS.length;
      paint();
    }
    updateBlackClock(now, false);
    var dim = prefs.oled && now - idle > 60000;
    d.documentElement.classList.toggle('purple-idle', dim);
    hud.style.opacity = dim ? '.2' : '1';
    panel.style.opacity = dim ? '.25' : '1';
    var info = video ? monitor(now) : '';
    var upStr =
      prefs.uptime && login && liveCache[login] && liveCache[login].live && liveCache[login].startedAt
        ? 'Up ' + formatDuration(now - liveCache[login].startedAt)
        : '';
    var abState = abLoop.get();
    var abBadge =
      abState.a !== null && abState.b !== null
        ? '🔁 A-B ' + formatTimecode(abState.a) + '–' + formatTimecode(abState.b)
        : abState.a !== null
          ? '🔁 Point A ' + formatTimecode(abState.a)
          : '';
    var syncBadge =
      prefs.syncDelay !== 'Off' && !isVod()
        ? '⏱️ Sync ' +
          prefs.syncDelay +
          's' +
          (lastEdgeDelay !== null ? ' (Edge ' + lastEdgeDelay.toFixed(1) + 's)' : '')
        : '';
    hud.textContent = [
      prefs.adNotice && player.mode === 'alternate' ? 'Ad break · alternate stream' : '',
      prefs.adNotice && player.adMuted ? 'Ad break · muted' : '',
      replayActive ? '⏪ REPLAY' : '',
      abBadge,
      syncBadge,
      prefs.utcClock ? smart.formatUtcClock(now) : '',
      silenceBoosting ? '⏩ Silence 2×' : '',
      prefs.magnifier !== 'Off' ? '🔎 Zoom · ' + prefs.magnifier + ' (2×)' : '',
      prefs.patrolMinutes !== 'Off' && patrolNextAt > now
        ? '📺 Patrol ' + Math.max(1, Math.ceil((patrolNextAt - now) / 60000)) + 'm'
        : '',
      prefs.hypeRadar && hypeSpikeUntil > now ? '🔥 HYPE ×' + hypeRatio : '',
      prefs.sentimentBar && sentimentText ? sentimentText : '',
      prefs.spoilerShield ? '🛡️ Spoiler Shield' : '',
      prefs.clock !== 'Off' ? formatClock(now, prefs.clock) : '',
      prefs.watchTimer ? 'Watch ' + formatDuration(now - sessionStart) : '',
      !prefs.spoilerShield ? upStr : '',
      prefs.stats ? info : '',
      prefs.progress && addon.progress ? 'Drops · ' + addon.progress : ''
    ]
      .filter(Boolean)
      .join('     ');
    hud.style.display = hud.textContent ? 'block' : 'none';
    if (prefs.alerts && (addon.pointBonusesClaimed > points || addon.dropsClaimed > drops))
      notice(addon.dropsClaimed > drops ? 'Earned Drop claimed' : 'Bonus points claimed');
    points = addon.pointBonusesClaimed;
    drops = addon.dropsClaimed;
    if (
      !prefs.safeMode &&
      (prefs.blockedChannels || prefs.blockedCategories || d.querySelector('[data-purple-browse-hidden]'))
    )
      filterBrowse();
  }
  function mount() {
    style = element('style', d.head);
    style.id = 'purple-controls-style';
    var base =
      'position:fixed;z-index:2147483645;background:rgba(19,14,30,.97);color:#fff;font:25px/1.3 sans-serif;display:none;border-radius:20px;padding:18px 26px;box-shadow:0 12px 50px #0008;';
    dimLayer = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483644;background:#000;pointer-events:none'
    );
    dimLayer.id = 'purple-dim';
    tintLayer = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483644;background:#ff9a3c;pointer-events:none'
    );
    tintLayer.id = 'purple-tint';
    glowLayer = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:0;opacity:.32;pointer-events:none;transition:background .8s ease'
    );
    glowLayer.id = 'purple-glow';
    panel = element(
      'section',
      d.body,
      base + 'right:3vw;top:5vh;width:580px;padding:32px;border:1px solid #594479'
    );
    panel.id = 'purple-panel';
    toast = element('div', d.body, base + 'bottom:6vh;left:5vw;z-index:2147483647');
    banner = element(
      'div',
      d.body,
      base + 'bottom:5vh;left:5vw;right:5vw;max-width:1100px;z-index:2147483646;pointer-events:none'
    );
    banner.id = 'purple-banner';
    zapper = element(
      'section',
      d.body,
      base + 'left:2vw;right:2vw;bottom:3vh;z-index:2147483646;padding:20px 24px'
    );
    zapper.id = 'purple-zapper';
    qrModal = element(
      'section',
      d.body,
      base + 'left:50%;top:50%;transform:translate(-50%,-50%);width:480px;text-align:center;padding:28px;z-index:2147483647'
    );
    qrModal.id = 'purple-qr';
    tickerBar = element(
      'div',
      d.body,
      'display:none;position:fixed;left:0;right:0;bottom:0;z-index:2147483640;padding:10px 28px;color:#fff;font:23px/1.3 sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none'
    );
    tickerBar.id = 'purple-ticker';
    flashVeil = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483644;background:rgba(0,0,0,.72);pointer-events:none'
    );
    flashVeil.id = 'purple-flash-veil';
    spotlightCard = element(
      'div',
      d.body,
      base + 'bottom:9vh;left:3vw;max-width:560px;z-index:2147483645;pointer-events:none;padding:14px 20px'
    );
    spotlightCard.id = 'purple-spotlight';
    oledMasks = element('div', d.body, 'position:fixed;inset:0;z-index:2147483643;pointer-events:none');
    oledMasks.id = 'purple-oled-masks';
    rainLayer = element('div', d.body, 'position:fixed;inset:0;z-index:2147483643;pointer-events:none;overflow:hidden');
    rainLayer.id = 'purple-rain';
    adVeil = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483644;background:rgba(0,0,0,.78);align-items:center;justify-content:center;color:rgba(255,255,255,.55);font:32px/1.2 sans-serif;pointer-events:none',
      'Ad break · muted'
    );
    adVeil.id = 'purple-ad-veil';
    hud = element('div', d.body, base + 'top:4vh;left:3vw;font-size:21px;pointer-events:none');
    hud.id = 'purple-hud';
    black = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:black'
    );
    black.id = 'purple-black';
    blackClock = element(
      'div',
      black,
      'display:none;position:fixed;left:20vw;top:40vh;color:rgba(255,255,255,.28);font:44px/1.2 sans-serif;letter-spacing:2px;pointer-events:none;transition:left 2s ease,top 2s ease'
    );
    blackClock.id = 'purple-black-clock';
    black.onclick = exitAudioOnly;
    if (audioMode || radioMode) {
      black.style.display = 'block';
      updateBlackClock(Date.now(), true);
    }
    session = w.__purpleSession({
      document: d, element: element, notice: notice, read: read, write: write,
      viewer: function(){return viewerState.active;}, prefs: function(){return prefs;},
      option: option, row: row, t: t, open: open, close: close, render: render, save: save, edit: edit,
      clock: formatClock, addon: addon, player: player, smart: smart, go: go, valid: valid,
      refresh: function(){refreshLive(true);}, stopSecond: stopSecond,
      pip: function(name){layout = 'Picture in picture'; startSecond(name); return second;},
      hypeWord: function(text){return hypeRadar.isHypeWord(text);},
      resumed: function(id){resumedVod=id;},
      replay: function(active){replayActive=active;}
    });
    setInterval(function(){session.frame(sessionState());},250);
    paint();
    tick();
    setInterval(tick, 1000);
    setInterval(audioMeterTick, 250);
    if (prefs.updates) checkUpdate(false);
  }
  w.addEventListener('keydown', input, true);
  w.addEventListener('keyup', release, true);
  w.addEventListener('blur', function () {
    returnInOverlay = false;
    if (held) {
      clearTimeout(held.timer);
      held = null;
    }
  });
  w.addEventListener('mousemove', function () {
    idle = Date.now();
    lastPointerMove = idle;
    d.documentElement.classList.remove('purple-hide-cursor');
  });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mount);
  else mount();
})(window, document);
