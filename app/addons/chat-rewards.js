(function (root, factory) {
  'use strict';
  var addon = factory();
  if (typeof module === 'object' && module.exports) module.exports = addon;
  else if (root && root.location && root.location.hostname === 'lg.tv.twitch.tv') {
    try { addon.install(root); } catch (error) { /* Optional enhancements must never stop playback. */ }
  }
}(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var GQL = 'https://gql.twitch.tv/gql';
  var BTTV = 'https://api.betterttv.net/3/cached';
  var CLIENT_ID = 'ue6666qo983tsx6so1t0vnawi233wa';
  var CHANNEL_QUERY = 'query TVAddonChannel($login: String!) { user(login: $login) { id login } }';
  var POINTS_QUERY = 'query TVAddonBonus($id: ID!) { channel(id: $id) { self { communityPoints { availableClaim { id } } } } }';
  var POINTS_CLAIM = 'mutation TVAddonClaimBonus($input: ClaimCommunityPointsInput!) { claimCommunityPoints(input: $input) { error { code } } }';
  var DROPS_QUERY = 'query TVAddonDrops { currentUser { id inventory { dropCampaignsInProgress { id timeBasedDrops { id requiredMinutesWatched self { isClaimed currentMinutesWatched hasPreconditionsMet dropInstanceID } } } } } }';
  var DROP_CLAIM = 'mutation TVAddonClaimDrop($input: ClaimDropRewardsInput!) { claimDropRewards(input: $input) { status } }';
  var RESERVED = ['directory', 'search', 'settings', 'login', 'logout', 'following', 'subscriptions', 'videos', 'inventory', 'drops', 'downloads'];
  function channelFromPath(pathname) {
    var match = /^\/([a-zA-Z0-9_]{1,25})(?:\/(?:home|videos|clips|about|schedule))?\/?$/.exec(pathname);
    if (!match || RESERVED.indexOf(match[1].toLowerCase()) >= 0) return null;
    return match[1].toLowerCase();
  }
  function authFromCookie(cookie) {
    var match = /(?:^|;\s*)auth-token=([^;]+)/.exec(cookie || '');
    if (!match) return '';
    try { return 'OAuth ' + decodeURIComponent(match[1]); } catch (error) { return ''; }
  }
  var BTTV_ZERO_WIDTH = ['SoSnowy', 'IceCold', 'SantaHat', 'TopHat', 'ReinDeer', 'CandyCane', 'cvMask', 'cvHazmat'];
  function emoteMap(lists) {
    var result = Object.create(null);
    lists.forEach(function (list) {
      if (!Array.isArray(list)) return;
      list.forEach(function (emote) {
        if (!emote || !/^[a-zA-Z0-9_-]{1,100}$/.test(emote.id || '') || typeof emote.code !== 'string' || !emote.code || /\s/.test(emote.code) || emote.code.length > 64) return;
        result[emote.code] = {
          code: emote.code,
          url: 'https://cdn.betterttv.net/emote/' + emote.id + '/2x',
          animated: emote.animated === true || emote.imageType === 'gif',
          zeroWidth: emote.zeroWidth === true || BTTV_ZERO_WIDTH.indexOf(emote.code) >= 0
        };
      });
    });
    return result;
  }
  function tokenize(text, emotes) {
    return text.split(/(\s+)/).filter(function (part) { return part !== ''; }).map(function (part) {
      return Object.prototype.hasOwnProperty.call(emotes, part) ? { text: part, emote: emotes[part] } : { text: part };
    });
  }
  function claimableDrops(data) {
    var user = data && data.currentUser;
    var campaigns = user && user.inventory && user.inventory.dropCampaignsInProgress;
    var result = [];
    (Array.isArray(campaigns) ? campaigns : []).forEach(function (campaign) {
      (Array.isArray(campaign.timeBasedDrops) ? campaign.timeBasedDrops : []).forEach(function (drop) {
        var progress = drop && drop.self;
        if (!progress || progress.isClaimed !== false || progress.hasPreconditionsMet !== true ||
          typeof drop.requiredMinutesWatched !== 'number' || !isFinite(drop.requiredMinutesWatched) || drop.requiredMinutesWatched < 0 ||
          typeof progress.currentMinutesWatched !== 'number' || !isFinite(progress.currentMinutesWatched) ||
          progress.currentMinutesWatched < drop.requiredMinutesWatched || typeof progress.dropInstanceID !== 'string' || !progress.dropInstanceID) return;
        if (result.indexOf(progress.dropInstanceID) < 0) result.push(progress.dropInstanceID);
      });
    });
    return result;
  }
  function createService(options) {
    var now = options.now || Date.now;
    var lastAuth = '';
    var blockedUntil = 0;
    var completed = new Set();
    var pending = new Set();
    var channels = Object.create(null);
    var globalEmotes = null;
    function currentAuth() {
      var value = options.getAuth();
      if (value !== lastAuth) { lastAuth = value; completed.clear(); pending.clear(); blockedUntil = 0; }
      return value;
    }
    function request(address, init) {
      var controller = options.AbortController ? new options.AbortController() : null;
      var timer;
      var timeout = new Promise(function (_, reject) {
        timer = options.setTimeout(function () { if (controller) controller.abort(); reject(new Error('Enhancement request timed out.')); }, 8000);
      });
      var settings = Object.assign({}, init, { credentials: 'omit', signal: controller ? controller.signal : undefined });
      var result = options.fetch(address, settings).then(function (response) {
        if (!response.ok) {
          if (address === GQL && response.status === 429) blockedUntil = now() + Math.max(60000, (Number(response.headers.get('retry-after')) || 60) * 1000);
          if (address === GQL && (response.status === 401 || response.status === 403)) blockedUntil = now() + 300000;
          var error = new Error('Enhancement request failed (HTTP ' + response.status + ').'); error.status = response.status; throw error;
        }
        return response.json();
      });
      return Promise.race([result, timeout]).then(function (value) { options.clearTimeout(timer); return value; }, function (error) { options.clearTimeout(timer); throw error; });
    }
    function gql(query, variables, requireAuth) {
      var auth = currentAuth();
      if (requireAuth && !auth) return Promise.resolve(null);
      if (now() < blockedUntil) return Promise.resolve(null);
      var headers = { 'Client-ID': CLIENT_ID, 'Content-Type': 'text/plain;charset=UTF-8' };
      if (auth) headers.Authorization = auth;
      return request(GQL, { method: 'POST', headers: headers, body: JSON.stringify({ query: query, variables: variables || {} }) }).then(function (result) {
        if (result.errors && result.errors.length) throw new Error('Twitch refused an enhancement request.');
        return result.data || null;
      });
    }
    function channel(login) {
      if (channels[login]) return Promise.resolve(channels[login]);
      return gql(CHANNEL_QUERY, { login: login }, false).then(function (data) {
        var user = data && data.user;
        if (!user || !/^[0-9]+$/.test(user.id || '')) return null;
        channels[login] = user;
        if (Object.keys(channels).length > 20) delete channels[Object.keys(channels)[0]];
        return user;
      });
    }
    function once(key, operation) {
      if (completed.has(key) || pending.has(key)) return Promise.resolve(false);
      pending.add(key);
      return operation().then(function (success) {
        pending.delete(key);
        if (success) { completed.add(key); if (completed.size > 500) completed.delete(completed.values().next().value); }
        return success;
      }, function (error) { pending.delete(key); throw error; });
    }
    return {
      channel: channel,
      emotes: function (login) {
        if (!globalEmotes) globalEmotes = request(BTTV + '/emotes/global', {}).catch(function (error) { globalEmotes = null; throw error; });
        var globals = globalEmotes.catch(function () { return []; });
        var specific = channel(login).then(function (user) {
          if (!user) return {};
          return request(BTTV + '/users/twitch/' + encodeURIComponent(user.id), {}).catch(function (error) { if (error.status === 404) return {}; throw error; });
        }).catch(function () { return {}; });
        return Promise.all([globals, specific]).then(function (values) { return emoteMap([values[0], values[1].sharedEmotes, values[1].channelEmotes]); });
      },
      extra: function (login, provider) {
        var seven = provider === '7TV';
        var base = seven ? 'https://7tv.io/v3/' : 'https://api.frankerfacez.com/v1/';
        function read(path) { return request(base + path, {}).catch(function () { return {}; }); }
        var globals = read(seven ? 'emote-sets/global' : 'set/global');
        var local = channel(login).then(function (user) {
          return user ? read((seven ? 'users/twitch/' : 'room/id/') + user.id) : {};
        }).catch(function () { return {}; });
        return Promise.all([globals, local]).then(function (results) {
          var map = Object.create(null);
          function add(item) {
            if (!item || !/^[a-zA-Z0-9_-]+$/.test(item.id) || !item.name || /\s/.test(item.name)) return;
            var animated = seven ? !!(item.animated || (item.data && item.data.animated)) : !!item.animated;
            var zeroWidth = seven
              ? ((((item.flags || 0) | ((item.data && item.data.flags) || 0)) & 256) !== 0)
              : !!item.modifier;
            map[item.name] = { provider: provider, animated: animated, zeroWidth: zeroWidth, url: seven ? 'https://cdn.7tv.app/emote/' + item.id + '/2x.webp' :
              'https://cdn.frankerfacez.com/emote/' + item.id + (item.urls && item.urls[2] ? '/2' : '/1') };
          }
          results.forEach(function (data) {
            if (seven) ((data.emote_set || data).emotes || []).forEach(add);
            else Object.keys(data.sets || {}).forEach(function (id) { (data.sets[id].emoticons || []).forEach(add); });
          });
          return map;
        });
      },
      points: function (login) {
        var auth = currentAuth();
        if (!auth || now() < blockedUntil) return Promise.resolve(0);
        return channel(login).then(function (user) {
          if (!user) return null;
          return gql(POINTS_QUERY, { id: user.id }, true).then(function (data) {
            var claim = data && data.channel && data.channel.self && data.channel.self.communityPoints && data.channel.self.communityPoints.availableClaim;
            if (!claim || !claim.id || currentAuth() !== auth || options.getChannel() !== login || !options.canClaim('points')) return 0;
            return once('points:' + user.id + ':' + claim.id, function () {
              return gql(POINTS_CLAIM, { input: { channelID: user.id, claimID: claim.id } }, true).then(function (result) {
                var payload = result && result.claimCommunityPoints;
                return !!payload && !payload.error;
              });
            }).then(function (success) { return success ? 1 : 0; });
          });
        }).then(function (count) { return count || 0; });
      },
      recordings: function (login) {
        if (!/^[a-z0-9_]{1,25}$/.test(login) || now() < blockedUntil) return Promise.resolve([]);
        var query = 'query PurpleArchive($login: String!) { user(login: $login) { videos(first: 12, type: ARCHIVE, sort: TIME) { edges { node { id createdAt lengthSeconds } } } } }';
        return request(GQL, {
          method: 'POST', headers: { 'Client-ID': CLIENT_ID, 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ query: query, variables: { login: login } })
        }).then(function (result) {
          var user = result.data && result.data.user;
          return user && user.videos && user.videos.edges || [];
        });
      },
      liveStatus: function (logins) {
        if (!Array.isArray(logins) || now() < blockedUntil) return Promise.resolve({});
        var clean = [];
        logins.forEach(function (name) {
          var lower = typeof name === 'string' ? name.toLowerCase() : '';
          if (/^[a-z0-9_]{1,25}$/.test(lower) && clean.indexOf(lower) < 0 && clean.length < 20) clean.push(lower);
        });
        if (!clean.length) return Promise.resolve({});
        var defs = [], fields = [], vars = {};
        clean.forEach(function (name, i) {
          defs.push('$l' + i + ': String!');
          fields.push('u' + i + ': user(login: $l' + i + ') { login stream { id title viewersCount createdAt game { name } } schedule { nextSegment { startAt title categories { name } } } }');
          vars['l' + i] = name;
        });
        var query = 'query TVAddonLive(' + defs.join(', ') + ') { ' + fields.join(' ') + ' }';
        return request(GQL, {
          method: 'POST',
          headers: { 'Client-ID': CLIENT_ID, 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ query: query, variables: vars })
        }).then(function (result) {
          var data = result && result.data;
          var map = {};
          clean.forEach(function (name, i) {
            var user = data && data['u' + i];
            var stream = user && user.stream;
            var seg = user && user.schedule && user.schedule.nextSegment;
            var startedAt = stream && stream.createdAt ? Date.parse(stream.createdAt) : 0;
            var nextAt = seg && seg.startAt ? Date.parse(seg.startAt) : 0;
            map[name] = {
              live: !!(stream && stream.id),
              viewers: stream && typeof stream.viewersCount === 'number' ? stream.viewersCount : 0,
              game: (stream && stream.game && stream.game.name) || '',
              title: (stream && stream.title) || '',
              startedAt: isFinite(startedAt) ? startedAt : 0,
              nextAt: isFinite(nextAt) ? nextAt : 0,
              nextTitle: (seg && seg.title) || '',
              nextGame: (seg && Array.isArray(seg.categories) && seg.categories[0] && seg.categories[0].name) || ''
            };
          });
          return map;
        });
      },
      drops: function () {
        var auth = currentAuth();
        if (!auth || now() < blockedUntil) return Promise.resolve(0);
        return gql(DROPS_QUERY, {}, true).then(function (data) {
          if (options.progress && auth === currentAuth()) options.progress(data);
          var ids = claimableDrops(data);
          var count = 0;
          var chain = Promise.resolve();
          ids.forEach(function (id) {
            chain = chain.then(function () {
              if (currentAuth() !== auth || !options.canClaim('drops')) return;
              return once('drop:' + id, function () {
                return gql(DROP_CLAIM, { input: { dropInstanceID: id } }, true).then(function (result) {
                  var payload = result && result.claimDropRewards;
                  return !!payload && ['ELIGIBLE_FOR_ALL', 'SUCCESS', 'CLAIMED'].indexOf(payload.status) >= 0;
                });
              }).then(function (success) { if (success) count++; });
            });
          });
          return chain.then(function () { return count; });
        });
      }
    };
  }
  function install(scope) {
    if (scope.__twitchTVAddons) return scope.__twitchTVAddons;
    var document = scope.document;
    var settings = { seven: false, ffz: false, progress: false, bttv: true, autoPoints: true, autoDrops: true, animatedEmotes: true, zeroWidthEmotes: true };
    var state = { version: '1.2.0', channelFromPath: channelFromPath, settings: settings, emotesLoaded: 0, messagesDecorated: 0, pointBonusesClaimed: 0, dropsClaimed: 0, lastError: '' };
    scope.__twitchTVAddons = state;
    if (!document || typeof scope.fetch !== 'function') return state;
    var fetch = scope.fetch.bind(scope);
    var currentChannel = null;
    var generation = 0;
    var emotes = Object.create(null);
    var chat = null;
    var observer = null;
    var renderTimer = null;
    var stopped = false;
    var records = new WeakMap();
    var nextPoints = 0;
    var nextDrops = Date.now() + 15000;
    var nextEmotes = 0;
    var rewardBusy = false;
    function active() { return !stopped && !document.hidden; }
    function watching() { var video = document.querySelector('video'); return active() && !!video && !video.paused && !video.ended && video.readyState >= 2; }
    function enabled() { return settings.bttv || settings.seven || settings.ffz; }
    var service = createService({ progress: function (data) {
      var inventory = data && data.currentUser && data.currentUser.inventory;
      var best = null;
      ((inventory && inventory.dropCampaignsInProgress) || []).forEach(function (campaign) {
        (campaign.timeBasedDrops || []).forEach(function (drop) {
          var s = drop.self, total = drop.requiredMinutesWatched;
          if (!s || s.isClaimed || s.hasPreconditionsMet === false || !total) return;
          var minutes = Number(s.currentMinutesWatched) || 0;
          if (!best || total - minutes < best.remaining) best = { remaining: total - minutes, label: minutes + '/' + total + ' min' };
        });
      });
      state.progress = best ? best.label : 'No active Drop';
    }, fetch: fetch, getAuth: function () { return authFromCookie(document.cookie); },
      getChannel: function () { return currentChannel; }, canClaim: function (kind) { return active() && (kind === 'points' ? settings.autoPoints : settings.autoDrops); }, AbortController: scope.AbortController,
      setTimeout: scope.setTimeout.bind(scope), clearTimeout: scope.clearTimeout.bind(scope) });
    function restore(span) {
      var record = records.get(span);
      if (!record) return;
      if (record.wrapper.parentNode === span) span.removeChild(record.wrapper);
      span.style.fontSize = record.fontSize;
      span.removeAttribute('data-bttv-text-host');
      records.delete(span);
    }
    function renderSpan(span) {
      if (!span.parentNode || span.closest('a,button,input,textarea,[contenteditable="true"],[data-twitch-addon],.r-19fr07j,[data-a-target="chat-message-username"]')) return;
      var record = records.get(span);
      var nodes = Array.prototype.slice.call(span.childNodes);
      if (nodes.some(function (node) { return node.nodeType !== 3 && (!record || node !== record.wrapper); })) { restore(span); return; }
      var text = nodes.filter(function (node) { return node.nodeType === 3; }).map(function (node) { return node.data; }).join('');
      if (record && record.text === text && record.emotes === emotes && record.animatedEmotes === settings.animatedEmotes && record.zeroWidthEmotes === settings.zeroWidthEmotes && record.wrapper.parentNode === span) return;
      var parts = tokenize(text, emotes);
      if (!parts.some(function (part) { return !!part.emote && (settings.animatedEmotes || !part.emote.animated); })) { restore(span); return; }
      var fontSize = record ? record.fontSize : span.style.fontSize;
      var font = record ? record.font : scope.getComputedStyle(span).font;
      var displaySize = record ? record.displaySize : scope.getComputedStyle(span).fontSize;
      var lineHeight = record ? record.lineHeight : scope.getComputedStyle(span).lineHeight;
      restore(span);
      var wrapper = document.createElement('span');
      wrapper.setAttribute('data-twitch-addon', 'bttv'); wrapper.setAttribute('aria-hidden', 'true');
      wrapper.style.font = font; wrapper.style.fontSize = displaySize; wrapper.style.lineHeight = lineHeight;
      var lastEmoteNode = null;
      var pendingSpace = '';
      function flushSpace() {
        if (pendingSpace) {
          wrapper.appendChild(document.createTextNode(pendingSpace));
          pendingSpace = '';
        }
      }
      parts.forEach(function (part) {
        var useEmote = !!part.emote && (settings.animatedEmotes || !part.emote.animated);
        if (!useEmote) {
          if (lastEmoteNode && /^\s+$/.test(part.text)) {
            pendingSpace += part.text;
            return;
          }
          flushSpace();
          lastEmoteNode = null;
          wrapper.appendChild(document.createTextNode(part.text));
          return;
        }
        var image = document.createElement('img');
        image.src = part.emote.url; image.alt = part.text; image.title = (part.emote.provider || 'BetterTTV') + ': ' + part.text;
        image.draggable = false; image.style.height = '1.5em'; image.style.width = 'auto'; image.style.maxWidth = '5em'; image.style.verticalAlign = 'middle';
        if (settings.zeroWidthEmotes && part.emote.zeroWidth && lastEmoteNode) {
          pendingSpace = '';
          if (!lastEmoteNode.hasAttribute('data-twitch-zw')) {
            var stack = document.createElement('span');
            stack.setAttribute('data-twitch-zw', '1');
            stack.style.display = 'inline-grid';
            stack.style.alignItems = 'center';
            stack.style.justifyItems = 'center';
            stack.style.verticalAlign = 'middle';
            lastEmoteNode.style.gridArea = '1 / 1';
            wrapper.replaceChild(stack, lastEmoteNode);
            stack.appendChild(lastEmoteNode);
            lastEmoteNode = stack;
          }
          image.style.gridArea = '1 / 1';
          image.style.pointerEvents = 'none';
          lastEmoteNode.appendChild(image);
          return;
        }
        flushSpace();
        wrapper.appendChild(image);
        lastEmoteNode = image;
      });
      flushSpace();
      records.set(span, { text: text, emotes: emotes, animatedEmotes: settings.animatedEmotes, zeroWidthEmotes: settings.zeroWidthEmotes, wrapper: wrapper, fontSize: fontSize, font: font, displaySize: displaySize, lineHeight: lineHeight });
      span.appendChild(wrapper); span.style.fontSize = '0px'; span.setAttribute('data-bttv-text-host', '');
      state.messagesDecorated++;
    }
    function renderChat() {
      renderTimer = null;
      if (!enabled() || !chat || !active()) return;
      var spans = chat.querySelectorAll('.r-1xq2hnv span,[data-a-target="chat-message-text"]');
      for (var i = 0; i < spans.length; i++) renderSpan(spans[i]);
    }
    function queueRender() { if (!renderTimer) renderTimer = scope.setTimeout(renderChat, 80); }
    function attachChat() {
      var found = document.querySelector('main > aside');
      if (found === chat) return;
      if (observer) observer.disconnect();
      chat = found;
      if (!chat || !scope.MutationObserver) return;
      observer = new scope.MutationObserver(function (changes) {
        var relevant = changes.some(function (change) {
          if (change.target.nodeType === 1 && change.target.closest('[data-twitch-addon]')) return false;
          if (change.target.parentElement && change.target.parentElement.closest('[data-twitch-addon]')) return false;
          if (change.type === 'childList' && change.addedNodes.length && Array.prototype.every.call(change.addedNodes, function (node) { return node.nodeType === 1 && node.hasAttribute('data-twitch-addon'); })) return false;
          return true;
        });
        if (relevant) queueRender();
      });
      observer.observe(chat, { childList: true, characterData: true, subtree: true });
      queueRender();
    }
    function refreshEmotes(login) {
      var ownGeneration = generation;
      var requests = [];
      if (settings.bttv) requests.push(service.emotes(login));
      if (settings.seven) requests.push(service.extra(login, '7TV'));
      if (settings.ffz) requests.push(service.extra(login, 'FrankerFaceZ'));
      Promise.all(requests.map(function (p) { return p.catch(function () { return {}; }); })).then(function (maps) {
        var loaded = Object.assign.apply(Object, [Object.create(null)].concat(maps));
        if (generation !== ownGeneration || !enabled() || stopped) return;
        emotes = loaded; state.emotesLoaded = Object.keys(emotes).length; queueRender();
      }).catch(function () { /* Chat and playback remain usable if the emote service is unavailable. */ });
    }
    function tick() {
      if (!active()) return;
      var now = Date.now();
      var login = channelFromPath(scope.location.pathname);
      if (login !== currentChannel) {
        currentChannel = login; generation++; emotes = Object.create(null); state.emotesLoaded = 0;
        if (chat) Array.prototype.forEach.call(chat.querySelectorAll('[data-bttv-text-host]'), restore);
        nextPoints = now + 5000; nextEmotes = now + 4000;
      }
      attachChat();
      if (enabled() && login && now >= nextEmotes) { nextEmotes = now + 600000; refreshEmotes(login); }
      if (!authFromCookie(document.cookie)) { state.progress = ''; return; }
      if (rewardBusy) return;
      var job = null;
      if (settings.autoPoints && login && watching() && now >= nextPoints) {
        nextPoints = now + 60000;
        job = service.points(login).then(function (count) { state.pointBonusesClaimed += count; });
      } else if ((settings.autoDrops || settings.progress) && now >= nextDrops) {
        nextDrops = now + 120000;
        job = service.drops().then(function (count) { state.dropsClaimed += count; });
      }
      if (job) {
        rewardBusy = true;
        job.then(function () { rewardBusy = false; state.lastError = ''; }, function () { rewardBusy = false; state.lastError = 'Reward request unavailable; it will retry later.'; });
      }
    }
    state.recordings = service.recordings;
    state.liveStatus = function (logins) {
      return service.liveStatus(logins).catch(function () { return {}; });
    };
    state.configure = function (values) {
      var changed = ['bttv','seven','ffz'].some(function (key) { return typeof values[key] === 'boolean' && settings[key] !== values[key]; });
      var renderChanged = ['animatedEmotes', 'zeroWidthEmotes'].some(function (key) { return typeof values[key] === 'boolean' && settings[key] !== values[key]; });
      if (changed) {
        generation++; nextEmotes = 0; emotes = Object.create(null); state.emotesLoaded = 0;
        if (chat) Array.prototype.forEach.call(chat.querySelectorAll('[data-bttv-text-host]'), restore);
      } else if (renderChanged && chat) {
        Array.prototype.forEach.call(chat.querySelectorAll('[data-bttv-text-host]'), restore);
      }
      Object.keys(settings).forEach(function (key) { if (typeof values[key] === 'boolean') settings[key] = values[key]; });
      if (!enabled() && chat) Array.prototype.forEach.call(chat.querySelectorAll('[data-bttv-text-host]'), restore);
      else queueRender();
    };
    var timer = scope.setInterval(function () { try { tick(); } catch (error) { state.lastError = 'An optional enhancement is unavailable.'; } }, 2000);
    state.stop = function () { stopped = true; scope.clearInterval(timer); scope.clearTimeout(renderTimer); if (observer) observer.disconnect(); if (chat) Array.prototype.forEach.call(chat.querySelectorAll('[data-bttv-text-host]'), restore); };
    scope.addEventListener('pagehide', state.stop, { once: true });
    tick();
    return state;
  }
  return { channelFromPath: channelFromPath, authFromCookie: authFromCookie, emoteMap: emoteMap, tokenize: tokenize, claimableDrops: claimableDrops, createService: createService, install: install };
}));
