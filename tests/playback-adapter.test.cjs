const test = require('node:test');
const assert = require('node:assert/strict');
const adapter = require('../app/webOSUserScripts/userScript.js');
const endpoint = 'https://gql.twitch.tv/gql';
const live = 'https://usher.ttvnw.net/api/channel/hls/twitch.m3u8?token=original&sig=old&player_type=pulsar&supported_codecs=h265';
const normalURL = 'https://video.test/normal.m3u8';
const backupURL = 'https://video.test/backup.m3u8';
const token = { value: '{"channel":"twitch","test":"x+y$1"}', signature: 'alternate-signature' };
const flush = () => new Promise(resolve => setImmediate(resolve));
const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=7000000,RESOLUTION=1920x1080,CODECS="avc1.64002A,mp4a.40.2",VIDEO="chunked"\n'+normalURL+'\n';
const backupMaster = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=600000,RESOLUTION=640x360,CODECS="avc1.4D401F,mp4a.40.2",VIDEO="360p30"\n'+backupURL+'\n';
function playlist(sequence, ad=false, prefix='normal') {
  return '#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:'+sequence+'\n'+[0,1,2].map(n=>
    '#EXT-X-PROGRAM-DATE-TIME:'+new Date(Date.UTC(2026,10,15,12)+(sequence+n)*4000).toISOString()+'\n#EXTINF:4,'+(ad?'stitched-ad':'live')+'\n'+prefix+'-'+(sequence+n)+'.ts\n').join('');
}
function environment() {
  const calls=[];
  const controls={sequence:100,ad:false,rejectToken:false,delayToken:false,releaseToken:null};
  function XHR(){this.responseType='';this.timeout=0;this.withCredentials=false;this.events=[];this.sent=false;}
  XHR.prototype.open=function(){this.openArgs=[...arguments];this.headers=[];this.responseType='';this.timeout=0;this.withCredentials=false;};
  XHR.prototype.send=function(){this.sent=true;this.sendArgs=[...arguments];};
  XHR.prototype.abort=function(){this.aborted=true;};
  XHR.prototype.setRequestHeader=function(name,value){this.headers.push([name,value]);};
  XHR.prototype.dispatchEvent=function(event){this.events.push(event.type);this['on'+event.type]?.call(this,event);};
  const scope={Request,Response,Headers,TextEncoder,AbortController,setTimeout,clearTimeout,XMLHttpRequest:XHR,
    ProgressEvent:class{constructor(type,values){this.type=type;Object.assign(this,values);}},
    fetch:async function(input,options){
      const address=typeof input==='string'?input:input.url;calls.push([input,options]);
      if(address===endpoint&&options?.body?.includes('AltTVLiveToken')){
        if(controls.delayToken)await new Promise(resolve=>{controls.releaseToken=resolve;});
        return Response.json(controls.rejectToken?{errors:[{message:'refused'}]}:{data:{streamPlaybackAccessToken:token}});
      }
      if(address===live)return new Response(master);
      if(adapter.liveChannel(address))return new Response(backupMaster);
      if(address===normalURL)return new Response(playlist(controls.sequence,controls.ad));
      if(address===backupURL)return new Response(playlist(controls.sequence,false,'backup'));
      return new Response('original-response');
    }};
  return {scope,calls,controls};
}
test('only exact live Usher paths are selected',()=>{
  assert.equal(adapter.liveChannel(live),'twitch');
  for(const url of ['https://usher.ttvnw.net/vod/123.m3u8','https://video.test/unregistered.m3u8','https://usher.ttvnw.net.example.com/api/channel/hls/twitch.m3u8','https://lg.tv.twitch.tv/twitch']){
    assert.equal(adapter.liveChannel(url),null);assert.equal(adapter.rewriteURL(url),url);
  }
});
test('normal master stays byte-for-byte unchanged with its complete quality and codec selection',async()=>{
  const {scope,calls}=environment();const state=adapter.install(scope);
  assert.equal(await(await scope.fetch(live)).text(),master);
  assert.equal(calls[0][0],live);
  assert.equal(new URL(calls[0][0]).searchParams.get('supported_codecs'),'h265');
  assert.equal(state.tokenRequests,1);assert.equal(state.normalHeight,1080);
});
test('normal media stays unchanged while an alternate stream is prepared in the background',async()=>{
  const {scope,calls}=environment();const state=adapter.install(scope);await scope.fetch(live);
  assert.equal(await(await scope.fetch(normalURL)).text(),playlist(100));
  assert.ok(calls.some(args=>args[0]===normalURL));assert.equal(state.mode,'normal');assert.equal(state.playlistRequests,0);
});
test('a slow standby token request never delays normal playback',async()=>{
  const {scope,controls}=environment();controls.delayToken=true;const state=adapter.install(scope);
  await scope.fetch(live);
  assert.equal(await(await scope.fetch(normalURL)).text(),playlist(100));
  assert.equal(state.mode,'normal');assert.equal(state.lastError,'');
  controls.releaseToken();await flush();
});
test('refreshing an expired standby session does not block a playing alternate stream',async()=>{
  const {scope,controls}=environment();adapter.install(scope);await scope.fetch(live);controls.ad=true;await scope.fetch(normalURL);await flush();
  const originalNow=Date.now;
  try{
    const future=originalNow()+50000;Date.now=()=>future;controls.delayToken=true;controls.sequence=102;
    const result=await(await scope.fetch(normalURL)).text();
    assert.match(result,/backup-104.ts/);
    assert.ok(controls.releaseToken);controls.releaseToken();await flush();
  }finally{Date.now=originalNow;}
});
test('live ad detection switches to backup then restores normal quality while preserving timeline',async()=>{
  const {scope,controls}=environment();const state=adapter.install(scope);await scope.fetch(live);await scope.fetch(normalURL);
  controls.ad=true;controls.sequence=102;
  const during=await(await scope.fetch(normalURL)).text();
  assert.match(during,/backup-104\.ts/);assert.equal(during.includes('stitched-ad'),false);
  assert.equal(state.mode,'alternate');assert.equal(state.alternateHeight,360);assert.equal(state.adBreaks,1);
  controls.ad=false;controls.sequence=104;
  const after=await(await scope.fetch(normalURL)).text();
  assert.match(after,/normal-106\.ts/);assert.equal(state.mode,'normal');assert.equal(state.normalHeight,1080);
  assert.equal(state.returnsToNormal,1);assert.equal(state.tokenRequests,1);
  assert.deepEqual(state.events.map(x=>x.mode),['alternate','normal']);
});
test('alternate token URL retains signed values and removes the TV playback session',()=>{
  const url=new URL(adapter.rewriteURL(live+'&play_session_id=old',token));
  assert.equal(url.searchParams.get('token'),token.value);assert.equal(url.searchParams.get('sig'),token.signature);
  assert.equal(url.searchParams.get('player_type'),'picture-by-picture');assert.equal(url.searchParams.has('play_session_id'),false);
  assert.throws(()=>adapter.rewriteURL(live),/missing/);
});
test('login, follows, metadata, VOD, clips and unregistered manifests pass through',async()=>{
  const {scope,calls}=environment();adapter.install(scope);
  for(const address of [endpoint,'https://usher.ttvnw.net/vod/123.m3u8','https://video.test/unregistered.m3u8']){
    const options={method:'POST',headers:{Authorization:'OAuth test'},body:'{"operationName":"Channel_Query"}'};
    assert.equal(await(await scope.fetch(address,options)).text(),'original-response');assert.equal(calls.at(-1)[1],options);
  }
});
test('fetch Request retains headers, credentials and cancellation',async()=>{
  const {scope,calls}=environment();adapter.install(scope);const controller=new AbortController();
  await scope.fetch(new Request(live,{headers:{'X-Test':'retained'}}),{credentials:'include',signal:controller.signal});
  const options=calls[0][1];assert.equal(options.credentials,'include');assert.equal(options.headers.get('X-Test'),'retained');
  controller.abort();assert.equal(options.signal.aborted,true);
});
test('synthetic manifest XHR retains its constructor and delivers normal response events and headers',async()=>{
  const {scope}=environment();const constructor=scope.XMLHttpRequest;adapter.install(scope);
  const xhr=new scope.XMLHttpRequest();xhr.open('GET',live,true);xhr.responseType='arraybuffer';xhr.timeout=15000;
  xhr.setRequestHeader('X-Test','retained');let loads=0;xhr.onload=()=>loads++;xhr.send();await flush();
  assert.equal(scope.XMLHttpRequest,constructor);assert.equal(xhr.sent,false);assert.equal(xhr.status,200);assert.equal(xhr.readyState,4);
  assert.equal(new TextDecoder().decode(xhr.response),master);assert.equal(loads,1);assert.equal(xhr.timeout,15000);
  assert.deepEqual(xhr.events,['loadstart','readystatechange','progress','load','loadend']);
  assert.ok(xhr.getResponseHeader('content-type'));
});
test('aborted and reused XHR requests do not deliver stale responses',async()=>{
  const {scope}=environment();adapter.install(scope);const xhr=new scope.XMLHttpRequest();
  xhr.open('GET',live,true);xhr.send();xhr.abort();await flush();assert.equal(xhr.events.includes('load'),false);
  assert.equal(xhr.events.includes('abort'),true);
  xhr.events=[];xhr.open('GET',live,true);xhr.send();xhr.open('GET','https://video.test/new',true);await flush();
  assert.equal(xhr.openArgs[1],'https://video.test/new');assert.equal(xhr.events.includes('load'),false);
});
test('completed virtual XHR can be reused for a native segment request',async()=>{
  const {scope}=environment();adapter.install(scope);const xhr=new scope.XMLHttpRequest();
  xhr.open('GET',live,true);xhr.send();await flush();assert.equal(xhr.status,200);
  xhr.open('GET','https://video.test/segment.ts',true);xhr.send();assert.equal(xhr.sent,true);assert.equal(Object.hasOwn(xhr,'status'),false);
});
test('token failure during an ad never returns the ad playlist as fallback',async()=>{
  const {scope,controls}=environment();const state=adapter.install(scope);controls.rejectToken=true;await scope.fetch(live);controls.ad=true;
  await assert.rejects(scope.fetch(normalURL),/refused|Waiting/);assert.match(state.lastError,/refused|Waiting/);
  const xhr=new scope.XMLHttpRequest();xhr.open('GET',normalURL,true);xhr.send();await flush();
  assert.equal(xhr.sent,false);assert.ok(xhr.events.includes('error'));assert.equal(xhr.events.includes('load'),false);
});
test('OAuth is reused only at the Twitch token endpoint and the original request is retained',async()=>{
  const {scope,calls,controls}=environment();adapter.install(scope);
  const options={method:'POST',headers:{authorization:'OAuth test-only'},body:'{}'};
  await scope.fetch(endpoint,options);await scope.fetch(live);controls.ad=true;await scope.fetch(normalURL);
  assert.equal(calls[0][1],options);
  const request=calls.find(args=>args[1]?.body?.includes('AltTVLiveToken'));
  assert.equal(request[1].headers.Authorization,'OAuth test-only');assert.equal(request[1].credentials,'omit');
});
test('install is idempotent and disabling restores unmodified requests',async()=>{
  const {scope,calls}=environment();const state=adapter.install(scope);const fetch=scope.fetch;
  assert.equal(adapter.install(scope),state);assert.equal(scope.fetch,fetch);state.disable();
  await scope.fetch(live);assert.equal(calls[0][0],live);assert.equal(state.tokenRequests,0);
});
test('fixed quality chooses a lower available rendition and Auto restores the master',async()=>{
 const {scope}=environment(),original=scope.fetch;
 const combined=master+backupMaster.slice(8);
 scope.fetch=(address,...args)=>address===live?Promise.resolve(new Response(combined)):original(address,...args);
 const state=adapter.install(scope);
 state.quality=()=> '720p';
 assert.equal(await (await scope.fetch(live)).text(),backupMaster);
 state.quality=()=> 'Source';
 assert.equal(await (await scope.fetch(live)).text(),master);
 state.quality=()=> 'Auto';
 assert.equal(await (await scope.fetch(live)).text(),combined);
 assert.equal(await state.secondary('second'),backupURL);
 await assert.rejects(state.secondary('../other'));
});
test('Audio only selects the audio_only rendition and per-channel ad bypass skips alternate fetches',async()=>{
 const {scope,controls}=environment(),original=scope.fetch;
 const audioURL='https://video.test/audio.m3u8';
 const audioMaster='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=128000,CODECS="mp4a.40.2",VIDEO="audio_only"\n'+audioURL+'\n';
 const combined=master+audioMaster.slice(8);
 scope.fetch=(address,...args)=>address===live?Promise.resolve(new Response(combined)):original(address,...args);
 const state=adapter.install(scope);
 state.quality=()=>'Audio only';
 assert.equal(await (await scope.fetch(live)).text(),audioMaster);
 state.quality=()=>'Auto';
 state.shouldHandle=ch=>ch!=='twitch';
 const beforeTokens=state.tokenRequests;
 await scope.fetch(live);
 assert.equal(state.tokenRequests,beforeTokens);
 controls.ad=true;
 const bypassed=await (await scope.fetch(normalURL)).text();
 assert.match(bypassed,/stitched-ad/);
 assert.equal(state.mode,'normal');
});
test('secondary stream selects variant closest to requested target height',async()=>{
 const {scope}=environment(),original=scope.fetch;
 const hdURL='https://video.test/720.m3u8';
 const multiBackup='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720,CODECS="avc1.4D401F",VIDEO="720p"\n'+hdURL+'\n#EXT-X-STREAM-INF:BANDWIDTH=600000,RESOLUTION=640x360,CODECS="avc1.4D401F",VIDEO="360p"\n'+backupURL+'\n';
 scope.fetch=(address,...args)=>adapter.liveChannel(address)&&address!==live?Promise.resolve(new Response(multiBackup)):original(address,...args);
 const state=adapter.install(scope);
 assert.equal(await state.secondary('second',720),hdURL);
 assert.equal(await state.secondary('second',360),backupURL);
});
test('optional muteFallback passes playlist with adMuted flag when alternate token fails',async()=>{
 const {scope,controls}=environment();
 const state=adapter.install(scope);
 state.muteFallback=true;
 controls.rejectToken=true;
 await scope.fetch(live);
 controls.ad=true;
 const text=await (await scope.fetch(normalURL)).text();
 assert.match(text,/stitched-ad/);
 assert.equal(state.adMuted,true);
 assert.equal(state.mode,'ad-muted');
 controls.ad=false;
 controls.sequence=103;
 await scope.fetch(normalURL);
 assert.equal(state.adMuted,false);
 assert.equal(state.mode,'normal');
});

test('expired backup URL refreshes credentials and retries within the same ad request', async () => {
  const {scope,controls}=environment();
  const original=scope.fetch;
  let attempts=0;
  scope.fetch=(url,...args)=>url===backupURL && ++attempts===1 ?
    Promise.resolve(new Response('',{status:403})) : original(url,...args);
  const state=adapter.install(scope);
  await scope.fetch(live);
  controls.ad=true;
  assert.match(await (await scope.fetch(normalURL)).text(),/backup-102/);
  assert.equal(state.tokenRequests,2);
  controls.ad=false;
  controls.sequence+=3;
  assert.match(await (await scope.fetch(normalURL)).text(),/normal-105/);
  assert.equal(state.mode,'normal');
});

test('failed ad handoff detects clean return after the player stops polling', async () => {
  const {scope,controls}=environment();
  const state=adapter.install(scope);
  controls.rejectToken=controls.ad=true;
  await scope.fetch(live);
  await assert.rejects(scope.fetch(normalURL));
  assert.equal(state.failedHandoff('twitch'),true);
  assert.equal(state.failedHandoff('other'),false);
  const real=Date.now;
  let now=real(), resumes=0;
  const resume=()=>{resumes++;return true;};
  try {
    Date.now=()=>now;
    now+=5000;
    state.checkRecovery('twitch',resume);
    await flush();
    assert.equal(resumes,0);
    controls.ad=false;
    now+=5000;
    state.checkRecovery('twitch',resume);
    state.checkRecovery('twitch',resume);
    await flush();
    assert.equal(resumes,1);
    assert.equal(state.failedHandoff('twitch'),false);
    now+=5000;
    state.checkRecovery('twitch',resume);
    await flush();
    assert.equal(resumes,1);
  } finally { Date.now=real; }
});

test('recovery cannot reopen a channel after navigation or a healthy handoff', async () => {
  const {scope,controls}=environment();
  const state=adapter.install(scope);
  controls.ad=true;
  await scope.fetch(live);
  await scope.fetch(normalURL);
  controls.ad=false;
  const real=Date.now;
  let resumes=0;
  const resume=()=>{resumes++;return true;};
  try {
    const now=real()+15000;
    Date.now=()=>now;
    state.checkRecovery('twitch',resume,false);
    await flush();
    assert.equal(resumes,0);
    state.checkRecovery('twitch',resume,true);
    state.checkRecovery('other',resume,true);
    await flush();
    assert.equal(resumes,0);
  } finally { Date.now=real; }
});
