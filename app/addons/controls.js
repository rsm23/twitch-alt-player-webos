(function (w, d) {
  'use strict';
  if (location.hostname !== 'lg.tv.twitch.tv' || w.top !== w || !w.__twitchTVAddons || !w.__twitchAltPlayer)
    return;
  var addon = w.__twitchTVAddons,
    player = w.__twitchAltPlayer;
  function read(key, fallback, temporary) {
    try {
      return JSON.parse((temporary ? sessionStorage : localStorage).getItem('purple.' + key)) || fallback;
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
  var prefs = Object.assign(
    {
      quality: 'Auto',
      startup: 'Home',
      latency: 'Normal',
      chat: true,
      size: 'Native',
      opacity: 100,
      width: 'Native',
      side: 'Native',
      bttv: true,
      seven: false,
      ffz: false,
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
      words: '',
      red: 'Chat',
      green: 'Previous',
      yellow: 'Quality',
      blue: 'Settings'
    },
    read('options', {})
  );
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
    return Object.prototype.hasOwnProperty.call(profiles, login) ? profiles[login] : null;
  }
  function selected(login) {
    return profile(login) || prefs;
  }
  var reduced = read('reduced', {}, true);
  player.quality = function (login) {
    return prefs.smart && reduced.login === login && reduced.until > Date.now()
      ? reduced.quality
      : selected(login).quality;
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
    secondAudio = false,
    layout = 'Picture in picture',
    idle = Date.now(),
    sleep = read('sleep', 0, true);
  var lastTime,
    stall = 0,
    stable = 0,
    frames = 0,
    frameTime = 0,
    points = 0,
    drops = 0;
  function element(tag, parent, css, text) {
    var n = d.createElement(tag);
    n.style.cssText = css || '';
    if (text) n.textContent = text;
    parent.appendChild(n);
    return n;
  }
  function notice(text) {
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
  function save() {
    write('options', prefs);
    write('profiles', profiles);
    addon.configure(prefs);
    paint();
  }
  function close() {
    panel.style.display = 'none';
    page = '';
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }
  function open(name) {
    if (!page) previousFocus = d.activeElement;
    page = name;
    index = 0;
    panel.style.display = 'block';
    render();
  }
  function row(name, value, fn) {
    rows.push({ name: name, value: value, run: fn });
  }
  function option(label, key, choices, obj) {
    obj = obj || prefs;
    choices = choices || [false, true];
    row(label, typeof obj[key] === 'boolean' ? (obj[key] ? 'On' : 'Off') : String(obj[key]), function (dir) {
      obj[key] = choices[(choices.indexOf(obj[key]) + dir + choices.length) % choices.length];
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
    option('Quality', 'quality', ['Auto', 'Source', '1080p', '720p', '480p'], selected(login));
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
      'NO ADS PURPLE    /    0.4.0'
    );
    element('div', panel, 'font-size:38px;font-weight:bold;margin:10px 0 20px', page);
    if (page === 'Settings') {
      ['Playback', 'Channels', 'Chat', 'Rewards', 'Multiview', 'Remote', 'Preferences'].forEach(function (n) {
        row(n, '›', function () {
          open(n);
        });
      });
      row('Audio only', 'Black screen', function () {
        close();
        black.style.display = 'block';
      });
      row('Close', 'Back', close);
    } else if (page === 'Quality') quality();
    else if (page === 'Playback') {
      quality();
      option('Smart quality', 'smart');
      option('Auto recovery', 'recovery');
      option('Live delay', 'latency', ['Normal', 'Low', 'Stable']);
      option('Statistics', 'stats');
      row('Sleep timer', sleep ? Math.ceil((sleep - Date.now()) / 60000) + ' min' : 'Off', function () {
        open('Sleep timer');
      });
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
          render();
        });
        row('Remember for ' + login, profile(login) ? 'On' : 'Off', function () {
          if (profile(login)) {
            delete profiles[login];
            if (video && initialVolume !== undefined) video.volume = initialVolume;
          }
          else
            Object.defineProperty(profiles, login, {
              enumerable: true,
              configurable: true,
              value: {
                chat: prefs.chat,
                quality: prefs.quality,
                volume: video ? Math.round(video.volume * 10) * 10 : 100
              }
            });
          save();
          render();
        });
        if (profile(login))
          option('Channel volume %', 'volume', [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], profile(login));
      }
      row('Previous channel', '↩', previous);
      pins
        .concat(
          historyList.filter(function (n) {
            return pins.indexOf(n) < 0;
          })
        )
        .forEach(function (n) {
          row(n, pins.indexOf(n) >= 0 ? '★' : 'Recent', function () {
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
      option('Text size', 'size', ['Native', 22, 28, 34, 40]);
      option('Opacity %', 'opacity', [100, 85, 70, 50, 30]);
      option('Width', 'width', ['Native', 20, 25, 30, 35, 40]);
      option('Position', 'side', ['Native', 'Left', 'Right']);
      option('BetterTTV', 'bttv');
      option('7TV', 'seven');
      option('FrankerFaceZ', 'ffz');
      option('Hide common bots', 'bots');
      option('Hide repeats', 'repeat');
      option('Hide emote spam', 'spam');
      row('Blocked words', prefs.words || 'Edit', function () {
        edit('Comma-separated words', prefs.words, function (v) {
          prefs.words = v;
          save();
        });
      });
    } else if (page === 'Rewards') {
      option('Claim bonus points', 'autoPoints');
      option('Claim earned Drops', 'autoDrops');
      option('Claim notifications', 'alerts');
      option('Drop progress', 'progress');
    } else if (page === 'Remote') {
      ['red', 'green', 'yellow', 'blue'].forEach(function (k) {
        option(k.toUpperCase(), k, [
          'Settings',
          'Chat',
          'Previous',
          'Quality',
          'Channels',
          'Audio only',
          'Switch audio',
          'Statistics',
          'Off'
        ]);
      });
    } else if (page === 'Preferences') {
      option('Start on', 'startup', ['Home', 'Following', 'Last channel']);
      option('Dim idle overlays', 'oled');
      option('Update alerts', 'updates');
      row('Check for updates', '↻', function () {
        checkUpdate(true);
      });
    } else if (page === 'Multiview') {
      row('Second channel', second ? second.title : 'Enter login', function () {
        edit('Twitch login', '', startSecond);
      });
      row('Layout', layout, function () {
        layout = layout === 'Split' ? 'Picture in picture' : 'Split';
        paint();
        render();
      });
      row('Listen to', secondAudio ? 'Second' : 'Main', function () {
        switchAudio();
        render();
      });
      row('Stop second stream', '×', function () {
        stopSecond();
        render();
      });
      pins
        .concat(historyList)
        .filter(function (n, i, list) {
          return n !== login && list.indexOf(n) === i;
        })
        .forEach(function (n) {
          row(n, 'Play second', function () {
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
        'max-width:48%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#e3d5ff',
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
    if (prefs.width !== 'Native')
      rules.push(chat + '{width:' + prefs.width + 'vw!important;flex-basis:' + prefs.width + 'vw!important}');
    if (prefs.side !== 'Native')
      rules.push(chat + '{order:' + (prefs.side === 'Left' ? -10 : 10) + '!important}');
    rules.push(
      chat + '{opacity:' + prefs.opacity / 100 + '!important} [data-purple-hidden]{display:none!important}'
    );
    rules.push('html.purple-idle main > aside{opacity:.18!important}');
    if (second) {
      var split = layout === 'Split';
      second.style.cssText =
        'position:fixed;z-index:2147483642;object-fit:contain;background:black;' +
        (split
          ? 'right:0;top:0;width:50vw;height:100vh'
          : 'right:3vw;bottom:5vh;width:32vw;height:18vw;border:3px solid #9160ea');
      if (split)
        rules.push(
          'video[data-purple-main]{position:fixed!important;inset:0 auto auto 0!important;left:0!important;top:0!important;width:50vw!important;height:100vh!important;object-fit:contain!important;background:black;z-index:2147483641!important}'
        );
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
        .filter(Boolean);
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
      var hide =
        (prefs.bots && /^(nightbot|streamelements|streamlabs|moobot|fossabot|wizebot)$/.test(name)) ||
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
    if (secondAudio && video) video.muted = oldMute;
    secondAudio = false;
    paint();
  }
  function switchAudio() {
    if (!second || !video || second.readyState < 2) return notice('Start a second stream first');
    if (!secondAudio) oldMute = video.muted;
    secondAudio = !secondAudio;
    video.muted = secondAudio || oldMute;
    second.muted = !secondAudio;
  }
  function startSecond(name) {
    name = name.toLowerCase();
    if (!video || !login || !valid(name) || name === login)
      return notice('Choose a different channel while watching live');
    stopSecond();
    close();
    var v = (second = element('video', d.body));
    v.setAttribute('data-purple-second', '');
    v.title = name;
    v.muted = true;
    v.autoplay = true;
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
        if (+parts[1] > 0 || +parts[2] > 4 || (+parts[2] === 4 && +parts[3] > 0))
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
    } else if (name === 'Audio only') black.style.display = 'block';
    else if (name === 'Switch audio') switchAudio();
    else open(name);
  }
  var held = null,
    replay = false;
  function input(e) {
    if (replay || !panel) return;
    idle = Date.now();
    var key = e.keyCode,
      back = key === 461 || key === 27 || key === 10009;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
    function eat() {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (black.style.display === 'block') {
      eat();
      black.style.display = 'none';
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
    if (playing && lastTime === video.currentTime) {
      stall++;
      stable = 0;
    } else {
      stall = 0;
      stable = playing ? stable + 1 : 0;
    }
    lastTime = video.currentTime;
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
      if (video) {
        video.removeAttribute('data-purple-main');
        if (profile(login) && initialVolume !== undefined) video.volume = initialVolume;
      }
      video = v;
      login = current;
      stall = stable = frameTime = 0;
      lastTime = null;
      if (video) {
        initialVolume = video.volume;
        video.setAttribute('data-purple-main', '');
        if (profile(login)) video.volume = profile(login).volume / 100;
      }
      paint();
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
    var dim = prefs.oled && now - idle > 60000;
    d.documentElement.classList.toggle('purple-idle', dim);
    hud.style.opacity = dim ? '.2' : '1';
    panel.style.opacity = dim ? '.25' : '1';
    var info = video ? monitor(now) : '';
    hud.textContent = [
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
    if (prefs.words || prefs.bots || prefs.spam || prefs.repeat || d.querySelector('[data-purple-hidden]'))
      filterChat();
  }
  function mount() {
    style = element('style', d.head);
    var base =
      'position:fixed;z-index:2147483645;background:rgba(19,14,30,.97);color:#fff;font:25px/1.3 sans-serif;display:none;border-radius:20px;padding:18px 26px;box-shadow:0 12px 50px #0008;';
    panel = element(
      'section',
      d.body,
      base + 'right:3vw;top:5vh;width:540px;padding:32px;border:1px solid #594479'
    );
    panel.id = 'purple-panel';
    toast = element('div', d.body, base + 'bottom:6vh;left:5vw;z-index:2147483647');
    hud = element('div', d.body, base + 'top:4vh;left:3vw;font-size:21px;pointer-events:none');
    black = element(
      'div',
      d.body,
      'display:none;position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;background:black'
    );
    black.onclick = function () {
      black.style.display = 'none';
    };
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
