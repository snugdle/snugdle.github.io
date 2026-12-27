// Shared scoreboard on Firebase, using its plain web API. No sign-up: each player gets a random ID when they join.
// One document per player per day: boards/<day>/scores/<id> = {s: score, a, b: made-up name, h: house}. Access rules: firestore.rules
// This key only names the project. It is meant to be public; the rules decide what anyone may do.
window.cozyBoard=(()=>{
const KEY='AIzaSyBTrYZAizPu9TQS5r9L14PXwRYR1O4Iz4A',DOCS='projects/snugdle/databases/(default)/documents',API='https://firestore.googleapis.com/v1/';
const A=['Sleepy','Toasty','Fuzzy','Gentle','Drowsy','Snug','Mellow','Woolly','Rosy','Quiet','Merry','Dozy','Velvet','Maple','Honey','Tiny','Plump','Sunny','Misty','Cocoa','Dreamy','Cuddly','Happy','Humble','Jolly','Mossy','Nutty','Peachy','Silky','Tidy','Warm','Wooden'];
const B=['Badger','Bear','Otter','Hedgehog','Owl','Fox','Rabbit','Mouse','Robin','Mole','Squirrel','Penguin','Frog','Goose','Duckling','Lamb','Pony','Kitten','Puppy','Turtle','Wren','Moose','Beaver','Panda','Koala','Seal','Sparrow','Dormouse','Raccoon','Puffin','Llama','Snail'];
let me=null,token='',until=0;try{me=JSON.parse(localStorage.getItem('cozy-board'))}catch{}
const save=()=>{try{me?localStorage.setItem('cozy-board',JSON.stringify(me)):localStorage.removeItem('cozy-board')}catch{}},dice=()=>Math.random()*32|0;
async function call(url,opt={}){const r=await fetch(url,{...opt,signal:AbortSignal.timeout(10000)}),j=await r.json().catch(()=>({}));if(!r.ok){const e=Error(j.error?.message||'HTTP '+r.status);e.status=r.status;throw e}return j}
const json=o=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
async function signUp(){const j=await call('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+KEY,json({returnSecureToken:true}));token=j.idToken;until=Date.now()+(j.expiresIn-120)*1000;return{id:j.localId,r:j.refreshToken}}
async function auth(){if(token&&Date.now()<until)return token;
try{const j=await call('https://securetoken.googleapis.com/v1/token?key='+KEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(me.r)});token=j.id_token;until=Date.now()+(j.expires_in-120)*1000;me.r=j.refresh_token}
catch(e){if(e.status!==400)throw e;Object.assign(me,await signUp(),{sent:[]})}
save();return token}
const db=async(path,opt={})=>call(API+DOCS+path,{...opt,headers:{...opt.headers,Authorization:'Bearer '+await auth()}});
const int=v=>({integerValue:String(v)}),scores=[{collectionId:'scores'}],by=(op,v)=>({fieldFilter:{field:{fieldPath:'s'},op,value:int(v)}});
const count=async(day,where)=>{const r=await db(`/boards/${day}:runAggregationQuery`,json({structuredAggregationQuery:{structuredQuery:{from:scores,...(where?{where}:{})},aggregations:[{alias:'n',count:{}}]}}));return+r[0].result.aggregateFields.n.integerValue};
return{
joined:()=>!!me,id:()=>me?.id,name:(a=me?.a,b=me?.b)=>`${A[a]} ${B[b]}`,
async join(){const a=dice(),b=dice(),u=await signUp();me={...u,a,b,sent:[]};save()},
// The first house of the day is final: sending a second one is refused, which is fine
async send(day,s,h){if(me.sent.includes(day))return;await auth();try{await db(`/boards/${day}/scores?documentId=${me.id}`,json({fields:{s:int(s),a:int(me.a),b:int(me.b),h:{stringValue:h}}}))}catch(e){if(e.status!==409)throw e}me.sent.push(day);save()},
async read(day){await auth();const mine=await db(`/boards/${day}/scores/${me.id}`),s=+mine.fields.s.integerValue;
const [total,above,below,rows]=await Promise.all([count(day),count(day,by('GREATER_THAN',s)),count(day,by('LESS_THAN',s)),db(`/boards/${day}:runQuery`,json({structuredQuery:{from:scores,orderBy:[{field:{fieldPath:'s'},direction:'DESCENDING'}],limit:20}}))]);
return{s,total,above,below,rows:rows.filter(r=>r.document).map(({document:d})=>({id:d.name.split('/').pop(),s:+d.fields.s?.integerValue,a:+d.fields.a?.integerValue,b:+d.fields.b?.integerValue,h:d.fields.h?.stringValue||''})).filter(r=>A[r.a]&&B[r.b])}},
async rename(day){const a=dice(),b=dice();await db(`/boards/${day}/scores/${me.id}?updateMask.fieldPaths=a&updateMask.fieldPaths=b&currentDocument.exists=true`,{...json({fields:{a:int(a),b:int(b)}}),method:'PATCH'});me.a=a;me.b=b;save()},
async leave(){await auth();for(const d of [...me.sent]){await db(`/boards/${d}/scores/${me.id}`,{method:'DELETE'});me.sent=me.sent.filter(x=>x!==d);save()}
await call('https://identitytoolkit.googleapis.com/v1/accounts:delete?key='+KEY,json({idToken:token})).catch(()=>{});me=null;token='';save()}}})();
