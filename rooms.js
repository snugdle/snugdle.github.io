// Snugdle Together's online houses: links, seats and who's here. No screens in here, only the connection.
// Nobody signs up: Firebase gives each player a guest number, which is deleted once they have no houses left.
// Firebase's library loads only when someone makes or joins a house.
window.cozyRooms=(()=>{
const LIB='https://www.gstatic.com/firebasejs/12.7.0/',V=2;
// On this Mac (localhost), a test version of Firebase, unless the address has ?real
const LOCAL=['localhost','127.0.0.1'].includes(location.hostname),REAL=!LOCAL||/[?&]real\b/.test(location.search),CONF=REAL?{apiKey:'AIzaSyBTrYZAizPu9TQS5r9L14PXwRYR1O4Iz4A',authDomain:'snugdle.firebaseapp.com',projectId:'snugdle',databaseURL:'https://snugdle-default-rtdb.firebaseio.com'}:{apiKey:'local',projectId:'demo-snugdle',databaseURL:'http://127.0.0.1:9000/?ns=demo-snugdle-default-rtdb'};
const PLAY=600000,GRACE=3000;let F,db,au,me=null,off=[],room=null,skew=0;const win=random(10),fail=code=>Object.assign(Error(code),{code});
function random(n){const L='abcdefghijkmnpqrstuvwxyz23456789';return[...crypto.getRandomValues(new Uint8Array(n))].map(v=>L[v%32]).join('')}
// Short codes to read out loud. No vowels, so they never spell a word, and no lookalikes
const short=()=>{const L='BCDFGHJKMNPQRSTVWXYZ23456789';let o='';while(o.length<5)for(const v of crypto.getRandomValues(new Uint8Array(8)))if(v<252&&o.length<5)o+=L[v%28];return o};
let loading=null;const load=()=>loading||=Promise.all(['app','auth','database'].map(m=>import(`${LIB}firebase-${m}.js`))).then(([a,b,c])=>{F={...a,...b,...c};const app=F.initializeApp(CONF,'together');
au=F.initializeAuth(app,{persistence:REAL?F.browserLocalPersistence:F.browserSessionPersistence});if(!REAL)F.connectAuthEmulator(au,'http://127.0.0.1:9099',{disableWarnings:true});db=F.getDatabase(app);F.goOffline(db);F.onValue(F.ref(db,'.info/serverTimeOffset'),s=>skew=s.val()||0)}).catch(e=>{loading=null;throw e});
// In the test version every window is a different guest. The real one remembers its guest on the device, so closing the tab doesn't lose the seat
async function signIn(){await load();await au.authStateReady();if(!au.currentUser)await F.signInAnonymously(au);me=au.currentUser.uid;return me}
const at=p=>F.ref(db,p),H=c=>'houses/'+c,denied=e=>/permission/i.test(e.code+e.message);
const slow=(p,ms=10000)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(fail('offline')),ms))]);
const read=async c=>{F.goOnline(db);try{return(await slow(F.get(at(H(c))))).val()}catch(e){throw denied(e)?fail('closed'):e.code==='offline'?e:fail('offline')}};
// The server's clock, so a wrong clock on this device doesn't matter
const now=()=>Date.now()+skew,past=h=>!!(h.end||h.start&&now()>h.start+PLAY+GRACE);
const list=h=>[0,1,2,3].map(n=>h.seats?.[n]||null);
// from: the finished house to link this one to, so the others can follow. Refused if someone else linked theirs first
async function create(name,theme=0,from=''){await signIn();F.goOnline(db);const c=random(20),t=F.serverTimestamp();await tidy(from).catch(()=>{});
// If a short code is taken, tries another. The last try goes without one, and the link still works
for(let i=0;;i++){const k=i<3?short():'';try{await slow(F.update(at('/'),{[H(c)]:{v:V,d:theme,t,...(k?{k}:{}),who:{[me]:'0'},seats:{0:{u:me,a:name.a,b:name.b,on:win}}},[`mine/${me}/${c}`]:t,...(k?{['codes/'+k]:{h:c,t}}:{}),...(from?{[`${H(from)}/next`]:c}:{})}));return c}catch(e){if(i>2||!denied(e)||from&&await after(from))throw e}}}
// The house a short code belongs to, or nothing
async function find(k){await signIn();F.goOnline(db);try{return(await slow(F.get(at('codes/'+k)))).val()?.h||''}catch(e){throw denied(e)?fail('missing'):fail('offline')}}
// Going back without joining: this device's guest isn't needed
const unused=async()=>{if(room||!me)return;await vanish().catch(()=>{});rest()};
// Takes the first free seat, or your own if you had one. If someone else gets there first, tries the next
async function join(c,name){const n=await sit(c,name);tidy(c).catch(e=>console.warn('Tidy:',e.message));return n}
async function sit(c,name){if(!/^[a-z0-9]{20}$/.test(c))throw fail('missing');await signIn();for(let i=0;i<6;i++){const h=await read(c);if(!h)throw fail('missing');if(h.v!==V)throw fail('version');if(past(h))throw fail('finished');if(h.who?.[me])return+h.who[me];if(h.start)throw fail('closed');
const n=list(h).findIndex(s=>!s);if(n<0)throw fail('full');
try{await slow(F.update(at('/'),{[`${H(c)}/who/${me}`]:String(n),[`${H(c)}/seats/${n}`]:{u:me,a:name.a,b:name.b,on:win},[`mine/${me}/${c}`]:F.serverTimestamp()}));return n}catch(e){if(!denied(e))throw e}}throw fail('full')}
// Follows a house and keeps your seat marked as connected. tell gets {state, seats, me, host, start}
// state: open, started, finished, removed, gone, elsewhere (the same account opened it in a newer window)
function follow(c,tell){stop();let seat=null,bye='',claimed=false,up=false,over=false,busy=false;room={c};const mark=()=>at(`${H(c)}/seats/${seat}/on`);
const end=state=>{if(over)return;over=true;stop();if(state==='elsewhere'){tell({state});return rest()}
slow(F.remove(at(`mine/${me}/${c}`))).then(vanish).catch(()=>{}).finally(rest);tell({state})};
// Once it's over, closing the window takes your name and number out of the house, or the whole house if you're the last one there
const gone=()=>({[`${H(c)}/who/${me}`]:null,[`${H(c)}/seats/${seat}`]:null,[`mine/${me}/${c}`]:null});
const goodbye=async l=>{const how=l.seats.some((x,n)=>x?.on&&n!==seat)?'seat':'house';if(bye===how||over)return;bye=how;try{await F.onDisconnect(at(H(c))).cancel();if(!over)await F.onDisconnect(at('/')).update(how==='seat'?gone():{[H(c)]:null,[`mine/${me}/${c}`]:null})}catch(e){console.warn('Goodbye:',e.message);if(!over)F.onDisconnect(mark()).set(false).catch(()=>{})}};
let bell=0;const ring=h=>{clearTimeout(bell);if(!h.start||past(h))return;bell=setTimeout(()=>{if(over||!room?.last)return;if(up)goodbye(room.last)},h.start+PLAY+GRACE+500-now())};off.push(()=>clearTimeout(bell)); // the clock can run out with nothing being sent
const claim=async()=>{if(over||busy||seat===null||!up||bye)return;busy=true;try{await F.onDisconnect(mark()).set(false);if(!over)await F.set(mark(),win);claimed=true}catch(e){console.warn('Seat:',e.message)}busy=false};
room.drop=async()=>{over=true;stop();if(seat!==null)await slow(F.onDisconnect(at(H(c))).cancel(),2000).catch(()=>{})};
off.push(F.onValue(at('.info/connected'),s=>{up=s.val()===true;claimed=false;if(up)bye='';claim();if(!over&&room?.last)tell({...room.last,up})}));
off.push(F.onValue(at(H(c)),s=>{const h=s.val();if(over)return;if(!h)return end('gone');if(!h.who?.[me])return end('removed');
seat=+h.who[me];const on=h.seats[seat].on;
if(claimed&&on&&on!==win){F.onDisconnect(mark()).cancel().catch(()=>{});return end('elsewhere')}
if(!past(h)&&(!claimed||!on))claim(); // also when an older window of ours closes, which marks the seat empty
const seats=list(h),host=seats[0]?.on?0:seats.findIndex(x=>x?.on);room.last={state:h.end?'finished':h.start?'started':'open',seats,me:seat,maker:seat===0,host:host===seat,start:h.start||0,d:h.d||0,k:h.k||'',g:h.g||'',items:h.items||null,hi:h.hi||null,next:h.next||'',up};ring(h);if(past(h)&&up)goodbye(room.last);tell(room.last)},
()=>end('removed')))}
// A house's short code goes when the house starts or closes
const drop=h=>h.k&&!h.start?{['codes/'+h.k]:null}:{};
function stop(){off.splice(0).forEach(f=>f());room=null}
// Leaving before the start frees the seat. The maker leaving closes the house
async function leave(c){const r=room,l=r?.last;await r?.drop();if(!l||!me)return;try{if(l.state==='open')await slow(F.update(at('/'),l.maker?{[H(c)]:null,...drop(l),[`mine/${me}/${c}`]:null}:{[`${H(c)}/who/${me}`]:null,[`${H(c)}/seats/${l.me}`]:null,[`mine/${me}/${c}`]:null}));
else if((l.state==='finished'||past(l))&&!l.seats.some((x,n)=>x?.on&&n!==l.me))await slow(F.update(at('/'),{[H(c)]:null,[`mine/${me}/${c}`]:null})); // last one out
else if(l.state==='finished'||past(l))await slow(F.update(at('/'),{[`${H(c)}/who/${me}`]:null,[`${H(c)}/seats/${l.me}`]:null,[`mine/${me}/${c}`]:null}));
else await slow(F.set(at(`${H(c)}/seats/${l.me}/on`),false))}catch(e){console.warn('Leave:',e.message)}if(!room)await vanish().catch(()=>{});rest()}
// Deletes the guest itself once it has no houses
async function vanish(){if(!au?.currentUser||(await slow(F.get(at('mine/'+me)))).exists()||room)return;await F.deleteUser(au.currentUser);me=null}
// For Delete account and Sign out: takes this device's guest out of every house, even one in play, then deletes the guest
async function forget(){if(!db&&!Object.keys(localStorage).concat(Object.keys(sessionStorage)).some(k=>/^firebase:authUser:.*:together$/.test(k)))return;await load();await au.authStateReady();if(!au.currentUser)return;me=au.currentUser.uid;await room?.drop();F.goOnline(db);
for(const c of Object.keys((await slow(F.get(at('mine/'+me)))).val()||{})){let h=null;try{h=await read(c)}catch(e){if(e.code!=='closed')throw e}const n=h?.who?.[me];
if(n!==undefined)await slow(F.update(at('/'),past(h)||!h.start&&n==='0'?{[H(c)]:null,...drop(h)}:{[`${H(c)}/who/${me}`]:null,[`${H(c)}/seats/${n}`]:null,...(h.start?{[`${H(c)}/items/${n}`]:null,[`${H(c)}/hi/${n}`]:null}:{})}));await slow(F.remove(at(`mine/${me}/${c}`)))}
await vanish();rest()}
// For testing a lost signal
const signal=on=>on?F.goOnline(db):F.goOffline(db);
const rest=()=>{if(!room&&db)F.goOffline(db)};
const remove=(c,n)=>{const u=room?.last?.seats[n]?.u;return u?slow(F.update(at(H(c)),{['who/'+u]:null,['seats/'+n]:null,['out/'+u]:true})):Promise.resolve()};
const start=async c=>{for(let i=0;;i++)try{return await slow(F.update(at('/'),{[H(c)+'/start']:F.serverTimestamp(),[H(c)+'/g']:room.last.seats.map((s,n)=>s?n:'').join(''),...drop(room.last)}))}catch(e){if(i>2||!room||room.last?.start)throw e;await new Promise(r=>setTimeout(r,400))}}; // again if someone joined in the same moment
// During play. items: {place: item or null}. Changing anything also takes back your Ready
const send=(c,n,items,unready)=>F.update(at(H(c)),{...Object.fromEntries(Object.entries(items).map(([k,v])=>[`items/${n}/${k}`,v])),...(unready?{[`seats/${n}/r`]:false}:{})});
const ready=(c,n,v)=>F.set(at(`${H(c)}/seats/${n}/r`),v),end=c=>F.set(at(H(c)+'/end'),F.serverTimestamp()),hi=(c,n,e)=>F.set(at(`${H(c)}/hi/${n}`),{e,t:F.serverTimestamp()}),after=async c=>(await read(c).catch(()=>null))?.next||'';
// Deletes houses of yours that are over or more than a day old
async function tidy(keep=''){const m=(await slow(F.get(at('mine/'+me)))).val()||{};for(const c of Object.keys(m)){if(c===keep)continue;let h;try{h=await read(c)}catch(e){if(e.code!=='closed')throw e;h=null}
const left=h&&!h.start&&h.seats?.[0]?.u===me&&!h.seats[0].on; // a waiting room you made and walked away from
if(!h||!h.who?.[me]||past(h)||left||now()-h.t>90000000){if(h?.who?.[me])await F.update(at('/'),{[H(c)]:null,...drop(h)}).catch(e=>console.warn('Tidy:',e.message));await F.remove(at(`mine/${me}/${c}`)).catch(e=>console.warn('Tidy:',e.message))}}}
const HERE=location.pathname+(LOCAL?location.search:''),link=c=>location.origin+HERE+'#together='+c,inLink=()=>/^#together=([a-z0-9]+)$/.exec(location.hash)?.[1]||'';
return{find,unused,forget,signal,PLAY,GRACE,now,send,ready,end,hi,after,create,join,follow,leave,remove,start,rest,tidy,link,inLink}})();
