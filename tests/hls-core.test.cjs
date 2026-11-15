const test = require('node:test');
const assert = require('node:assert/strict');
const hls = require('../app/playback/hls-core.js');
const base = 'https://video.test/normal/index.m3u8';
const epoch = Date.parse('2026-11-15T12:00:00Z');
function playlist(sequence, names, prefix = 'normal', extra = '') {
  return '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:' + sequence + '\n' + extra + names.map((name, index) =>
    '#EXT-X-PROGRAM-DATE-TIME:' + new Date(epoch + (sequence + index) * 4000).toISOString() + '\n#EXTINF:4,' + name + '\n' + prefix + '-' + (sequence + index) + '.ts\n').join('');
}
module.exports = { playlist };
test('master retains every normal quality and resolves relative URLs', () => {
  const text = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=7000000,RESOLUTION=1920x1080,CODECS="avc1.64002A,mp4a.40.2",VIDEO="chunked"\n1080.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=600000,RESOLUTION=640x360,VIDEO="360p30"\n360.m3u8\n';
  const variants = hls.parseMaster(text, 'https://video.test/master.m3u8');
  assert.deepEqual(variants.map(x => x.height), [1080, 360]);
  assert.equal(variants[0].url, 'https://video.test/1080.m3u8');
  assert.equal(variants[0].codecs, 'avc1.64002A,mp4a.40.2');
});
test('segment titles, SCTE cues and date ranges identify actual ad segments', () => {
  const parsed = hls.parseMedia(playlist(100, ['live', 'stitched-ad', 'live']), base);
  assert.deepEqual(parsed.segments.map(x => x.ad), [false, true, false]);
  assert.equal(hls.tailIsAd(parsed), false);
  const start = new Date(epoch + 404000).toISOString();
  const date = '#EXT-X-DATERANGE:ID="ad",CLASS="twitch-stitched-ad",START-DATE="' + start + '",DURATION=4\n';
  assert.deepEqual(hls.parseMedia(playlist(100, ['live', 'live', 'live'], 'normal', date), base).segments.map(x => x.ad), [false, true, false]);
  const cue = playlist(100, ['live', 'live']).replace('#EXTINF:4,live', '#EXT-X-CUE-OUT:4\n#EXTINF:4,live').replace('normal-100.ts\n', 'normal-100.ts\n#EXT-X-CUE-IN\n');
  assert.deepEqual(hls.parseMedia(cue, base).segments.map(x => x.ad), [true, false]);
});
test('old and future ad metadata cannot keep the player on alternate playback', () => {
  const old = '#EXT-X-DATERANGE:ID="old",CLASS="twitch-stitched-ad",START-DATE="2025-01-01T00:00:00Z",DURATION=60\n';
  const future = '#EXT-X-DATERANGE:ID="future",CLASS="twitch-stitched-ad",START-DATE="2027-01-01T00:00:00Z",DURATION=60\n';
  assert.equal(hls.tailIsAd(hls.parseMedia(playlist(100, ['live', 'live'], 'normal', old + future), base)), false);
});
test('normal -> alternate -> normal has continuous sequence numbers and decoder discontinuities', () => {
  const timeline = new hls.Timeline();
  timeline.update(hls.parseMedia(playlist(100, ['live', 'live', 'live']), base), 'normal');
  timeline.update(hls.parseMedia(playlist(102, ['live', 'live', 'live'], 'backup'), base), 'alternate');
  const result = timeline.update(hls.parseMedia(playlist(104, ['stitched-ad', 'live', 'live']), base), 'normal');
  assert.deepEqual(timeline.history.map(x => x.sequence), [100,101,102,103,104,105,106]);
  assert.deepEqual(timeline.history.map(x => x.mode), ['normal','normal','normal','alternate','alternate','normal','normal']);
  assert.equal((result.text.match(/^#EXT-X-DISCONTINUITY$/gm)||[]).length, 2);
  assert.equal(result.text.includes('stitched-ad'), false);
  assert.equal(result.text.includes('normal-104.ts'), false);
  assert.equal(timeline.history.filter(x => x.sourceSequence === 104).length, 1);
});
test('repeated refreshes and a delayed backup cannot replay previously emitted segments', () => {
  const timeline = new hls.Timeline();
  const normal = hls.parseMedia(playlist(100, ['live','live','live']), base);
  timeline.update(normal, 'normal'); timeline.update(normal, 'normal');
  assert.equal(timeline.history.length, 3);
  assert.equal(timeline.update(hls.parseMedia(playlist(99, ['live','live','live'], 'backup'), base), 'alternate').appended, 0);
  timeline.update(hls.parseMedia(playlist(101, ['live','live','live'], 'backup'), base), 'alternate');
  assert.equal(timeline.history.length, 4);
  assert.equal(timeline.history[3].discontinuity, true);
});
test('fMP4 init maps and key URLs are absolute and re-emitted across transitions', () => {
  const timeline = new hls.Timeline();
  const extra = '#EXT-X-MAP:URI="init.mp4"\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n';
  timeline.update(hls.parseMedia(playlist(100,['live'],'normal',extra), base), 'normal');
  const result = timeline.update(hls.parseMedia(playlist(101,['live'],'backup',extra), 'https://video.test/backup/index.m3u8'), 'alternate');
  assert.match(result.text, /URI="https:\/\/video.test\/normal\/init.mp4"/);
  assert.match(result.text, /URI="https:\/\/video.test\/backup\/init.mp4"/);
  assert.match(result.text, /URI="https:\/\/video.test\/backup\/key.bin"/);
});
test('timeline history stays bounded and preserves the discontinuity counter', () => {
  const timeline = new hls.Timeline();
  for (let n=100;n<125;n++) timeline.update(hls.parseMedia(playlist(n,['live'], n<110?'normal':'backup'),base),n<110?'normal':'alternate');
  assert.equal(timeline.history.length,12);
  assert.equal(timeline.discontinuities,1);
});
test('backup selection cannot force a lower normal quality or select video for audio-only playback', () => {
  const variants = [{height:360,bandwidth:600000,name:'360p30'},{height:160,bandwidth:200000,name:'160p30'}];
  const normal = {height:1080,name:'chunked'};
  assert.equal(hls.selectBackup(variants,normal).height,360);
  assert.equal(normal.height,1080);
  assert.throws(()=>hls.selectBackup(variants,{height:0,name:'audio_only'}),/compatible/);
});
