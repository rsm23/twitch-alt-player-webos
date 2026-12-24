(function (w, d) {
  'use strict';
  if (location.hostname !== 'lg.tv.twitch.tv' || w.top !== w || !w.__twitchTVAddons || !w.__twitchAltPlayer)
    return;
  var VERSION = '0.5.0',
    addon = w.__twitchTVAddons,
    player = w.__twitchAltPlayer;
  function read(key, fallback, temporary) {
    try {
      var raw = (temporary ? sessionStorage : localStorage).getItem('purple.' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value, temporary) {
    try {
      (temporary ? sessionStorage : localStorage).setItem('purple.' + key, JSON.stringify(value));
    } catch (e) {
      if (panel) notice('Storage unavailable · changes are temporary');
    }
  }
  function defaultPrefs() {
    return {
      quality: 'Auto',
      startup: 'Home',
      latency: 'Normal',
      adBlock: true,
      adNotice: true,
      trueAudioOnly: true,
      nightAudio: 'Off',
      audioBoost: 100,
      dim: 100,
      videoFit: 'Fit',
      vodSpeed: 1,
      vodSkip: 30,
      offlineAction: 'Stay',
      chat: true,
      chatOverlay: false,
      size: 'Native',
      opacity: 100,
      width: 'Native',
      side: 'Native',
      bttv: true,
      seven: false,
      ffz: false,
      animatedEmotes: true,
      autoPoints: true,
      autoDrops: true,
      alerts: true,
      progress: false,
      recovery: true,
      smart: false,
      oled: false,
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
    profiles = read('profiles', {});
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
    return p;
  }
  function selected(login) {
    return profile(login) || prefs;
  }
  var reduced = read('reduced', {}, true);
  var audioMode = read('audioMode', false, true);
  player.quality = function (login) {
    if (audioMode) return 'Audio only';
    return prefs.smart && reduced.login === login && reduced.until > Date.now()
      ? reduced.quality
      : selected(login).quality;
  };
  player.shouldHandle = function (login) {
    return selected(login).adBlock !== false;
  };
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
    style,
    black,
    dimLayer,
    timeout,
    rows = [],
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
    sleep = read('sleep', 0, true),
    confirmReset = false;
  var lastTime,
    stall = 0,
    stable = 0,
    frames = 0,
    frameTime = 0,
    points = 0,
    drops = 0,
    lastMode = 'normal',
    wasLive = false,
    offlineAt = 0,
    offlineTimer = null;
  var liveCache = {},
    liveAt = 0,
    livePending = null,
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
    }, 4200);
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
  function isVod() {
    if (!video) return false;
    if (/^\/(?:videos|clips?)\//i.test(location.pathname) || /\/(?:videos|clip)\//i.test(location.pathname))
      return true;
    return isFinite(video.duration) && video.duration > 0 && player.normalHeight === 0;
  }
  function formatViewers(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    return n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n);
  }
  function applyAudioFX(v) {
    if (!v || !audioNodes) return;
    var active = prefs.nightAudio !== 'Off' || prefs.audioBoost !== 100;
    var chain = audioNodes.get(v);
    if (!chain && !active) return;
    try {
      if (!chain) {
        var Ctx = w.AudioContext || w.webkitAudioContext;
        if (!Ctx) return;
        var ctx = new Ctx();
        var source = ctx.createMediaElementSource(v);
        var comp = ctx.createDynamicsCompressor();
        var gain = ctx.createGain();
        source.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        chain = { ctx: ctx, comp: comp, gain: gain };
        audioNodes.set(v, chain);
      }
      if (chain.ctx.state === 'suspended' && active) chain.ctx.resume().catch(function () {});
      var t = chain.ctx.currentTime;
      if (prefs.nightAudio === 'Strong') {
        chain.comp.threshold.setValueAtTime(-36, t);
        chain.comp.knee.setValueAtTime(12, t);
        chain.comp.ratio.setValueAtTime(12, t);
        chain.comp.attack.setValueAtTime(0.003, t);
        chain.comp.release.setValueAtTime(0.2, t);
      } else if (prefs.nightAudio === 'Normal') {
        chain.comp.threshold.setValueAtTime(-24, t);
        chain.comp.knee.setValueAtTime(18, t);
        chain.comp.ratio.setValueAtTime(6, t);
        chain.comp.attack.setValueAtTime(0.005, t);
        chain.comp.release.setValueAtTime(0.25, t);
      } else {
        chain.comp.threshold.setValueAtTime(0, t);
        chain.comp.knee.setValueAtTime(0, t);
        chain.comp.ratio.setValueAtTime(1, t);
      }
      chain.gain.gain.setValueAtTime(prefs.audioBoost / 100, t);
    } catch (e) {
      if (active) notice('Audio boost unavailable on this stream');
    }
  }
  function refreshLive(force) {
    if (typeof addon.liveStatus !== 'function') return Promise.resolve(liveCache);
    var pool = [];
    pins.concat(historyList).concat(login ? [login] : []).forEach(function (n) {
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
            liveCache[k] = map[k];
          });
          liveAt = Date.now();
          if (page === 'Channels' || page === 'Multiview') render();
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
    if (!info.live) return fallback === '★' ? '★ Offline' : 'Offline';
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
  function triggerOfflineSwitch() {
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
  function enterAudioOnly() {
    close();
    black.style.display = 'block';
    if (prefs.trueAudioOnly && login && !audioMode) {
      audioMode = true;
      write('audioMode', true, true);
      location.reload();
    }
  }
  function exitAudioOnly() {
    black.style.display = 'none';
    if (audioMode) {
      audioMode = false;
      write('audioMode', false, true);
      location.reload();
    }
  }
  function seekVod(delta) {
    if (!video || !isVod()) return notice('VOD skip works on recorded videos and clips');
    var max = isFinite(video.duration) ? video.duration : Infinity;
    video.currentTime = Math.max(0, Math.min(max, video.currentTime + delta));
    notice((delta > 0 ? '+' : '') + delta + 's');
  }
  function resetAll() {
    ['options', 'recent', 'pins', 'profiles', 'checked'].forEach(function (k) {
      try {
        localStorage.removeItem('purple.' + k);
      } catch (e) {}
    });
    ['reduced', 'started', 'sleep', 'retry', 'audioMode', 'swapSecond', 'mvLayout'].forEach(function (k) {
      try {
        sessionStorage.removeItem('purple.' + k);
      } catch (e) {}
    });
    prefs = defaultPrefs();
    historyList = [];
    pins = [];
    profiles = {};
    reduced = {};
    audioMode = false;
    sleep = 0;
    confirmReset = false;
    if (black) black.style.display = 'none';
    stopSecond();
    if (video) {
      if (initialVolume !== undefined) video.volume = initialVolume;
      if (isVod()) video.playbackRate = 1;
      applyAudioFX(video);
    }
    addon.configure(prefs);
    paint();
    notice('Settings reset to defaults');
    render();
  }
  function save() {
    write('options', prefs);
    write('profiles', profiles);
    addon.configure(prefs);
    if (video) {
      applyAudioFX(video);
      if (isVod()) video.playbackRate = prefs.vodSpeed;
    }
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
    row(label, typeof obj[key] === 'boolean' ? (obj[key] ? 'On' : 'Off') : String(obj[key]), function (dir) {
      var cur = choices.indexOf(obj[key]);
      if (cur < 0) cur = 0;
      obj[key] = choices[(cur + dir + choices.length) % choices.length];
      save();
      if (key === 'smart' && !prefs.smart) {
        reduced = {};
        write('reduced', {}, true);
      }
      if (key === 'updates' && prefs.updates) checkUpdate(true);
      if (key === 'volume' && video) video.volume = obj.volume / 100;
      render();
    });
  }
  function edit(title, value, done) {
    var box = element(
      'input',
      panel,
      'width:100%;font:inherit;background:white;color:#181322;padding:12px;box-sizing:border-box'
    );
    box.placeholder = title;
    box.value = value;
    box.maxLength = 180;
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
    row('Apply & reopen stream', '↻', function () {
      write('reduced', {}, true);
      location.reload();
    });
  }
  function render() {
    panel.textContent = '';
    rows = [];
    element(
      'div',
      panel,
      'font-size:19px;letter-spacing:4px;color:#c5a5ff;font-weight:700',
      'NO ADS PURPLE    /    ' + VERSION
    );
    element('div', panel, 'font-size:38px;font-weight:bold;margin:10px 0 20px', page);
    if (page === 'Settings') {
      [
        'Playback',
        'Video & Audio',
        'Channels',
        'Chat',
        'Rewards',
        'Multiview',
        'Remote',
        'Preferences',
        'Diagnostics'
      ].forEach(function (n) {
        row(n, '›', function () {
          open(n);
        });
      });
      row('Audio only', prefs.trueAudioOnly ? 'Low bandwidth' : 'Black screen', enterAudioOnly);
      row('Close', 'Back', close);
    } else if (page === 'Quality') quality();
    else if (page === 'Playback') {
      quality();
      option('Ad handling', 'adBlock', null, selected(login));
      option('Ad-break indicator', 'adNotice');
      option('Smart quality', 'smart');
      option('Auto recovery', 'recovery');
      option('Live delay', 'latency', ['Normal', 'Low', 'Stable']);
      option('Low-bandwidth audio', 'trueAudioOnly');
      option('VOD speed', 'vodSpeed', [0.75, 1, 1.25, 1.5, 2]);
      option('VOD skip (sec)', 'vodSkip', [10, 30, 60]);
      if (isVod()) {
        row('Skip back', '-' + prefs.vodSkip + 's', function () {
          seekVod(-prefs.vodSkip);
        });
        row('Skip forward', '+' + prefs.vodSkip + 's', function () {
          seekVod(prefs.vodSkip);
        });
      }
      option('When stream ends', 'offlineAction', ['Stay', 'Next live favorite', 'Following']);
      option('Statistics', 'stats');
      row('Sleep timer', sleep ? Math.ceil((sleep - Date.now()) / 60000) + ' min' : 'Off', function () {
        open('Sleep timer');
      });
    } else if (page === 'Video & Audio') {
      option('Night audio', 'nightAudio', ['Off', 'Normal', 'Strong']);
      option('Volume boost %', 'audioBoost', [100, 125, 150, 175, 200]);
      option('Screen dim %', 'dim', [100, 85, 70, 55, 40, 25]);
      option('Video fit', 'videoFit', ['Fit', 'Fill', 'Zoom 110%', 'Zoom 125%']);
    } else if (page === 'Sleep timer') {
      function timer(m) {
        if (!Number.isInteger(m) || m < 0 || m > 1440) return notice('Enter 0–1440 minutes');
        sleep = m ? Date.now() + m * 60000 : 0;
        write('sleep', sleep, true);
        open('Playback');
      }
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
        row('Remember for ' + login, profile(login) ? 'On' : 'Off', function () {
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
        }
      }
      row('Previous channel', '↩', previous);
      row('Refresh live status', '↻', function () {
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
      row('Clear recent channels', '', function () {
        historyList = [];
        write('recent', []);
        render();
      });
    } else if (page === 'Chat') {
      option('Show chat', 'chat', null, selected(login));
      option('Floating overlay', 'chatOverlay');
      option('Text size', 'size', ['Native', 22, 28, 34, 40]);
      option('Opacity %', 'opacity', [100, 85, 70, 50, 30]);
      option('Width', 'width', ['Native', 20, 25, 30, 35, 40]);
      option('Position', 'side', ['Native', 'Left', 'Right']);
      option('BetterTTV', 'bttv');
      option('7TV', 'seven');
      option('FrankerFaceZ', 'ffz');
      option('Animated emotes', 'animatedEmotes');
      option('Mods & VIPs only', 'modsOnly');
      option('Hide sub & gift notices', 'hideNotices');
      option('Hide common bots', 'bots');
      option('Hide repeats', 'repeat');
      option('Hide emote spam', 'spam');
      row('Blocked words', prefs.words || 'Edit', function () {
        edit('Comma-separated words', prefs.words, function (v) {
          prefs.words = v;
          save();
        });
      });
      row('Blocked users', prefs.blockedUsers || 'Edit', function () {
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
    } else if (page === 'Preferences') {
      option('Start on', 'startup', ['Home', 'Following', 'Last channel']);
      option('Dim idle overlays', 'oled');
      option('Update alerts', 'updates');
      row('Check for updates', '↻', function () {
        checkUpdate(true);
      });
      row(
        confirmReset ? 'Confirm reset all settings' : 'Reset all settings',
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
      var activeAd = player.enabled && player.shouldHandle(login);
      row('Version', VERSION);
      row('Ad handling', activeAd ? 'Active (' + player.mode + ')' : 'Bypassed / Off');
      row('Ad breaks handled', player.adBreaks + ' · Restored ' + player.returnsToNormal);
      row(
        'Resolutions',
        (player.normalHeight || 0) + 'p normal · ' + (player.alternateHeight || 0) + 'p alt'
      );
      row('Emotes loaded', String(addon.emotesLoaded || 0) + ' · Decorated ' + (addon.messagesDecorated || 0));
      row('Rewards claimed', 'Points ' + addon.pointBonusesClaimed + ' · Drops ' + addon.dropsClaimed);
      row('Last error', player.lastError || addon.lastError || 'None');
      row('Refresh diagnostics', '↻', render);
    } else if (page === 'Multiview') {
      row('Second channel', second ? second.title : 'Enter login', function () {
        edit('Twitch login', '', startSecond);
      });
      row('Layout', layout, function () {
        layout = layout === 'Split' ? 'Picture in picture' : 'Split';
        write('mvLayout', layout, true);
        paint();
        render();
      });
      option('PiP corner', 'pipCorner', ['Bottom right', 'Top right', 'Bottom left', 'Top left']);
      option('PiP size', 'pipSize', ['Small', 'Medium', 'Large']);
      row('Listen to', audioTarget, function () {
        switchAudio();
        render();
      });
      row('Swap Main ↔ Second', '⇄', swapStreams);
      row('Stop second stream', '×', function () {
        stopSecond();
        render();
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
      var button = element(
        'button',
        list,
        'display:flex;width:100%;justify-content:space-between;align-items:center;font:inherit;text-align:left;border:0;border-radius:12px;margin-bottom:5px;padding:14px 16px;color:white;background:' +
          (i === index ? '#733adb' : '#241d33')
      );
      element('span', button, '', r.name);
      element(
        'span',
        button,
        'max-width:52%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#e3d5ff',
        r.value
      );
      button.onclick = function () {
        index = i;
        r.run(1);
      };
      if (i === index) {
        button.focus();
        list.scrollTop = Math.max(0, button.offsetTop - list.offsetTop - list.clientHeight / 2);
      }
    });
    element(
      'div',
      panel,
      'font-size:20px;margin-top:18px;color:#c8bfd7',
      '↑ ↓  Browse     ‹ ›  Change     OK  Select     Back  Return'
    );
  }
  function paint() {
    var chat = 'main > aside',
      rules = [];
    if (!selected(login).chat) rules.push(chat + '{display:none!important}');
    if (prefs.size !== 'Native')
      rules.push(
        chat +
          ' span:not([data-bttv-text-host]){font-size:' +
          prefs.size +
          'px!important;line-height:1.3!important}'
      );
    if (prefs.chatOverlay && selected(login).chat) {
      var ow = prefs.width === 'Native' ? 28 : prefs.width;
      var pos = prefs.side === 'Left' ? 'left:2vw!important;right:auto!important;' : 'right:2vw!important;left:auto!important;';
      rules.push(
        chat +
          '{position:fixed!important;top:3vh!important;bottom:3vh!important;' +
          pos +
          'width:' +
          ow +
          'vw!important;max-width:' +
          ow +
          'vw!important;z-index:2147483640!important;background:rgba(12,10,18,.58)!important;border-radius:16px!important;padding:12px!important;box-sizing:border-box!important;text-shadow:0 1px 4px #000!important}'
      );
      if (!second || layout !== 'Split') {
        rules.push('video[data-purple-main]{width:100vw!important;max-width:100vw!important}');
      }
    } else {
      if (prefs.width !== 'Native')
        rules.push(chat + '{width:' + prefs.width + 'vw!important;flex-basis:' + prefs.width + 'vw!important}');
      if (prefs.side !== 'Native')
        rules.push(chat + '{order:' + (prefs.side === 'Left' ? -10 : 10) + '!important}');
    }
    rules.push(
      chat + '{opacity:' + prefs.opacity / 100 + '!important} [data-purple-hidden]{display:none!important}'
    );
    rules.push('html.purple-idle main > aside{opacity:.18!important}');
    if (dimLayer) {
      var dimOpacity = Math.max(0, Math.min(0.85, (100 - prefs.dim) / 100));
      dimLayer.style.display = dimOpacity > 0 ? 'block' : 'none';
      dimLayer.style.opacity = String(dimOpacity);
    }
    if (!second || layout !== 'Split') {
      if (prefs.videoFit === 'Fill') rules.push('video[data-purple-main]{object-fit:cover!important}');
      else if (prefs.videoFit === 'Zoom 110%')
        rules.push('video[data-purple-main]{transform:scale(1.1)!important}');
      else if (prefs.videoFit === 'Zoom 125%')
        rules.push('video[data-purple-main]{transform:scale(1.25)!important}');
    }
    if (second) {
      var split = layout === 'Split';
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
      second.style.cssText =
        'position:fixed;z-index:2147483642;object-fit:contain;background:black;box-sizing:border-box;' +
        secondBorder +
        (split
          ? 'right:0;top:0;width:50vw;height:100vh;'
          : (corners[prefs.pipCorner] || corners['Bottom right']) + (sizes[prefs.pipSize] || sizes.Medium));
      if (split) {
        var mainBorder = mainActive ? 'outline:4px solid #a970ff!important;outline-offset:-4px!important;' : '';
        rules.push(
          'video[data-purple-main]{position:fixed!important;inset:0 auto auto 0!important;left:0!important;top:0!important;width:50vw!important;height:100vh!important;object-fit:contain!important;background:black;z-index:2147483641!important;' +
            mainBorder +
            '}'
        );
      }
    }
    style.textContent = rules.join('\n');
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
        .filter(Boolean);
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
      var text = '',
        images = line.querySelectorAll('img').length;
      var walker = d.createTreeWalker(line, 4);
      while (walker.nextNode()) {
        var parent = walker.currentNode.parentElement;
        if (!parent.closest('[data-twitch-addon]') && (!user || !user.contains(parent)))
          text += walker.currentNode.data;
      }
      text = text.trim().toLowerCase();
      var isPrivileged =
        (login && name === login) ||
        !!line.querySelector(
          'img[alt*="Moderator" i],img[alt*="Broadcaster" i],img[alt*="VIP" i],img[alt*="Staff" i],[data-badge="moderator"],[data-badge="broadcaster"],[data-badge="vip"]'
        );
      var hide =
        (prefs.bots && /^(nightbot|streamelements|streamlabs|moobot|fossabot|wizebot)$/.test(name)) ||
        (blockedUsers.length && name && blockedUsers.indexOf(name) >= 0) ||
        (prefs.modsOnly && !isPrivileged) ||
        (prefs.hideNotices && !name && /\b(subscribed|gifted|cheered|raiding|hype train)\b/i.test(text)) ||
        (prefs.spam && images >= 6) ||
        (prefs.repeat && text && seen[text]) ||
        words.some(function (word) {
          return text.indexOf(word) >= 0;
        });
      seen[text] = true;
      if (hide && !line.hasAttribute('data-purple-hidden')) line.setAttribute('data-purple-hidden', '');
      if (!hide && line.hasAttribute('data-purple-hidden')) line.removeAttribute('data-purple-hidden');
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
    if (audioTarget === 'Main') {
      video.muted = oldMute;
      second.muted = true;
    } else if (audioTarget === 'Second') {
      video.muted = true;
      second.muted = false;
    } else {
      video.muted = oldMute;
      second.muted = false;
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
      .secondary(name)
      .then(function (url) {
        if (second !== v) return;
        v.src = url;
        return v.play();
      })
      .catch(fail);
  }
  function checkUpdate(manual) {
    if (!manual && Date.now() - read('checked', 0) < 86400000) return;
    write('checked', Date.now());
    w.fetch('https://api.github.com/repos/rsm23/violet-no-ads-webos/releases/latest', { credentials: 'omit' })
      .then(function (r) {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(function (data) {
        var parts = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(data.tag_name);
        if (!parts) throw Error();
        if (+parts[1] > 0 || +parts[2] > 5 || (+parts[2] === 5 && +parts[3] > 0))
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
    else if (name === 'Statistics') {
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
    replay = false;
  function input(e) {
    if (replay || !panel) return;
    idle = Date.now();
    if (offlineAt) cancelOfflineSwitch();
    var key = e.keyCode,
      back = key === 461 || key === 27 || key === 10009;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
    function eat() {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (black.style.display === 'block') {
      eat();
      exitAudioOnly();
      return;
    }
    if (page) {
      eat();
      if (held && held.long) return;
      if (back) {
        if (page === 'Settings') close();
        else open('Settings');
      } else if (key === 38 || key === 40) {
        index = (index + (key === 40 ? 1 : -1) + rows.length) % rows.length;
        render();
      } else if (key === 13 || key === 37 || key === 39) rows[index].run(key === 37 ? -1 : 1);
      return;
    }
    if (prefs.channelKeys && (key === 427 || key === 428 || key === 33 || key === 34)) {
      eat();
      if (!e.repeat) surfChannel(key === 427 || key === 33 ? 1 : -1);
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
    if (h.long) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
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
      if (h.target.dispatchEvent(event) && h.key === 13 && h.target.matches && h.target.matches('button,a,[role=button]'))
        h.target.click();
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
    if (wasLive && login && prefs.offlineAction !== 'Stay' && !offlineAt) {
      if (video.ended) {
        triggerOfflineSwitch();
      } else if (stall === 14) {
        refreshLive(true).then(function () {
          if (liveCache[login] && !liveCache[login].live && wasLive) triggerOfflineSwitch();
        });
      }
    }
    if (
      playing &&
      prefs.latency !== 'Normal' &&
      delay !== null &&
      delay < 60 &&
      end > 12 &&
      player.normalHeight > 0
    ) {
      var target = prefs.latency === 'Low' ? 2 : 9;
      if (delay > target + 4 || (prefs.latency === 'Stable' && stable === 4 && delay < 5)) {
        var seek = end - target;
        if (seek >= video.seekable.start(video.seekable.length - 1)) video.currentTime = seek;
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
      if (video) {
        initialVolume = video.volume;
        video.setAttribute('data-purple-main', '');
        if (profile(login)) video.volume = profile(login).volume / 100;
        applyAudioFX(video);
        if (isVod()) video.playbackRate = prefs.vodSpeed;
      }
      paint();
      var pendingSwap = read('swapSecond', null, true);
      if (video && login && pendingSwap && valid(pendingSwap.channel) && pendingSwap.channel !== login) {
        write('swapSecond', null, true);
        if (pendingSwap.layout) layout = pendingSwap.layout;
        startSecond(pendingSwap.channel);
      }
    }
    if (video && isVod() && video.playbackRate !== prefs.vodSpeed) {
      video.playbackRate = prefs.vodSpeed;
    } else if (video && !isVod() && video.playbackRate !== 1) {
      video.playbackRate = 1;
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
    if (sleep && now >= sleep) {
      sleep = 0;
      write('sleep', 0, true);
      stopSecond();
      if (video) video.pause();
      black.style.display = 'block';
    }
    if (player.mode !== lastMode) {
      if (prefs.adNotice) {
        if (player.mode === 'alternate') notice('Ad break · switching to alternate stream');
        else if (lastMode === 'alternate') notice('Ad break ended · restored quality');
      }
      lastMode = player.mode;
    }
    var dim = prefs.oled && now - idle > 60000;
    d.documentElement.classList.toggle('purple-idle', dim);
    hud.style.opacity = dim ? '.2' : '1';
    panel.style.opacity = dim ? '.25' : '1';
    var info = video ? monitor(now) : '';
    hud.textContent = [
      prefs.adNotice && player.mode === 'alternate' ? 'Ad break · alternate stream' : '',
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
      prefs.words ||
      prefs.blockedUsers ||
      prefs.bots ||
      prefs.spam ||
      prefs.repeat ||
      prefs.modsOnly ||
      prefs.hideNotices ||
      d.querySelector('[data-purple-hidden]')
    )
      filterChat();
  }
  function mount() {
    style = element('style', d.head);
    var base =
      'position:fixed;z-index:2147483645;background:rgba(19,14,30,.97);color:#fff;font:25px/1.3 sans-serif;display:none;border-radius:20px;padding:18px 26px;box-shadow:0 12px 50px #0008;';
    dimLayer = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483644;background:#000;pointer-events:none'
    );
    dimLayer.id = 'purple-dim';
    panel = element(
      'section',
      d.body,
      base + 'right:3vw;top:5vh;width:580px;padding:32px;border:1px solid #594479'
    );
    panel.id = 'purple-panel';
    toast = element('div', d.body, base + 'bottom:6vh;left:5vw;z-index:2147483647');
    hud = element('div', d.body, base + 'top:4vh;left:3vw;font-size:21px;pointer-events:none');
    black = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:black'
    );
    black.onclick = exitAudioOnly;
    if (audioMode) black.style.display = 'block';
    paint();
    tick();
    setInterval(tick, 1000);
    if (prefs.updates) checkUpdate(false);
  }
  w.addEventListener('keydown', input, true);
  w.addEventListener('keyup', release, true);
  w.addEventListener('blur', function () {
    if (held) {
      clearTimeout(held.timer);
      held = null;
    }
  });
  w.addEventListener('mousemove', function () {
    idle = Date.now();
  });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mount);
  else mount();
})(window, document);
