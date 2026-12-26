(function (w, d) {
  'use strict';
  var tools = w.__purpleViewing;
  function create(ui) {
    var el = ui.element,
      read = ui.read,
      write = ui.write,
      notice = ui.notice;
    ui.sceneChange = function () {
      moment('Scene change', true);
    };
    var cornerFlush = 0;
    ui.learnCorner = function (s, cost) {
      if (!s.game) return cost;
      var k = 'activity:' + s.game,
        base = cache[k] || cost;
      cache[k] = cost.map(function (n, i) {
        return 0.92 * base[i] + 0.08 * Math.min(n, 12000);
      });
      if (Date.now() - cornerFlush > 60000) {
        cornerFlush = Date.now();
        write('gameRules', cache);
      }
      return cost.map(function (n, i) {
        return 0.45 * cache[k][i] + 0.55 * n;
      });
    };
    var picture = tools.createPicture(ui);
    var card =
      'position:fixed;pointer-events:none;z-index:2147483640;color:white;background:rgba(17,12,28,.91);font:24px/1.35 sans-serif;border-radius:14px;padding:12px 18px;display:none;';
    var deck = el('div', d.body, card + 'left:3vw;top:15vh;width:15vw;padding:10px');
    var history = el(
      'div',
      d.body,
      card +
        'right:3vw;bottom:9vh;width:30vw;white-space:pre-line;overflow-wrap:anywhere;max-height:45vh;overflow:hidden'
    );
    var delayed = el('style', d.head);
    deck.id = 'purple-ghost';
    history.id = 'purple-time-machine';
    var owner = '',
      key = '',
      channel = '',
      video,
      prefs,
      cache,
      profile,
      reel,
      lines,
      seen,
      events,
      previous,
      issue,
      consecutive,
      healthy,
      cooldown,
      gap,
      catching;
    var lastDeck = '',
      lastRefresh = 0,
      lastRank = 0,
      previousCounts = {},
      heat = {},
      nextSuggestion = 0,
      suggestion = '',
      generation = 0;
    var latest = [],
      profileFlush = 0,
      levels = [],
      gain = 1,
      lastChatOpen = 0,
      lastEvent = {},
      lastPip = '',
      pipUntil = 0;
    function scoped(name) {
      return name + '.' + owner;
    }
    function saveProfiles() {
      write('reliability', profile);
    }
    function reset() {
      generation++;
      picture.reset();
      currentJump = null;
      catching = 0;
      archives = Object.create(null);
      lastPip = '';
      pipUntil = 0;
      owner = ui.viewer();
      prefs = ui.prefs();
      profile = read('reliability', {});
      reel = read('reel', []);
      cache = read('gameRules', {});
      channel = key = '';
      video = null;
      lastRank = lastRefresh = 0;
      previousCounts = {};
      heat = {};
      suggestion = '';
      gain = 1;
      levels = [];
      lastEvent = {};
      lastDeck = '';
      lines = [];
      events = [];
      seen = new WeakMap();
      latest = [];
      deck.style.display = history.style.display = 'none';
      delayed.textContent = '';
    }
    reset();
    function record(name) {
      var k = '@' + name;
      return profile[k] || (profile[k] = {});
    }
    function rule(s) {
      return cache['game:' + s.game] || {};
    }
    function region(s) {
      return cache['lens:' + s.login + ':' + s.game] || {};
    }
    function bind(s) {
      if (owner !== s.viewer) reset();
      prefs = s.p;
      var id = s.login || location.pathname;
      if (key !== id || video !== s.video) {
        if (key !== id) {
          lines = [];
          events = [];
          seen = new WeakMap();
          lastEvent = {};
          lastChatOpen = 0;
        }
        generation++;
        channel = s.login;
        video = s.video;
        key = id;
        previous = null;
        consecutive = healthy = cooldown = 0;
        issue = '';
        gap = read(scoped('gap'), null, true);
        if (!gap || gap.login !== channel || Date.now() - gap.at > 300000) gap = null;
        catching = 0;
        levels = [];
        gain = channel && prefs.volumeMemory ? record(channel).gain || 1 : 1;
        picture.reset();
      }
    }
    function event(label, at, offset, keep, duration) {
      if (!channel || Math.abs(at - (lastEvent[label] || 0)) < 12000) return;
      lastEvent[label] = at;
      var item = { label: label, login: channel, at: at, offset: offset, duration: duration || 0 };
      events.unshift(item);
      events.length = Math.min(40, events.length);
      if (keep && prefs.reelEnabled) {
        reel.unshift({ label: label, login: channel, at: at, offset: offset });
        reel = reel
          .filter(function (i) {
            return Date.now() - i.at < 86400000;
          })
          .slice(0, 40);
        write('reel', reel);
      }
    }
    function moment(label, keep) {
      if (video) event(label, Date.now(), video.currentTime, keep);
    }
    function lookForRecording(item, queue, returnTo) {
      if (!item || !ui.valid(item.login)) return;
      var own = ++generation;
      notice('Checking available recordings…');
      if (!archives[item.login]) archives[item.login] = ui.addon.recordings(item.login);
      archives[item.login]
        .then(function (list) {
          if (own !== generation) return;
          var match = tools.matchRecording(list, item.at - 5000);
          if (!match) {
            if (queue && queue.length) {
              lookForRecording(queue.shift(), queue, returnTo);
              return;
            }
            notice('No matching recording available');
            delete archives[item.login];
            return;
          }
          write(
            scoped('jump'),
            {
              id: match.id,
              time: match.time,
              until: Date.now() + 120000,
              queue: queue,
              back: returnTo,
              recover: item.duration && prefs.catchUp ? Math.ceil(item.duration) + 6 : 0
            },
            true
          );
          location.assign('/videos/' + match.id);
        })
        .catch(function () {
          delete archives[item.login];
          if (own === generation) notice('Recording lookup unavailable');
        });
    }
    function jump(s, item, queue) {
      ui.close();
      if (!queue && item.login === s.login && s.live && s.video) {
        var v = s.video,
          r = v.seekable,
          t = item.offset - 4;
        if (
          r.length &&
          t >= r.start(r.length - 1) &&
          t < r.end(r.length - 1) &&
          Math.abs((Date.now() - item.at) / 1000 - (v.currentTime - item.offset)) < 12
        ) {
          v.currentTime = t;
          ui.replay(true);
          catching = item.label === 'Missed footage' ? (s.p.catchUp ? 1 : 0) : 0;
          notice('Replay · use Instant replay to return live');
          return;
        }
      }
      lookForRecording(item, queue || null, s.login);
    }
    var currentJump = null,
      archives = Object.create(null);
    function playRecording(s) {
      var request = read(scoped('jump'), null, true);
      if (
        request &&
        request.until > Date.now() &&
        s.vid === 'v:' + request.id &&
        s.video &&
        s.video.readyState >= 1
      ) {
        s.video.currentTime = request.time;
        currentJump = request;
        write(scoped('jump'), null, true);
        ui.resumed(s.vid);
      }
      if (currentJump && s.vid !== 'v:' + currentJump.id) currentJump = null;
      if (currentJump && currentJump.recover && s.video) {
        if (!s.p.catchUp) {
          currentJump = null;
          s.video.playbackRate = s.p.vodSpeed;
        } else if (s.video.ended || s.video.currentTime >= currentJump.time + currentJump.recover) {
          if (!s.busy && ui.valid(currentJump.back)) {
            var back = currentJump.back;
            currentJump = null;
            ui.go(back);
          }
        } else if (s.video.playbackRate !== 1.15) s.video.playbackRate = 1.15;
      }
      if (
        currentJump &&
        currentJump.queue &&
        s.video &&
        (s.video.ended || s.video.currentTime >= currentJump.time + 20) &&
        !s.busy
      ) {
        var clip = currentJump;
        currentJump = null;
        if (clip.queue.length) lookForRecording(clip.queue.shift(), clip.queue, clip.back);
        else {
          notice('Highlights finished');
          if (ui.valid(clip.back)) ui.go(clip.back);
        }
      }
    }
    function timedChat(s, now) {
      var v = s.video,
        p = s.p;
      var show = s.live && p.chatHistory && s.replay && !s.blocked;
      history.style.display = show ? 'block' : 'none';
      var hide = show ? 'main > aside,#purple-ticker,#purple-spotlight{visibility:hidden!important}' : '';
      if (hide !== delayed.textContent) delayed.textContent = hide;
      if (!show) return;
      var text = lines
        .filter(function (l) {
          return l.time <= v.currentTime && l.time > v.currentTime - 12;
        })
        .slice(-5);
      history.textContent =
        'REPLAY CHAT\n' +
        (text
          .map(function (l) {
            return l.text;
          })
          .join('\n') || 'No messages captured here');
    }
    function chat(s, nodes, now) {
      var fresh = 0,
        hits = 0,
        emotes = Object.create(null),
        v = s.video;
      if (!s.live || s.blocked) return { count: 0, hits: 0 };
      Array.prototype.forEach.call(nodes, function (line) {
        if (line.matches('[data-purple-hidden],[data-purple-throttled]')) return;
        var text = (line.textContent || '').trim().slice(0, 220);
        if (seen.get(line) === text) return;
        seen.set(line, text);
        fresh++;
        if (ui.hypeWord(text)) hits++;
        if (!s.p.chatHistory && !s.p.reelEnabled) return;
        var imgs = line.querySelectorAll('img[alt]');
        Array.prototype.forEach.call(imgs, function (img) {
          var code = img.alt.slice(0, 32);
          if (code) emotes[code] = (emotes[code] || 0) + 1;
        });
        if (s.p.chatHistory && text) {
          var at = s.replay && v.seekable.length ? v.seekable.end(v.seekable.length - 1) - 2 : v.currentTime;
          lines.push({
            time: at,
            at: now,
            text: text,
            important:
              line.hasAttribute('data-purple-highlight') ||
              !!line.querySelector('img[alt*="Moderator"],img[alt*="Broadcaster"]')
          });
        }
      });
      lines = lines
        .filter(function (l) {
          return now - l.at < 600000;
        })
        .slice(-600);
      if (!s.p.chatHistory) lines = [];

      if (
        s.p.reelEnabled &&
        Object.keys(emotes).some(function (k) {
          return emotes[k] >= 6;
        })
      )
        moment('Emote burst', true);
      if (fresh) heat[s.login] = Math.min(3, (heat[s.login] || 0) * 0.8 + fresh / 10);
      return { count: fresh, hits: hits };
    }
    function interrupted(login, v, now) {
      if (!prefs.gapRecovery || gap) return;
      gap = { login: login, at: now, offset: v ? v.currentTime : -1, archiveOnly: true };
      write(scoped('gap'), gap, true);
    }
    function repair(s, now) {
      var v = s.video,
        p = s.p;
      if (!s.live || s.blocked || s.replay || s.second) {
        previous = null;
        consecutive = 0;
        return;
      }
      var buffer = 0;
      for (var i = 0; i < v.buffered.length; i++)
        if (v.buffered.start(i) <= v.currentTime && v.buffered.end(i) >= v.currentTime)
          buffer = v.buffered.end(i) - v.currentTime;
      var f = v.getVideoPlaybackQuality
        ? v.getVideoPlaybackQuality().totalVideoFrames
        : v.webkitDecodedFrameCount;
      var state = {
        time: v.currentTime,
        buffer: buffer,
        frames: f,
        playing: !v.paused && !v.seeking && !v.ended
      };
      var type = tools.defect(previous, state);
      if (s.ad || s.failed) type = 'Ad fallback';
      if (type !== issue) {
        issue = type;
        consecutive = 0;
      }
      previous = state;
      if (!type) {
        consecutive = 0;
        if (!state.playing) return;
        if (gap && v.readyState >= 2) {
          if (p.gapRecovery && now - gap.at > 3000) {
            event('Missed footage', gap.at, gap.archiveOnly ? -1 : gap.offset, false, (now - gap.at) / 1000);
            notice('Missed footage · open What did I miss? to replay');
          }
          gap = null;
          write(scoped('gap'), null, true);
        }
        if (p.learning && ++healthy >= 300) {
          healthy = 0;
          profile['@' + channel] = tools.learn(record(channel), v.videoHeight, 'stable');
          saveProfiles();
        }
        return;
      }
      healthy = 0;
      consecutive++;
      if (!gap && p.gapRecovery && consecutive >= 2) {
        gap = { login: channel, at: now - 2000, offset: state.time, archiveOnly: s.ad || s.failed };
        write(scoped('gap'), gap, true);
      }
      if (consecutive === 5 && p.learning) {
        profile['@' + channel] = tools.learn(record(channel), v.videoHeight, type);
        saveProfiles();
      }
      if (!p.repair || s.busy || s.failed || s.ad || now < cooldown || consecutive < 5) return;
      if (type === 'Decoder' && consecutive >= 15 && p.recovery && now - read('retry', 0, true) > 60000) {
        write('retry', now, true);
        location.reload();
        return;
      }
      cooldown = now + 12000;
      if (v.seekable.length) {
        var r = v.seekable,
          j = r.length - 1,
          end = r.end(j);
        var target = type === 'Buffer' ? end - 3 : Math.min(end - 0.05, v.currentTime + 0.18);
        if (target > r.start(j) && target < end) {
          v.currentTime = target;
          notice(type + ' stall · resuming video');
        }
      }
    }
    function meter(rms, chain, now) {
      if (
        !channel ||
        !video ||
        video.muted ||
        (!prefs.volumeMemory && !prefs.reelEnabled) ||
        prefs.safeMode ||
        ui.player.mode !== 'normal' ||
        rms < 0.006
      )
        return;
      var level = rms / Math.max(0.1, gain);
      levels.push(level);
      if (levels.length > 80) levels.shift();
      if (levels.length >= 12) {
        var sorted = levels.slice().sort(function (a, b) {
          return a - b;
        });
        if (level > sorted[Math.floor(sorted.length / 2)] * 4 && level > 0.14) moment('Audio peak', true);
        if (!prefs.volumeMemory) return;
        var target = tools.clamp(0.1 / sorted[Math.floor(sorted.length * 0.75)], 0.45, 1.25);
        gain += (target - gain) * 0.06;
        chain.gain.gain.setTargetAtTime((gain * prefs.audioBoost) / 100, chain.ctx.currentTime, 0.25);
        record(channel).gain = gain;
        if (now - profileFlush > 15000) {
          profileFlush = now;
          saveProfiles();
        }
      }
    }
    function deckTick(s, now) {
      var active = s.live && !s.blocked && s.p.ghost && !s.second && !s.replay;
      var names = s.pool
        .filter(function (n) {
          return n !== s.login && s.info[n] && s.info[n].live;
        })
        .slice(0, 3);
      deck.style.display = active && names.length ? 'block' : 'none';
      latest = names;
      if (!active) return;
      var stamp = names.join(',') + Math.floor(now / 30000);
      if (lastDeck === stamp) return;
      deck.textContent = '';
      lastDeck = stamp;
      names.forEach(function (n, i) {
        var img = el('img', deck, 'width:100%;display:block;border-radius:8px');
        img.onerror = function () {
          img.style.display = 'none';
        };
        img.src = ui.smart.previewThumbnail(n) + '?t=' + Math.floor(now / 30000);
        el(
          'div',
          deck,
          'padding:4px;font-size:20px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis',
          n
        );
      });
    }
    function tour(s, now) {
      var mode = s.p.tournament;
      if (pipUntil && now >= pipUntil) {
        if (s.second && s.second === lastPip) ui.stopSecond();
        pipUntil = 0;
      }
      if (
        mode === 'Off' ||
        !s.live ||
        s.blocked ||
        s.busy ||
        s.second ||
        s.replay ||
        s.ad ||
        s.failed ||
        s.video.paused ||
        now - lastRank < 45000
      )
        return;
      lastRank = now;
      var names = participants(s);
      if (names.indexOf(channel) < 0) return;
      var ranked = tools.rank(names, s.info, previousCounts, heat);
      names.forEach(function (n) {
        if (s.info[n]) previousCounts[n] = s.info[n].viewers;
        heat[n] = (heat[n] || 0) * 0.45;
      });
      var top = ranked[0];
      if (!top) {
        lastRank = 0;
        suggestion = '';
        return;
      }
      if (top.name === channel) {
        suggestion = '';
        return;
      }
      if (now < nextSuggestion) return;
      suggestion = top.name;
      nextSuggestion = now + 90000;
      if (mode === 'Auto' && now - read(scoped('switch'), 0, true) > 180000) {
        write(scoped('switch'), now, true);
        ui.go(top.name);
      } else if (mode === 'PiP') {
        pipUntil = now + 20000;
        lastPip = ui.pip(top.name);
      } else
        notice(
          mode === 'Spoiler-free' || s.p.spoilerShield
            ? 'Another perspective is live · Tournament director'
            : 'Suggested perspective · ' + top.name
        );
    }
    function participants(s) {
      return s.p.field
        ? s.p.field
            .toLowerCase()
            .split(',')
            .map(function (n) {
              return n.trim();
            })
            .filter(ui.valid)
            .slice(0, 10)
        : s.pins;
    }
    function tick(s, now) {
      bind(s);
      if (s.blocked) {
        if (currentJump && currentJump.recover && s.video) s.video.playbackRate = s.p.vodSpeed;
        if (catching && s.video) s.video.playbackRate = 1;
        catching = 0;
        deck.style.display = history.style.display = 'none';
        delayed.textContent = '';
        return;
      }
      playRecording(s);
      if (
        s.live &&
        (prefs.gameAware || prefs.ghost || prefs.tournament !== 'Off' || prefs.smartChat) &&
        now - lastRefresh >= 45000
      ) {
        lastRefresh = now;
        ui.refresh();
      }
      if (s.live && s.overlay && !s.replay && !s.busy && now - lastChatOpen > 15000) {
        var a = d.querySelector('main > aside');
        if (!a || !a.querySelector('.r-1xq2hnv,[data-a-target="chat-line-message"]')) {
          var b = d.querySelector(
            'button[aria-label="Afficher le chat"],button[aria-label="Show Chat"],button[aria-label="Show chat"],button[aria-label="Mostrar chat"],button[aria-label="Chat anzeigen"],button[aria-label="Mostrar bate-papo"]'
          );
          if (b) {
            lastChatOpen = now;
            b.click();
          }
        }
      }
      if (s.live && catching) {
        var end = s.video.seekable.length ? s.video.seekable.end(s.video.seekable.length - 1) : 0;
        if (!s.replay || !s.p.catchUp || !end || end - s.video.currentTime < 3) {
          catching = 0;
          s.video.playbackRate = 1;
          ui.replay(false);
        } else s.video.playbackRate = 1.15;
      }
      timedChat(s, now);
      repair(s, now);
      deckTick(s, now);
      tour(s, now);
    }
    function settings(s, page) {
      var option = ui.option,
        row = ui.row,
        t = ui.t;
      function link(name) {
        row(t(name), '›', function () {
          ui.open(name);
        });
      }
      if (page === 'Smart viewing') {
        link('What did I miss?');
        link('Personal highlights');
        option('Missed footage recovery', 'gapRecovery');
        option('Catch up after replay', 'catchUp');
        option('Stream repair', 'repair');
        option('Learn playback quality', 'learning');
        option('Streamer volume memory', 'volumeMemory');
        option('Chat time machine', 'chatHistory');
        option('Replay director', 'replayDirector', ['Off', 'Offer', 'Auto']);
        row(t('Play slow replay'), '½×', function () {
          ui.close();
          picture.replay();
        });
        link('Picture tools');
        link('Ghost multiview');
        link('Tournament director');
        row(
          t('Playback profile'),
          channel ? (record(channel).last || 'OK') + ' · ' + (record(channel).cap || 'Auto') : '—'
        );
        row(t('Clear learned profiles'), 'OK', function () {
          profile = {};
          gain = 1;
          saveProfiles();
          ui.save();
          ui.render();
        });
      } else if (page === 'Picture tools') {
        option('Smart chat placement', 'smartChat');
        option('Static area dimming', 'staticDim', [0, 15, 25, 40]);
        option('Game-aware settings', 'gameAware');
        row(t('Current game'), s.game || '—');
        function cycle(label, obj, prop, choices, store) {
          row(t(label), String(obj[prop] || choices[0]), function (dir) {
            var index = choices.indexOf(obj[prop] || choices[0]);
            obj[prop] = choices[(index + dir + choices.length) % choices.length];
            cache[store] = obj;
            write('gameRules', cache);
            ui.save();
            ui.render();
          });
        }
        if (s.game) {
          var gameRule = rule(s);
          cycle(
            'Game scene',
            gameRule,
            'scene',
            ['Default', 'Esports', 'Chill', 'Podcast', 'Cinema'],
            'game:' + s.game
          );
          cycle(
            'Preferred chat corner',
            gameRule,
            'corner',
            ['Auto'].concat(tools.corners),
            'game:' + s.game
          );
        }
        if (s.login) {
          var lens = region(s),
            store = 'lens:' + s.login + ':' + s.game;
          cycle('HUD magnifier', lens, 'region', ['Off', 'Center'].concat(tools.corners), store);
          cycle('Crop zoom', lens, 'zoom', [2, 3, 4], store);
        }
      } else if (page === 'Ghost multiview') {
        option('Ghost previews', 'ghost');
        if (!latest.length) row('Use pins or recent channels', '');
        latest.forEach(function (n) {
          row(n, 'Tune', function () {
            ui.go(n);
          });
        });
      } else if (page === 'Tournament director') {
        option('Director mode', 'tournament', ['Off', 'Suggest', 'Auto', 'PiP', 'Spoiler-free']);
        row(t('Channels'), s.p.field || 'Pins', function () {
          ui.edit('Channel logins, comma separated', s.p.field, function (v) {
            s.p.field = v
              .toLowerCase()
              .split(',')
              .map(function (x) {
                return x.trim();
              })
              .filter(ui.valid)
              .slice(0, 10)
              .join(',');
            lastRank = lastRefresh = 0;
            suggestion = '';
            ui.save();
            ui.refresh();
          });
        });
        if (suggestion)
          row('Watch ' + suggestion, 'OK', function () {
            ui.go(suggestion);
          });
        participants(s).forEach(function (n) {
          row(n, n === s.login ? 'Playing' : 'Tune', function () {
            ui.go(n);
          });
        });
      } else if (page === 'What did I miss?') {
        var recent = lines.filter(function (l) {
          return Date.now() - l.at < 600000;
        });
        var trends = ui.smart.analyzeTopics(
          recent.map(function (l) {
            return l.text;
          }),
          []
        );
        row(
          'Trending',
          trends.topics
            .map(function (t) {
              return t.word;
            })
            .join(' · ') || '—'
        );
        events
          .filter(function (i) {
            return Date.now() - i.at < 600000;
          })
          .slice(0, 12)
          .forEach(function (i) {
            row(i.label, ui.clock(i.at, '24h') + ' · Replay', function () {
              jump(s, i);
            });
          });
        recent
          .filter(function (l) {
            return l.important;
          })
          .slice(-6)
          .reverse()
          .forEach(function (l) {
            row(l.text, '');
          });
        if (!recent.length && !events.length) row('Waiting for live activity', '');
      } else if (page === 'Personal highlights') {
        option('Save highlights', 'reelEnabled');
        if (currentJump && currentJump.queue)
          row(t('Stop highlights'), 'OK', function () {
            currentJump = null;
            generation++;
            ui.close();
          });
        var list = reel.filter(function (i) {
          return Date.now() - i.at < 86400000;
        });
        if (list.length) {
          row(t('Play highlights'), '20s each', function () {
            jump(s, list[0], list.slice(1));
          });
          row(t('Clear highlights'), 'OK', function () {
            reel = [];
            write('reel', []);
            ui.render();
          });
        }
        list.forEach(function (i) {
          row(i.login + ' · ' + i.label, ui.clock(i.at, '24h'), function () {
            jump(s, i);
          });
        });
      } else return false;
      return true;
    }
    return {
      interrupted: interrupted,
      settings: settings,
      tick: tick,
      chat: chat,
      participants: participants,
      reset: reset,
      bind: bind,
      moment: moment,
      scene: function (s) {
        return (s.p.gameAware && !s.p.safeMode && s.game && ui.smart.SCENE_MODES[rule(s).scene]) || {};
      },
      reserve: function (n) {
        return record(n).reserve;
      },
      gain: function (n) {
        return record(n).gain || 1;
      },
      quality: function (n, q) {
        return tools.quality(record(n), q);
      },
      recoveringVod: function () {
        return !!(currentJump && currentJump.recover);
      },
      catching: function () {
        return catching;
      },
      meter: meter,
      offer: picture.offered,
      replay: picture.replay,
      hype: function () {
        moment('Hype peak', true);
        picture.hype(prefs.replayDirector);
      },
      frame: function (s) {
        var lens = region(s);
        s.region = lens.region || 'Off';
        s.zoom = lens.zoom || 2;
        s.safeCorner = rule(s).corner;
        picture.tick(s, Date.now());
      },
      clearChat: function () {
        lines = [];
        history.textContent = '';
      }
    };
  }
  w.__purpleSession = create;
})(window, document);
