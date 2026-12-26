/* Alternate live playback method adapted from zixload/Twitch-Alt-Player,
 * modules/twitch.js. Copyright 2016-2023 Alexander Choporov (CoolCmd);
 * Copyright 2026 zix (modifications). BSD-3-Clause; see THIRD_PARTY_NOTICES.txt.
 */
(function (root, factory) {
  'use strict';
  var commonJS = typeof module === 'object' && module.exports;
  var adapter = factory(commonJS ? require('../playback/hls-core.js') : root.__twitchHlsCore);
  if (commonJS) module.exports = adapter;
  else if (root && root.location && root.location.hostname === 'lg.tv.twitch.tv') adapter.install(root);
}(typeof window !== 'undefined' ? window : null, function (hls) {
  'use strict';
  var GQL = 'https://gql.twitch.tv/gql';
  var QUERY = 'query AltTVLiveToken($login: String!) { streamPlaybackAccessToken(channelName: $login, params: {disableHTTPS: false, playerType: "picture-by-picture", platform: "web", playerBackend: "mediaplayer"}) { value signature } }';
  function liveChannel(address) {
    var match = /^https:\/\/usher\.ttvnw\.net\/api\/channel\/hls\/([a-zA-Z0-9_]+)\.m3u8(?:[?#]|$)/i.exec(String(address));
    return match ? match[1].toLowerCase() : null;
  }
  function rewriteURL(address, token) {
    if (!liveChannel(address)) return String(address);
    if (!token || !token.value || !token.signature) throw new Error('Alternate live playback token is missing.');
    var url = new URL(address);
    var values = { token: token.value, sig: token.signature, player_type: 'picture-by-picture', player_backend: 'mediaplayer',
      platform: 'web', supported_codecs: 'h264', allow_source: 'true', allow_audio_only: 'true', playlist_include_framerate: 'true',
      reassignments_supported: 'true', fast_bread: 'true', transcode_mode: 'cbr_v1', cdm: 'wv' };
    Object.keys(values).forEach(function (key) { url.searchParams.set(key, values[key]); });
    url.searchParams.delete('play_session_id');
    return url.href;
  }
  function install(scope) {
    if (scope.__twitchAltPlayer) return scope.__twitchAltPlayer;
    var originalFetch = scope.fetch;
    var authorization = '';
    var cached = null;
    var media = Object.create(null);
    var sessions = [];
    var state = {
      version: '1.2.0', enabled: true, mode: 'normal', tokenRequests: 0, playlistRequests: 0, normalRequests: 0,
      adBreaks: 0, returnsToNormal: 0, normalHeight: 0, alternateHeight: 0, lastError: '', events: [],
      shouldHandle: null, muteFallback: false, adMuted: false,
      disable: function () { state.enabled = false; cached = null; },
      enable: function () { state.enabled = true; }
    };
    function handling(channel) {
      return state.enabled && (!state.shouldHandle || state.shouldHandle(channel));
    }
    scope.__twitchAltPlayer = state;
    if (!hls || typeof originalFetch !== 'function') { state.lastError = 'Playback adapter dependencies are unavailable.'; return state; }

    function changeMode(mode) {
      if (state.mode === mode) return;
      state.mode = mode;
      if (mode === 'alternate') state.adBreaks++;
      else state.returnsToNormal++;
      state.events.push({ time: Date.now(), mode: mode });
      if (state.events.length > 12) state.events.shift();
    }
    function captureAuthorization(address, headers) {
      if (!/^https:\/\/gql\.twitch\.tv\/gql(?:[?#]|$)/i.test(String(address)) || !headers) return;
      var value = '';
      if (typeof headers.get === 'function') value = headers.get('Authorization') || '';
      else if (Array.isArray(headers)) headers.forEach(function (pair) { if (String(pair[0]).toLowerCase() === 'authorization') value = pair[1]; });
      else Object.keys(headers).forEach(function (key) { if (key.toLowerCase() === 'authorization') value = headers[key]; });
      if (value !== authorization) { authorization = value; cached = null; sessions.forEach(function (session) { session.backup = null; }); }
    }
    function getToken(channel) {
      if (cached && cached.channel === channel && cached.until > Date.now()) return cached.promise;
      state.tokenRequests++;
      var headers = { 'Client-ID': 'kimne78kx3ncx6brgo4mv6wki5h1ko', 'Content-Type': 'text/plain;charset=UTF-8' };
      if (authorization) headers.Authorization = authorization;
      var controller = scope.AbortController ? new scope.AbortController() : null;
      var timer;
      var timeout = new Promise(function (_, reject) {
        timer = scope.setTimeout(function () { if (controller) controller.abort(); reject(new Error('Alternate playback token request timed out.')); }, 10000);
      });
      var request = originalFetch.call(scope, GQL, { method: 'POST', headers: headers, credentials: 'omit',
        body: JSON.stringify({ operationName: 'AltTVLiveToken', query: QUERY, variables: { login: channel } }),
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        if (!response.ok) throw new Error('Twitch token request failed (HTTP ' + response.status + ').');
        return response.json();
      }).then(function (response) {
        var token = response.data && response.data.streamPlaybackAccessToken;
        if ((response.errors && response.errors.length) || !token || !token.value || !token.signature) throw new Error('Twitch refused alternate live playback.');
        return token;
      });
      var entry = { channel: channel, until: Date.now() + 30000 };
      entry.promise = Promise.race([request, timeout]).then(function (token) { scope.clearTimeout(timer); return token; }, function (error) {
        scope.clearTimeout(timer); if (cached === entry) cached = null; throw error;
      });
      cached = entry;
      return entry.promise;
    }
    function requestText(address, signal) {
      var controller = scope.AbortController ? new scope.AbortController() : null;
      var timer;
      function cancel() { if (controller) controller.abort(); }
      function cleanup() {
        scope.clearTimeout(timer);
        if (signal && controller) signal.removeEventListener('abort', cancel);
      }
      if (signal && controller) {
        if (signal.aborted) cancel();
        else signal.addEventListener('abort', cancel);
      }
      var deadline = new Promise(function (_, reject) {
        timer = scope.setTimeout(function () {
          reject(new Error('Live playlist timed out.'));
          cancel();
        }, 4000);
      });
      var request = fetchText(address, controller ? controller.signal : signal);
      return Promise.race([request, deadline]).then(function (text) {
        cleanup(); return text;
      }, function (error) { cleanup(); throw error; });
    }
    function fetchText(address, signal) {
      return originalFetch.call(scope, address, { credentials: 'omit', signal: signal }).then(function (response) {
        if (!response.ok) throw new Error('Live playlist request failed (HTTP ' + response.status + ').');
        return response.text();
      });
    }
    function backupVariants(session) {
      var entry = session.backup;
      if (!entry) { entry = { until: 0, variants: null, refreshing: null }; session.backup = entry; }
      if (entry.until < Date.now() && !entry.refreshing) {
        entry.refreshing = getToken(session.channel).then(function (token) {
          return requestText(rewriteURL(session.url, token));
        }).then(function (text) {
          var variants = hls.parseMaster(text, session.url);
          if (!variants.length) throw new Error('The alternate stream has no available qualities.');
          entry.variants = variants;
          entry.until = Date.now() + 45000;
          entry.refreshing = null;
          return variants;
        }).catch(function (error) {
          entry.refreshing = null;
          entry.until = Date.now() + 5000;
          throw error;
        });
        // Refresh a usable standby session without holding up a playing stream.
        entry.refreshing.catch(function () {});
      }
      return entry.variants ? Promise.resolve(entry.variants) : (entry.refreshing || Promise.reject(new Error('Waiting for the alternate stream.')));
    }
    function getBackup(session, variant, signal) {
      return backupVariants(session).then(function (variants) {
        var selected = hls.selectBackup(variants, variant);
        state.alternateHeight = selected.height;
        // A previous poll can predate the first segment of a break.
        return requestText(selected.url, signal).then(function (text) {
          var parsed = hls.parseMedia(text, selected.url);
          if (parsed.ended || hls.tailIsAd(parsed) || !parsed.segments.length) throw new Error('The alternate stream has no clean live segments yet.');
          return parsed;
        });
      });
    }
    state.secondary = function (login, targetHeight) {
      if (!/^[a-zA-Z0-9_]{1,25}$/.test(login)) return Promise.reject(new Error('Invalid channel'));
      var desired = Number(targetHeight) || 480;
      return getToken(login).then(function (token) {
        var url = rewriteURL('https://usher.ttvnw.net/api/channel/hls/' + login + '.m3u8', token);
        return requestText(url).then(function (text) {
          var variants = hls.parseMaster(text, url).filter(function (v) { return v.height && /^https:\/\//.test(v.url); });
          variants.sort(function (a,b) { return Math.abs(a.height - desired) - Math.abs(b.height - desired); });
          if (!variants.length) throw new Error('No secondary video');
          return variants[0].url;
        });
      });
    };
    function registerMaster(address, text) {
      var channel = liveChannel(address);
      var variants = hls.parseMaster(text, address);
      if (!channel || !variants.length) return;
      var session = { channel: channel, url: address, backup: null };
      sessions.push(session);
      variants.forEach(function (variant) { media[variant.url] = { session: session, variant: variant, timeline: new hls.Timeline() }; });
      while (sessions.length > 4) {
        var removed = sessions.shift();
        Object.keys(media).forEach(function (key) { if (media[key].session === removed) delete media[key]; });
      }
      state.normalHeight = Math.max.apply(null, variants.map(function (variant) { return variant.height; }));
      if (handling(channel)) backupVariants(session).catch(function () {});
      var choice = state.quality && state.quality(channel);
      if (!choice || choice === 'Auto') return text;
      var video = variants.filter(function (v) { return v.height; }).sort(function (a,b) { return b.height - a.height || b.bandwidth - a.bandwidth; });
      var selected = choice === 'Audio only'
        ? variants.find(function (v) { return v.name === 'audio_only' || v.height === 0; }) || video[video.length - 1]
        : !video.length ? null
        : choice === 'Source' ? video.find(function (v) { return v.name === 'chunked'; }) || video[0]
        : video.find(function (v) { return v.height <= parseInt(choice, 10); }) || video[video.length - 1];
      if (!selected) return text;
      var index = -1, skip = false;
      return text.split(/\r?\n/).filter(function (line) {
        if (line.indexOf('#EXT-X-STREAM-INF:') === 0) { skip = variants[++index] !== selected; return !skip; }
        if (skip && line && line[0] !== '#') { skip = false; return false; }
        return true;
      }).join('\n');
    }
    // Twitch can abandon its media requests completely after a failed handoff.
    // Keep the signed address private and probe only while the same channel is active.
    var interrupted = null;
    state.failedHandoff = function (channel) {
      return !!(interrupted && !interrupted.watchOnly && interrupted.channel === channel);
    };
    state.checkRecovery = function (channel, resume, stalled) {
      var job = interrupted;
      if (!job) return;
      if (job.channel !== channel || !handling(channel)) { interrupted = null; return; }
      if ((job.watchOnly && !stalled) || job.busy || Date.now() < job.next) return;
      job.busy = true;
      requestText(job.url).then(function (text) {
        var list = hls.parseMedia(text, job.url);
        if (!list.segments.length) throw new Error('Empty recovery playlist');
        job.errors = 0;
        return !list.ended && !hls.tailIsAd(list);
      }).catch(function () { return ++job.errors >= 3; }).then(function (ready) {
        job.busy = false;
        job.next = Date.now() + 4000;
        if (ready && interrupted === job && handling(channel) && resume()) interrupted = null;
      });
    };
    function retryBackup(entry, signal, error) {
      var session = entry.session;
      if ((signal && signal.aborted) || !session.backup || !session.backup.variants ||
          session.retryAfter > Date.now()) throw error;
      session.retryAfter = Date.now() + 15000;
      session.backup = null;
      if (cached && cached.channel === session.channel) cached = null;
      return getBackup(session, entry.variant, signal);
    }
    function processMedia(entry, text, signal, standby) {
      var normal = hls.parseMedia(text, entry.variant.url);
      if (!normal.segments.length) throw new Error('Twitch returned an empty live playlist.');
      state.normalRequests++;
      state.normalHeight = entry.variant.height;
      state.bandwidth = entry.variant.bandwidth;
      if (!handling(entry.session.channel)) {
        state.adMuted = false;
        changeMode('normal');
        return Promise.resolve(text);
      }
      if (hls.tailIsAd(normal)) {
        function applyAlternate(alternate) {
          if (signal && signal.aborted) throw new Error('Playback cancelled');
          state.adMuted = false;
          var result = entry.timeline.update(alternate, 'alternate');
          if (result.appended) {
            entry.staleSince = 0;
            // Some decoders stop polling without reporting a network error.
            interrupted = { channel: entry.session.channel, url: entry.variant.url,
              next: Date.now() + 12000, errors: 0, watchOnly: true };
          } else {
            if (!entry.staleSince) entry.staleSince = Date.now();
            if (Date.now() - entry.staleSince >= 8000) throw new Error('Alternate playlist stopped advancing.');
          }
          state.playlistRequests++;
          changeMode('alternate');
          return result.text;
        }
        return (standby || getBackup(entry.session, entry.variant, signal)).then(applyAlternate)
        .catch(function (error) {
          return retryBackup(entry, signal, error).then(applyAlternate);
        }).catch(function (error) {
          if (signal && signal.aborted) throw error;
          if (!state.muteFallback) {
            if (!interrupted || interrupted.watchOnly || interrupted.channel !== entry.session.channel)
              interrupted = { channel: entry.session.channel, url: entry.variant.url, next: Date.now() + 4000, errors: 0 };
            throw error;
          }
          interrupted = null;
          state.lastError = error.message || 'Alternate stream unavailable; muted during ad.';
          state.adMuted = true;
          changeMode('ad-muted');
          return text;
        });
      }
      state.adMuted = false;
      interrupted = null;
      entry.staleSince = 0;
      var result = entry.timeline.update(normal, 'normal');
      changeMode('normal');
      var includesAds = normal.segments.some(function (segment) { return segment.ad; });
      return Promise.resolve(entry.timeline.changed || includesAds ? result.text : text);
    }
    function fetchManifest(address, options) {
      var entry = media[address];
      // Fetch both live playlists in parallel, so an ad does not add serial network round trips.
      var standby = entry && handling(entry.session.channel) ? getBackup(entry.session, entry.variant, options && options.signal) : null;
      if (standby) standby.catch(function () {});
      return originalFetch.call(scope, address, options).then(function (response) {
        if (!response.ok) return response;
        return response.clone().text().then(function (text) {
          var master = liveChannel(address);
          var filtered = master && registerMaster(address, text);
          var entry = media[address];
          if (!entry && !filtered) return response;
          return (master ? Promise.resolve(filtered) : processMedia(entry, text, options && options.signal, standby)).then(function (processed) {
            state.lastError = '';
            if (processed === text) return response;
            var headers = new scope.Headers(response.headers);
            headers.delete('content-length'); headers.delete('content-encoding');
            var amended = new scope.Response(processed, { status: response.status, statusText: response.statusText, headers: headers });
            Object.defineProperty(amended, 'url', { value: response.url || address });
            return amended;
          });
        });
      }).catch(function (error) { state.lastError = error.message || 'Live playback failed.'; throw error; });
    }
    function targeted(address) { return !!(liveChannel(address) || media[address]); }
    scope.fetch = function (input, init) {
      var address = typeof input === 'string' ? input : (input && input.url) || String(input);
      captureAuthorization(address, init && init.headers || input && input.headers);
      if (!state.enabled || !targeted(address)) return originalFetch.apply(scope, arguments);
      var options = init;
      if (scope.Request && input instanceof scope.Request) {
        var request = new scope.Request(input, init);
        options = { method: request.method, headers: request.headers, credentials: request.credentials, signal: request.signal,
          cache: request.cache, redirect: request.redirect, referrer: request.referrer };
      }
      return fetchManifest(address, options);
    };

    if (scope.XMLHttpRequest) {
      var prototype = scope.XMLHttpRequest.prototype;
      var originalOpen = prototype.open;
      var originalSend = prototype.send;
      var originalAbort = prototype.abort;
      var originalHeader = prototype.setRequestHeader;
      var virtualProperties = ['readyState', 'status', 'statusText', 'responseURL', 'response', 'responseText', 'getResponseHeader', 'getAllResponseHeaders'];
      function emit(xhr, name, length) { xhr.dispatchEvent(new scope.ProgressEvent(name, { loaded: length || 0, total: length || 0, lengthComputable: !!length })); }
      function cancel(xhr, notify) {
        if (!xhr.__altPending) return;
        xhr.__altPending = false;
        if (xhr.__altController) xhr.__altController.abort();
        scope.clearTimeout(xhr.__altTimer);
        if (notify) { emit(xhr, 'abort'); emit(xhr, 'loadend'); }
      }
      prototype.open = function () {
        cancel(this, false);
        this.__altGeneration = (this.__altGeneration || 0) + 1;
        if (this.__altVirtual) { var xhr = this; virtualProperties.forEach(function (key) { delete xhr[key]; }); this.__altVirtual = false; }
        this.__altOpen = Array.prototype.slice.call(arguments);
        this.__altHeaders = [];
        return originalOpen.apply(this, arguments);
      };
      prototype.setRequestHeader = function (name, value) {
        if (this.__altHeaders) this.__altHeaders.push([name, value]);
        return originalHeader.apply(this, arguments);
      };
      prototype.abort = function () {
        this.__altGeneration = (this.__altGeneration || 0) + 1;
        cancel(this, true);
        return originalAbort.apply(this, arguments);
      };
      prototype.send = function () {
        var xhr = this;
        var open = xhr.__altOpen;
        var address = open && String(open[1]);
        if (!state.enabled || !address || !targeted(address)) {
          if (open) captureAuthorization(address, xhr.__altHeaders);
          return originalSend.apply(xhr, arguments);
        }
        if (open[2] === false) throw new Error('Synchronous live playlist requests are unsupported.');
        var generation = xhr.__altGeneration;
        xhr.__altPending = true;
        var controller = scope.AbortController ? new scope.AbortController() : null;
        xhr.__altController = controller;
        var timedOut = false;
        var deadline;
        var timeout = new Promise(function (_, reject) {
          deadline = scope.setTimeout(function () { timedOut = true; if (controller) controller.abort(); reject(new Error('Live playlist request timed out.')); }, xhr.timeout || 20000);
          xhr.__altTimer = deadline;
        });
        emit(xhr, 'loadstart');
        var options = { method: open[0], headers: xhr.__altHeaders, credentials: xhr.withCredentials ? 'include' : 'omit', signal: controller ? controller.signal : undefined };
        var operation = fetchManifest(address, options).then(function (response) {
          return response.text().then(function (text) { return { response: response, text: text }; });
        });
        Promise.race([operation, timeout]).then(function (result) {
          if (xhr.__altGeneration !== generation || !xhr.__altPending) return;
          scope.clearTimeout(deadline); xhr.__altPending = false;
          var response = result.response;
          var value = result.text;
          if (xhr.responseType === 'arraybuffer') value = new scope.TextEncoder().encode(value).buffer;
          else if (xhr.responseType === 'json') value = JSON.parse(value);
          var properties = { readyState: 4, status: response.status, statusText: response.statusText, responseURL: address,
            response: value, responseText: result.text,
            getResponseHeader: function (key) { return response.headers.get(key); },
            getAllResponseHeaders: function () { var values = []; response.headers.forEach(function (value, key) { values.push(key + ': ' + value); }); return values.join('\r\n'); } };
          Object.keys(properties).forEach(function (key) { Object.defineProperty(xhr, key, { configurable: true, value: properties[key] }); });
          xhr.__altVirtual = true;
          emit(xhr, 'readystatechange');
          if (xhr.__altGeneration !== generation) return;
          emit(xhr, 'progress', result.text.length); emit(xhr, 'load', result.text.length); emit(xhr, 'loadend', result.text.length);
        }).catch(function (error) {
          if (xhr.__altGeneration !== generation || !xhr.__altPending) return;
          scope.clearTimeout(deadline); xhr.__altPending = false;
          state.lastError = error.message || 'Live playback failed.';
          originalAbort.call(xhr);
          emit(xhr, timedOut ? 'timeout' : 'error'); emit(xhr, 'loadend');
        });
      };
    }
    return state;
  }
  return { liveChannel: liveChannel, rewriteURL: rewriteURL, install: install };
}));
