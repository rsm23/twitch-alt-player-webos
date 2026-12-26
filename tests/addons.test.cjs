const test = require('node:test');
const assert = require('node:assert/strict');
const addons = require('../app/addons/chat-rewards.js');
function fixture(overrides = {}) {
  const calls = [];
  const state = { auth: 'OAuth fixture-only', channel: 'example', active: true, now: 1000000, rateLimit: false, failClaim: false, beforePoints: null };
  const inventory = { currentUser: { id: '9', inventory: { dropCampaignsInProgress: [{ id: 'campaign', timeBasedDrops: [
    { requiredMinutesWatched: 60, self: { isClaimed: false, currentMinutesWatched: 60, hasPreconditionsMet: true, dropInstanceID: 'eligible-drop' } },
    { requiredMinutesWatched: 60, self: { isClaimed: false, currentMinutesWatched: 20, hasPreconditionsMet: true, dropInstanceID: 'unearned-drop' } }
  ] }] } } };
  const options = { getAuth: () => state.auth, getChannel: () => state.channel, canClaim: () => state.active,
    now: () => state.now, AbortController, setTimeout, clearTimeout,
    fetch: async (address, init) => {
      calls.push({ address, init });
      if (state.rateLimit) return new Response('', { status: 429, headers: { 'Retry-After': '120' } });
      if (address.includes('/emotes/global')) return Response.json([{ id: 'global', code: 'GlobalEmote', imageType: 'png' }]);
      if (address.includes('/users/twitch/')) return Response.json({ channelEmotes: [{ id: 'channel', code: 'ChannelEmote', imageType: 'gif' }], sharedEmotes: [] });
      const body = JSON.parse(init.body);
      if (body.query.includes('TVAddonChannel')) return Response.json({ data: { user: { id: '123', login: 'example' } } });
      if (body.query.includes('TVAddonBonus')) {
        if (state.beforePoints) state.beforePoints();
        return Response.json({ data: { channel: { self: { communityPoints: { availableClaim: { id: 'bonus-claim' } } } } } });
      }
      if (body.query.includes('TVAddonClaimBonus')) return Response.json({ data: { claimCommunityPoints: { error: state.failClaim ? { code: 'REJECTED' } : null } } });
      if (body.query.includes('TVAddonDrops')) return Response.json({ data: inventory });
      if (body.query.includes('TVAddonClaimDrop')) return Response.json({ data: { claimDropRewards: { status: state.failClaim ? 'NOT_ELIGIBLE' : 'ELIGIBLE_FOR_ALL' } } });
      throw new Error('Unexpected fixture request');
    }, ...overrides };
  return { service: addons.createService(options), calls, state, options, inventory };
}
test('channel routes exclude navigation, VODs and malformed names', () => {
  assert.equal(addons.channelFromPath('/Example_123'), 'example_123');
  assert.equal(addons.channelFromPath('/example/home'), 'example');
  for (const path of ['/search','/directory','/settings','/videos/123','/inventory','/example?x=1','/']) assert.equal(addons.channelFromPath(path), null);
});
test('authentication reads only the named cookie and does not disclose it through returned state', () => {
  assert.equal(addons.authFromCookie('other=x; auth-token=fixture%2Bvalue; name=y'), 'OAuth fixture+value');
  assert.equal(addons.authFromCookie('not-auth-token=x'), '');
  assert.equal(addons.authFromCookie('auth-token=%broken'), '');
});
test('emote parsing rejects unsafe URLs and preserves exact token boundaries', () => {
  const map = addons.emoteMap([[{ id:'valid-id',code:'Emote',imageType:'gif' },{ id:'../../bad',code:'bad' },{ id:'x',code:'two words' }]]);
  assert.deepEqual(Object.keys(map), ['Emote']);
  assert.equal(map.Emote.url, 'https://cdn.betterttv.net/emote/valid-id/2x');
  assert.equal(map.Emote.animated, true);
  assert.deepEqual(addons.tokenize('Emote  noEmote Emote!',map).filter(x=>x.emote).map(x=>x.text), ['Emote']);
});
test('global and channel emotes are fetched without Twitch credentials', async () => {
  const { service,calls }=fixture();const map=await service.emotes('example');
  assert.deepEqual(Object.keys(map),['GlobalEmote','ChannelEmote']);
  for(const request of calls.filter(c=>c.address.includes('betterttv.net'))){assert.equal(request.init.credentials,'omit');assert.equal(request.init.headers,undefined);}
});
test('signed-out sessions never issue points or drop requests',async()=>{
  const {service,calls,state}=fixture();state.auth='';assert.equal(await service.points('example'),0);assert.equal(await service.drops(),0);assert.equal(calls.length,0);
});
test('an available bonus is claimed once with the current channel ID and claim ID',async()=>{
  const {service,calls}=fixture();assert.equal(await service.points('example'),1);assert.equal(await service.points('example'),0);
  const requests=calls.filter(c=>c.init.body?.includes('mutation TVAddonClaimBonus'));
  assert.equal(requests.length,1);assert.deepEqual(JSON.parse(requests[0].init.body).variables,{input:{channelID:'123',claimID:'bonus-claim'}});
});
test('navigation, logout and backgrounding prevent a stale point claim',async()=>{
  for(const change of [state=>{state.channel='other';},state=>{state.auth='';},state=>{state.active=false;}]){
    const {service,calls,state}=fixture();state.beforePoints=()=>change(state);
    assert.equal(await service.points('example'),0);assert.equal(calls.some(c=>c.init.body?.includes('mutation TVAddonClaimBonus')),false);
  }
});
test('drops require earned progress, prerequisites, an unclaimed state and a server-issued claim ID',()=>{
  const {inventory}=fixture();assert.deepEqual(addons.claimableDrops(inventory),['eligible-drop']);
  const drop=inventory.currentUser.inventory.dropCampaignsInProgress[0].timeBasedDrops[0];
  for(const property of ['isClaimed','hasPreconditionsMet','dropInstanceID']){
    const original=drop.self[property];drop.self[property]=property==='isClaimed'?true:property==='hasPreconditionsMet'?false:null;
    assert.deepEqual(addons.claimableDrops(inventory),[]);drop.self[property]=original;
  }
  drop.requiredMinutesWatched=NaN;assert.deepEqual(addons.claimableDrops(inventory),[]);
});
test('only eligible earned Drops are claimed and duplicate polls do not reclaim them',async()=>{
  const {service,calls}=fixture();assert.equal(await service.drops(),1);assert.equal(await service.drops(),0);
  const requests=calls.filter(c=>c.init.body?.includes('mutation TVAddonClaimDrop'));
  assert.equal(requests.length,1);assert.deepEqual(JSON.parse(requests[0].init.body).variables,{input:{dropInstanceID:'eligible-drop'}});
});
test('rejected claims are not counted as success and can be retried later',async()=>{
  const {service,state}=fixture();state.failClaim=true;assert.equal(await service.points('example'),0);assert.equal(await service.drops(),0);
  state.failClaim=false;assert.equal(await service.points('example'),1);assert.equal(await service.drops(),1);
});
test('rate limiting backs off instead of repeatedly calling Twitch',async()=>{
  const {service,calls,state}=fixture();state.rateLimit=true;
  await assert.rejects(service.points('example'),/429/);const count=calls.length;
  assert.equal(await service.points('example'),0);assert.equal(await service.drops(),0);assert.equal(calls.length,count);
  state.rateLimit=false;state.now+=121000;assert.equal(await service.points('example'),1);
});
test('installing the optional module does not replace playback, network, worker or keyboard APIs',()=>{
  const {options}=fixture();const events=[];const XHR=function(){};const worker=function(){};const fetch=options.fetch;
  const scope={fetch,XMLHttpRequest:XHR,Worker:worker,document:{cookie:'',hidden:false,querySelector:()=>null},location:{pathname:'/directory'},
    AbortController,setTimeout,clearTimeout,setInterval:()=>42,clearInterval:()=>{},addEventListener:name=>events.push(name)};
  const state=addons.install(scope);assert.equal(scope.fetch,fetch);assert.equal(scope.XMLHttpRequest,XHR);assert.equal(scope.Worker,worker);
  assert.deepEqual(events,['pagehide']);assert.deepEqual(state.settings,{seven:false,ffz:false,progress:false,bttv:true,autoPoints:true,autoDrops:true,animatedEmotes:true,zeroWidthEmotes:true});
  assert.equal(addons.install(scope),state);assert.equal(JSON.stringify(state).includes('OAuth'),false);state.stop();
});
test('add-on requests keep their own transport when the player installs a fetch hook afterward',async()=>{
  const {options,calls}=fixture();let tick;let intercepted=0;
  const scope={fetch:options.fetch,document:{cookie:'',hidden:false,querySelector:()=>null},location:{pathname:'/example'},AbortController,
    setTimeout,clearTimeout,setInterval:handler=>{tick=handler;return 1;},clearInterval:()=>{},addEventListener:()=>{}};
  const state=addons.install(scope);scope.fetch=()=>{intercepted++;throw new Error('Player transport should not see add-on API traffic');};
  const originalNow=Date.now;
  try{const future=originalNow()+6000;Date.now=()=>future;tick();await new Promise(resolve=>setImmediate(resolve));assert.equal(intercepted,0);assert.ok(calls.some(c=>c.address.includes('betterttv.net')));}
  finally{Date.now=originalNow;state.stop();}
});
test('progress can be read with claims disabled',async()=>{
 let progress;
 const {service,calls}=fixture({canClaim:()=>false,progress:data=>{progress=data;}});
 assert.equal(await service.drops(),0);
 assert.ok(progress.currentUser.inventory);
 assert.equal(calls.length,1);
});
test('third-party channel emotes use fixed CDNs, anonymous requests and zero-width metadata',async()=>{
 const {service}=fixture({fetch:async(url,init)=>{
 if(url.includes('gql.twitch.tv'))return Response.json({data:{user:{id:'123'}}});
 assert.equal(init.credentials,'omit');assert.ok(!init.headers?.Authorization);
 if(url.includes('7tv.io'))return Response.json({emote_set:{emotes:[{id:'abc',name:'Seven',flags:256,data:{animated:true}}]}});
 return Response.json({sets:{1:{emoticons:[{id:222,name:'Frank',animated:false,modifier:true,urls:{2:'untrusted'}}]}}});
 }});
 const seven=await service.extra('example','7TV');
 assert.equal(seven.Seven.url,'https://cdn.7tv.app/emote/abc/2x.webp');
 assert.equal(seven.Seven.animated,true);
 assert.equal(seven.Seven.zeroWidth,true);
 const ffz=await service.extra('example','FrankerFaceZ');
 assert.equal(ffz.Frank.url,'https://cdn.frankerfacez.com/emote/222/2');
 assert.equal(ffz.Frank.animated,false);
 assert.equal(ffz.Frank.zeroWidth,true);
});
test('liveStatus queries Twitch anonymously, validates logins and includes stream startedAt',async()=>{
 const calls=[];
 const created='2026-12-25T00:00:00Z';
 const nextStart='2026-12-26T20:00:00Z';
 const {service}=fixture({fetch:async(url,init)=>{
 calls.push({url,init});
 assert.equal(init.credentials,'omit');assert.ok(!init.headers?.Authorization);
 const body=JSON.parse(init.body);
 assert.deepEqual(body.variables,{l0:'alice',l1:'bob'});
 return Response.json({data:{u0:{login:'alice',stream:{id:'99',title:'Finals Match',viewersCount:2450,createdAt:created,game:{name:'Chess'}}},u1:{login:'bob',stream:null,schedule:{nextSegment:{startAt:nextStart,title:'Boss Run',categories:[{name:'Elden Ring'}]}}}}});
 }});
 const status=await service.liveStatus(['Alice','bob','alice','../bad','']);
 assert.deepEqual(status,{alice:{live:true,viewers:2450,game:'Chess',title:'Finals Match',startedAt:Date.parse(created),nextAt:0,nextTitle:'',nextGame:''},bob:{live:false,viewers:0,game:'',title:'',startedAt:0,nextAt:Date.parse(nextStart),nextTitle:'Boss Run',nextGame:'Elden Ring'}});
 assert.equal(calls.length,1);
});
test('archive lookup accepts only channel logins and sends no viewer credentials',async()=>{
 const {service,calls}=fixture();
 assert.deepEqual(await service.recordings('not/a/login'),[]);
 assert.equal(calls.length,0);
 const {service:archive}=fixture({fetch:async(url,init)=>{
   assert.equal(url,'https://gql.twitch.tv/gql');
   assert.equal(init.credentials,'omit');
   assert.equal(init.headers.Authorization,undefined);
   assert.deepEqual(JSON.parse(init.body).variables,{login:'example'});
   return Response.json({data:{user:{videos:{edges:[{node:{id:'321'}}]}}}});
 }});
 assert.equal((await archive.recordings('example'))[0].node.id,'321');
});
