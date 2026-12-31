// Shared scores on Firebase, shown as a curve of the day, using its plain web API. Players join by signing in with Google and get a made-up name.
// Only the sign-in itself uses Firebase's library, loaded when joining is on offer. Only the email is asked for, not the name or photo, and it is never shown or stored with the scores.
// One document per player per day: boards/<day>/scores/<id> = {s: score, a, b: made-up name, h: house}.
// players/<id> = {a, b, d: days shared}, readable only by its owner: keeps the name and lets Delete account find every score. Access rules: firestore.rules
// saves/<id> = {w: times wiped, d<day>: house}, readable only by its owner: the houses and streak that follow a player between devices.
// This key only names the project. It is meant to be public; the rules decide what anyone may do.
window.cozyBoard=(()=>{
const KEY='AIzaSyBTrYZAizPu9TQS5r9L14PXwRYR1O4Iz4A',DOCS='projects/snugdle/databases/(default)/documents',API='https://firestore.googleapis.com/v1/';
const A=['Sleepy','Toasty','Fuzzy','Gentle','Drowsy','Snug','Mellow','Woolly','Rosy','Quiet','Merry','Dozy','Velvet','Maple','Honey','Tiny','Plump','Sunny','Misty','Cocoa','Dreamy','Cuddly','Happy','Humble','Jolly','Mossy','Nutty','Peachy','Silky','Tidy','Warm','Wooden'];
const B=['Badger','Bear','Otter','Hedgehog','Owl','Fox','Rabbit','Mouse','Robin','Mole','Squirrel','Penguin','Frog','Goose','Duckling','Lamb','Pony','Kitten','Puppy','Turtle','Wren','Moose','Beaver','Panda','Koala','Seal','Sparrow','Dormouse','Raccoon','Puffin','Llama','Snail'];
let me=null,syn=null,token='',until=0;try{syn=JSON.parse(localStorage.getItem('cozy-sync'))}catch{}
// syn = {id, w, s: days this device knows are in that account}. Tells houses deleted elsewhere apart from houses not sent yet
const mark=v=>{syn=v;try{v?localStorage.setItem('cozy-sync',JSON.stringify(v)):localStorage.removeItem('cozy-sync')}catch{}};try{me=JSON.parse(localStorage.getItem('cozy-board'))}catch{}
const save=()=>{try{me?localStorage.setItem('cozy-board',JSON.stringify(me)):localStorage.removeItem('cozy-board')}catch{}},dice=()=>Math.random()*32|0;
async function call(url,opt={}){const r=await fetch(url,{...opt,signal:AbortSignal.timeout(10000)}),j=await r.json().catch(()=>({}));if(!r.ok){const e=Error(j.error?.message||'HTTP '+r.status);e.status=r.status;throw e}return j}
const json=o=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
const LIB='https://www.gstatic.com/firebasejs/12.7.0/';let google=null,loading=null;
// Loaded ahead of the tap: browsers block the Google window if it opens too long after one
// OAuthProvider rather than GoogleAuthProvider, which also asks for the person's name and photo
const ready=()=>loading||=Promise.all([import(LIB+'firebase-app.js'),import(LIB+'firebase-auth.js')]).then(([{initializeApp},f])=>{const au=f.initializeAuth(initializeApp({apiKey:KEY,authDomain:'snugdle.firebaseapp.com',projectId:'snugdle'}),{persistence:f.inMemoryPersistence,popupRedirectResolver:f.browserPopupRedirectResolver}),p=new f.OAuthProvider('google.com');p.setCustomParameters({prompt:'select_account'});
google=async()=>{const{user}=await f.signInWithPopup(au,p),t=await user.getIdTokenResult();token=t.token;until=Date.parse(t.expirationTime)-120000;return{id:user.uid,r:user.refreshToken}}}).catch(e=>{loading=null;throw e});
const signIn=()=>google?google():ready().then(()=>google());
const fail=code=>Object.assign(Error(code),{code});
const renew=r=>call('https://securetoken.googleapis.com/v1/token?key='+KEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(r)});
async function auth(){if(!me?.g)throw fail('signed-out');if(token&&Date.now()<until)return token;
try{const j=await renew(me.r);token=j.id_token;until=Date.now()+(j.expires_in-120)*1000;me.r=j.refresh_token}
catch(e){if(e.status!==400)throw e;me=null;token='';save();mark(null);throw fail('signed-out')}
save();return token}
// Players from before Google sign-in had a random ID: take those entries down so nobody is listed twice
async function tidy(old){try{const h={Authorization:'Bearer '+(await renew(old.r)).id_token};for(const d of old.sent||[])await call(`${API+DOCS}/boards/${d}/scores/${old.id}`,{method:'DELETE',headers:h});await call('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+KEY,json({idToken:h.Authorization.slice(7)}))}catch(e){console.warn('Old scoreboard entry:',e.message)}}
const db=async(path,opt={})=>call(API+DOCS+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+await auth()}});
const int=v=>({integerValue:String(v)}),scores=[{collectionId:'scores'}],by=(op,v)=>({fieldFilter:{field:{fieldPath:'s'},op,value:int(v)}});
// The saved houses, and a write that only goes through if nobody else saved since they were read
const saved=async id=>{let d=null;try{d=await db('/saves/'+id)}catch(e){if(e.status!==404)throw e}const f=d?.fields||{},days={};for(const k in f)if(/^d\d+$/.test(k)&&f[k].stringValue)days[k.slice(1)]=f[k].stringValue;
return{days,w:+(f.w?.integerValue||0),put:(fields,mask)=>db(':commit',json({writes:[{update:{name:`${DOCS}/saves/${id}`,fields},...(mask?{updateMask:{fieldPaths:Object.keys(fields)}}:{}),currentDocument:d?{updateTime:d.updateTime}:{exists:false}}]}))}};
const twice=async go=>{try{return await go()}catch(e){if(e.status!==400&&e.status!==409)throw e;if(!me)throw e;return go()}};
const late=v=>v.split('|')[3]==='1';
const between=(a,b)=>({compositeFilter:{op:'AND',filters:[by('GREATER_THAN_OR_EQUAL',a),by('LESS_THAN_OR_EQUAL',b)]}});
const count=async(day,where)=>{const r=await db(`/boards/${day}:runAggregationQuery`,json({structuredAggregationQuery:{structuredQuery:{from:scores,...(where?{where}:{})},aggregations:[{alias:'n',count:{}}]}}));return+r[0].result.aggregateFields.n.integerValue};
return{words:[A,B],
ready,joined:()=>!!me?.g,id:()=>me?.id,name:(a=me?.a,b=me?.b)=>`${A[a]} ${B[b]}`,
// make: signing up. Signing in with a Google account that has no Snugdle account makes nothing, and takes back the sign-in record Firebase just made. Resolves to true for a new account
async join(make){let f=null;const old=me&&!me.g?me:null,u=await signIn(),was=me;me={...u,g:1,a:0,b:0,sent:[]};
try{
try{f=(await db('/players/'+me.id)).fields}catch(e){if(e.status!==404)throw e}
if(!f&&!make&&!await db('/saves/'+me.id).catch(e=>{if(e.status!==404)throw e})){await call('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+KEY,json({idToken:token})).catch(e=>console.warn('Unused sign-in:',e.message));throw fail('no-account')}
me.a=f?+f.a.integerValue:old?.a??dice();me.b=f?+f.b.integerValue:old?.b??dice();
if(!f)await db('/players?documentId='+me.id,json({fields:{a:int(me.a),b:int(me.b),d:{arrayValue:{values:[]}}}}))}catch(e){me=was;token='';throw e}
save();if(old)await tidy(old);return!f},
// The first house of the day is final: sending a second one is refused, which is fine
async send(day,s,h){if(me.sent.includes(day))return;await db(':commit',json({writes:[{transform:{document:`${DOCS}/players/${me.id}`,fieldTransforms:[{fieldPath:'d',appendMissingElements:{values:[int(day)]}}]}}]}));try{await db(`/boards/${day}/scores?documentId=${me.id}`,json({fields:{s:int(s),a:int(me.a),b:int(me.b),h:{stringValue:h}}}))}catch(e){if(e.status!==409)throw e}me.sent.push(day);save()},
async read(day){await auth();const mine=await db(`/boards/${day}/scores/${me.id}`),s=+mine.fields.s.integerValue;
// bins: players per ten points, the last one 90 to 100. rows: the highest scores, so the game can leave out faked ones
const [bins,above,below,rows]=await Promise.all([Promise.all(Array.from({length:10},(_,i)=>count(day,between(i*10,i===9?100:i*10+9)))),count(day,by('GREATER_THAN',s)),count(day,by('LESS_THAN',s)),db(`/boards/${day}:runQuery`,json({structuredQuery:{from:scores,orderBy:[{field:{fieldPath:'s'},direction:'DESCENDING'}],limit:10}}))]);
return{s,bins,total:bins.reduce((a,b)=>a+b,0),above,below,rows:rows.filter(r=>r.document).map(({document:d})=>({id:d.name.split('/').pop(),s:+d.fields.s?.integerValue,a:+d.fields.a?.integerValue,b:+d.fields.b?.integerValue,h:d.fields.h?.stringValue||''})).filter(r=>A[r.a]&&B[r.b])}},
async rename(day){const a=dice(),b=dice(),put=()=>({...json({fields:{a:int(a),b:int(b)}}),method:'PATCH'}),q='?updateMask.fieldPaths=a&updateMask.fieldPaths=b&currentDocument.exists=true';
await db(`/players/${me.id}${q}`,put());me.a=a;me.b=b;save();if(me.sent.includes(day))await db(`/boards/${day}/scores/${me.id}${q}`,put())},
// Joins this device's houses with the account's. local = {day: 'score|combos|shape|late|house'}. The account's copy wins, except that a house built on its own day beats one from the archive.
// Returns every house, and the days to forget here: deleted on another device, or left by someone else's account
sync:local=>twice(async()=>{const id=me.id,c=await saved(id),gone=syn&&(syn.id!==id||syn.w!==c.w)?syn.s:[],days={...c.days},up={};
for(const d in local)if(!gone.includes(+d)&&(!days[d]||late(days[d])&&!late(local[d])))up['d'+d]={stringValue:days[d]=local[d]};
if(me?.id!==id)throw fail('signed-out');if(Object.keys(up).length)await c.put({w:int(c.w),...up},1);if(me?.id!==id)throw fail('signed-out');
mark({id,w:c.w,s:Object.keys(days).map(Number)});return{days,drop:gone.filter(d=>!days[d])}}),
// Deletes the saved houses. Other devices see the new count and drop theirs too
wipe:()=>twice(async()=>{const id=me.id,c=await saved(id);await c.put({w:int(c.w+1)});mark({id,w:c.w+1,s:[]})}),
// The days this device knows are safely in the account
held:()=>syn&&syn.id===me?.id?syn.s:[],
// Forgets the account on this device only. Scores stay on the board. moved: its houses have left this device too
signOut(moved){me=null;token='';save();if(moved)mark(null)},
// Deletes every score from every device, then the sign-in record. Always confirmed with a fresh Google sign-in, which Firebase requires too
async remove(){const u=await signIn();if(u.id!==me.id){token='';throw fail('other-account')}me.r=u.r;await db('/saves/'+me.id,{method:'DELETE'});
const f=(await db('/players/'+me.id).catch(e=>{if(e.status!==404)throw e;return{}})).fields,days=new Set([...me.sent,...(f?.d?.arrayValue?.values||[]).map(v=>+v.integerValue)]);
await Promise.all([...days].map(d=>db(`/boards/${d}/scores/${me.id}`,{method:'DELETE'})));me.sent=[];save();await db('/players/'+me.id,{method:'DELETE'});
await call('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+KEY,json({idToken:await auth()}));me=null;token='';save();mark(null)}}})();
