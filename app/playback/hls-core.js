(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.__twitchHlsCore = factory();
}(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  function absolute(address, base) { return new URL(address, base).href; }
  function attributes(line) {
    var result = {};
    var expression = /([A-Z0-9-]+)=(?:"([^"]*)"|([^,]*))(?:,|$)/g;
    var match;
    while ((match = expression.exec(line))) result[match[1]] = match[2] === undefined ? match[3] : match[2];
    return result;
  }
  function absoluteTag(line, base) {
    return line.replace(/URI="([^"]+)"/g, function (_, address) { return 'URI="' + absolute(address, base) + '"'; });
  }
  function parseMaster(text, base) {
    var lines = text.split(/\r?\n/);
    var result = [];
    var pending = null;
    lines.forEach(function (line) {
      if (line.indexOf('#EXT-X-STREAM-INF:') === 0) pending = attributes(line.slice(18));
      else if (pending && line && line[0] !== '#') {
        var resolution = (pending.RESOLUTION || '0x0').split('x');
        result.push({ url: absolute(line.trim(), base), width: Number(resolution[0]), height: Number(resolution[1]),
          bandwidth: Number(pending.BANDWIDTH) || 0, codecs: pending.CODECS || '', name: pending.VIDEO || '' });
        pending = null;
      }
    });
    return result;
  }
  function parseMedia(text, base) {
    var result = { segments: [], sequence: 0, target: 6, version: 3, discontinuitySequence: 0, ended: false };
    var duration = null;
    var name = '';
    var time = NaN;
    var discontinuity = false;
    var map = '';
    var key = '';
    var range = '';
    var cue = false;
    var intervals = [];
    text.split(/\r?\n/).forEach(function (line) {
      if (line.indexOf('#EXT-X-MEDIA-SEQUENCE:') === 0) result.sequence = Number(line.slice(22));
      else if (line.indexOf('#EXT-X-TARGETDURATION:') === 0) result.target = Number(line.slice(22));
      else if (line.indexOf('#EXT-X-DISCONTINUITY-SEQUENCE:') === 0) result.discontinuitySequence = Number(line.slice(30));
      else if (line.indexOf('#EXT-X-VERSION:') === 0) result.version = Number(line.slice(15));
      else if (line.indexOf('#EXT-X-PROGRAM-DATE-TIME:') === 0) time = Date.parse(line.slice(25));
      else if (line.indexOf('#EXT-X-DATERANGE:') === 0) {
        var values = attributes(line.slice(17));
        if (values.CLASS === 'twitch-stitched-ad') {
          var start = Date.parse(values['START-DATE']);
          var end = Date.parse(values['END-DATE']);
          if (!isFinite(end)) end = start + Number(values.DURATION || values['PLANNED-DURATION'] || 600) * 1000;
          if (isFinite(start) && isFinite(end)) intervals.push({ start: start, end: end });
        }
      } else if (/^#EXT-X-(?:CUE-OUT|SCTE35-OUT)(?::|$)/.test(line)) cue = true;
      else if (/^#EXT-X-(?:CUE-IN|SCTE35-IN)(?::|$)/.test(line)) cue = false;
      else if (line === '#EXT-X-DISCONTINUITY') discontinuity = true;
      else if (line.indexOf('#EXT-X-MAP:') === 0) map = absoluteTag(line, base);
      else if (line.indexOf('#EXT-X-KEY:') === 0) key = absoluteTag(line, base);
      else if (line.indexOf('#EXT-X-BYTERANGE:') === 0) range = line;
      else if (line === '#EXT-X-ENDLIST') result.ended = true;
      else if (line.indexOf('#EXTINF:') === 0) {
        var comma = line.indexOf(',');
        duration = parseFloat(line.slice(8));
        name = comma < 0 ? '' : line.slice(comma + 1).trim();
      } else if (duration !== null && line && line[0] !== '#') {
        result.segments.push({ uri: absolute(line.trim(), base), duration: duration, start: time,
          sourceSequence: result.sequence + result.segments.length,
          ad: cue || (name !== '' && name !== 'live'), discontinuity: discontinuity, map: map, key: key, range: range });
        if (isFinite(time)) time += duration * 1000;
        duration = null;
        discontinuity = false;
        range = '';
      }
    });
    result.segments.forEach(function (segment) {
      if (isFinite(segment.start)) intervals.forEach(function (interval) {
        if (segment.start < interval.end - 50 && segment.start + segment.duration * 1000 > interval.start + 50) segment.ad = true;
      });
    });
    return result;
  }
  function tailIsAd(playlist) {
    var segments = playlist.segments;
    return segments.length > 0 && segments[segments.length - 1].ad;
  }
  function lastCleanRun(segments) {
    var lastAd = -1;
    segments.forEach(function (segment, index) { if (segment.ad) lastAd = index; });
    return segments.slice(lastAd + 1);
  }

  function Timeline() {
    this.history = [];
    this.mode = 'normal';
    this.started = false;
    this.changed = false;
    this.nextSequence = 0;
    this.discontinuities = 0;
    this.pendingSwitch = false;
  }
  Timeline.prototype.update = function (playlist, mode) {
    var available = lastCleanRun(playlist.segments);
    if (!available.length) throw new Error('No clean live segments are available yet.');
    if (!this.started) {
      this.nextSequence = available[0].sourceSequence;
      this.discontinuities = playlist.discontinuitySequence;
      this.started = true;
    }
    if (mode !== this.mode) { this.pendingSwitch = true; this.changed = true; }
    var self = this;
    var appended = 0;
    available.forEach(function (segment) {
      var last = self.history[self.history.length - 1];
      if (last) {
        if (isFinite(last.start) && isFinite(segment.start)) {
          if (segment.start < last.start + last.duration * 1000 - 100) return;
        } else {
          if (self.history.some(function (old) { return old.uri === segment.uri; })) return;
          // Without timestamps, retain source sequence ordering within each rendition.
          if (last.mode === mode && segment.sourceSequence <= last.sourceSequence) return;
          if (last.mode !== mode && available.indexOf(segment) < available.length - 2) return;
        }
      }
      var copy = {};
      Object.keys(segment).forEach(function (key) { copy[key] = segment[key]; });
      copy.mode = mode;
      copy.sequence = self.nextSequence++;
      copy.discontinuity = !!(segment.discontinuity || self.pendingSwitch ||
        (last && isFinite(last.start) && isFinite(segment.start) && segment.start - last.start - last.duration * 1000 > 250));
      self.pendingSwitch = false;
      self.history.push(copy);
      appended++;
    });
    this.mode = mode;
    while (this.history.length > 12) {
      var removed = this.history.shift();
      if (removed.discontinuity) this.discontinuities++;
    }
    if (!this.history.length) throw new Error('Waiting for clean live segments.');
    return { text: this.render(playlist), appended: appended };
  };
  Timeline.prototype.render = function (playlist) {
    var target = Math.max(playlist.target || 6, Math.ceil(Math.max.apply(null, this.history.map(function (segment) { return segment.duration; }))));
    var lines = ['#EXTM3U', '#EXT-X-VERSION:' + Math.max(playlist.version || 3, 6), '#EXT-X-TARGETDURATION:' + target,
      '#EXT-X-MEDIA-SEQUENCE:' + this.history[0].sequence, '#EXT-X-DISCONTINUITY-SEQUENCE:' + this.discontinuities];
    var map = '';
    var key = '';
    this.history.forEach(function (segment) {
      if (segment.discontinuity) lines.push('#EXT-X-DISCONTINUITY');
      if (segment.key !== key) { lines.push(segment.key || '#EXT-X-KEY:METHOD=NONE'); key = segment.key; }
      if (segment.map && (segment.map !== map || segment.discontinuity)) { lines.push(segment.map); map = segment.map; }
      if (isFinite(segment.start)) lines.push('#EXT-X-PROGRAM-DATE-TIME:' + new Date(segment.start).toISOString());
      lines.push('#EXTINF:' + segment.duration.toFixed(6) + ',live');
      if (segment.range) lines.push(segment.range);
      lines.push(segment.uri);
    });
    if (playlist.ended) lines.push('#EXT-X-ENDLIST');
    return lines.join('\n') + '\n';
  };
  function selectBackup(variants, normal) {
    var audioOnly = normal.name === 'audio_only';
    var candidates = variants.filter(function (variant) { return audioOnly ? variant.name === 'audio_only' : variant.height > 0; });
    if (!candidates.length) throw new Error('No compatible alternate stream quality is available.');
    candidates.sort(function (a, b) { return b.bandwidth - a.bandwidth; });
    var matching = candidates.filter(function (variant) { return normal.height === 0 || variant.height <= normal.height; });
    return matching[0] || candidates[candidates.length - 1];
  }
  return { attributes: attributes, parseMaster: parseMaster, parseMedia: parseMedia, tailIsAd: tailIsAd,
    lastCleanRun: lastCleanRun, Timeline: Timeline, selectBackup: selectBackup };
}));
