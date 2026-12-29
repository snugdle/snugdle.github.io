// Finds a 100-point house for every theme, house and twist, using the game's own scoring, and writes best.js.
// Run after changing items, themes, twists, layouts or scoring:  node tools/solve.js
// It uses 3 processor cores, so the computer stays cool. CORES=8 node tools/solve.js is faster and hotter.
// It stops after about a minute and keeps what it found: run it again until nothing is missing. --all starts over.
// node tools/solve.js --check only re-scores the lineups already in best.js.
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm'),{Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'best.js');
function game(){const any=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?function*(){}:k==='then'?undefined:any,set:()=>true,apply:()=>any,construct:()=>any});
const store={getItem:()=>null,setItem(){},removeItem(){}},box={document:any,localStorage:store,navigator:{},location:{hostname:''},addEventListener(){},matchMedia:()=>({matches:false}),setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},scrollTo(){},requestAnimationFrame(){},innerWidth:1200,console,performance,Image:any};box.window=box;vm.createContext(box);
for(const f of['themes.js','items.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),box);
const js=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').match(/<script>\{([\s\S]*)\}<\/script>/)[1];
vm.runInContext('{'+js+';window.G={get S(){return S},get L(){return L},judge,settle,D,TW,Y,LAY,open:build,room,SEAT,FIRE,LOW,poolOf}}',box);return box.G}
const G=game(),D=G.D;
const key=(th,l,tw)=>G.Y.list[th].id+l+tw;
function jobs(){const o=[];G.Y.list.forEach((t,th)=>G.LAY.forEach((_,l)=>['',...G.TW.map(t=>t.id).filter(i=>i!=='hurry')].forEach(tw=>{const ban=G.TW.find(x=>x.id===tw)?.ban;if(!ban||t.wish.every(w=>w.some(i=>!ban.includes(i))))o.push([th,l,tw])})));return o}
const start=(th,l,tw)=>G.open(th,1,1,G.TW.find(t=>t.id===tw)||null,l);
// How odd a house looks. 0 is a room someone would really put together
const SURF=['table','coffee','desk','dresser','counter','piano','barrel','fireplace','bookcase','trunk','oven','cooler','nightstand','trolley','recordbox'],LAZE=['cat','teddy','bunny'],GROUND=['cat','yarn','pumpkin','foraged','letters','slippers','bunny'];
function mess(P){const seat=i=>G.SEAT.includes(i),B=P.map(p=>{const d=D[p.i];return{p,d,k:d.k,r:G.room(p),x0:p.x-d.w/2,x1:p.x+d.w/2,y0:d.k==='ceil'?p.y:p.y-(p.i==='stove'?90:d.h),y1:d.k==='ceil'?p.y+d.h:p.y}});let m=0;
const rooms=G.L.rooms,near=(a,b,d)=>a.r===b.r&&Math.abs(a.p.x-b.p.x)<=d,by=f=>B.filter(f),seats=by(b=>seat(b.p.i));
for(let i=0;i<B.length;i++){const a=B[i],id=a.p.i,fy=rooms[a.r][2];
if(a.k==='small'){const on=B.find(b=>b.p.i===a.p.on);if(!on)m+=GROUND.includes(id)?.3:2.5;else{if(LAZE.includes(id)?!seat(on.p.i)&&!['footstool','fireplace','cattree','pouf'].includes(on.p.i):!SURF.includes(on.p.i)&&!(id==='acorns'&&on.p.i==='logs'))m+=1.6;const over=Math.abs(a.p.x-on.p.x)+a.d.w/2-on.d.w/2;if(over>4)m+=.4+over/30;if(seat(on.p.i)&&on.p.i!=='bed'&&Math.abs(a.p.x-on.p.x)<40)m+=.5}}
if(a.k==='wall'){if(fy-a.y1<62)m+=.8;if(fy-a.y1>150)m+=.3}
if(a.k==='rug'&&!B.some(b=>b.k==='floor'&&near(a,b,60)))m+=1;
if(a.k==='rug')m+=Math.min(.6,...by(b=>b.k==='floor'&&b.r===a.r).map(b=>Math.abs(b.p.x-a.p.x)/150));
if(G.LOW.includes(id)&&!seats.some(b=>near(a,b,150)))m+=.9;
for(let j=0;j<i;j++){const b=B[j];if(a.k==='rug'||b.k==='rug'){if(a.k===b.k&&a.r===b.r)m+=1.5;continue}if(a.p.on===b.p.i||b.p.on===a.p.i)continue;
const w=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),h=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);if(w<=2||h<=2)continue;
const low=['coffee','footstool','pouf'],pair=low.includes(id)&&seat(b.p.i)&&b.p.i!=='bed'||low.includes(b.p.i)&&seat(id)&&id!=='bed';if(pair){m+=.1;continue}
m+=.35+3*w*h/Math.min((a.x1-a.x0)*(a.y1-a.y0),(b.x1-b.x0)*(b.y1-b.y0))}}
// every floor lived in, nothing doubled up
rooms.forEach(([x0,x1],r)=>{const f=by(b=>b.r===r&&b.k==='floor'),use=f.reduce((t,b)=>t+b.d.w,0)/(x1-x0);if(!f.length)m+=2.5;else if(use<.35)m+=(.35-use)*4;if(!by(b=>b.r===r&&(b.k==='wall'||b.k==='ceil')).length)m+=.7;const xs=f.map(b=>b.p.x);if(f.length>1&&Math.max(...xs)-Math.min(...xs)<(x1-x0)*.4)m+=.6});
if(by(b=>G.FIRE.includes(b.p.i)).length>1)m+=1.5;if(by(b=>b.k==='ceil').length>3)m+=.6;return m+Math.max(0,seats.length-3)*.5}
function solve([th,l,tw],seed,ms){start(th,l,tw);const S=G.S,rooms=G.LAY[l].rooms,t=G.TW.find(x=>x.id===tw),R=Math.random,n=t?.max||12;
const pool=G.poolOf(th,l,tw).filter(i=>!D[i].bad);
const build=g=>{S.p=[];for(const rank of[0,1,2])for(const q of g)if((D[q.i].k==='small'?2:G.LOW.includes(q.i)?1:0)===rank){const p={i:q.i,x:q.x,y:q.y,f:0,on:''};S.p.push(p);G.settle(p,q.r);p.x=Math.round(p.x)}return S.p};
const rnd=i=>{const r=R()*rooms.length|0,[a,b,fy]=rooms[r];return{i,r,x:Math.round(a+R()*(b-a)),y:fy-(D[i].k==='wall'?14+R()*120:D[i].k==='small'?R()*140:0)}};
let win=null;const E=g=>{const p=build(g),s=G.judge().t,m=mess(p);return[s,m,s-m*(win?1.6:.1)]};
let top=null,best=0;const until=Date.now()+ms;
for(let go=0;go<400&&Date.now()<until&&!(win&&win.m<.5);go++){const re=top&&go%4!==0;if(win&&re)top=win.g;let cur=(re?top:seed&&go<2?seed.filter(q=>pool.includes(q.i)):[]).slice(0,n).map(q=>({...q}));while(cur.length<n){const u=pool.filter(i=>!cur.some(a=>a.i===i));cur.push(rnd(u[R()*u.length|0]))}
let e=E(cur);
// Starting from a house that already scores 100: only nudge it, so it gets tidier without falling apart
const kept=!win&&e[0]===100;if(kept){win={m:e[1],g:cur,p:S.p.map(p=>({...p}))};top=cur;best=100;e=[100,e[1],100-e[1]*1.6]}
const N=26000,hot=re&&win?[.6,1.6,3][go%3]:kept?.8:re?1.6:seed&&go<2?3:8;for(let it=0;it<N;it++){const T=hot*(1-it/N)**1.5+.12,nx=cur.slice(),k=R()*n|0,z=R();
if(z<.35){const u=pool.filter(i=>!nx.some(a=>a.i===i));const i=u[R()*u.length|0];nx[k]=R()<.5&&D[i].k===D[nx[k].i].k?{...nx[k],i}:rnd(i)}else if(z<.5)nx[k]=rnd(nx[k].i);else if(z<.6){const o=nx[R()*n|0];nx[k]={...nx[k],r:o.r,x:Math.round(o.x+R()*160-80),y:rooms[o.r][2]-(D[nx[k].i].k==='floor'?0:20+R()*120)}}else nx[k]={...nx[k],x:Math.round(nx[k].x+R()*90-45),y:nx[k].y+(D[nx[k].i].k==='floor'?0:R()*50-25)};
const c=E(nx);if(!win&&c[0]===100){win={m:c[1],g:nx,p:S.p.map(p=>({...p}))};cur=nx;e=[c[0],c[1],100-c[1]*1.6];continue}
if(c[2]>=e[2]||R()<Math.exp((c[2]-e[2])/T)){cur=nx;e=c;if(c[0]===100&&(!win||c[1]<win.m)){win={m:c[1],g:cur,p:S.p.map(p=>({...p}))}}if(c[0]>=best){best=c[0];top=nx;solve.near=best}}}}
return win}
const line=p=>p.map(p=>[p.i,p.x,Math.round(p.y*10)/10,...(p.on?[p.on]:[])].join(',')).join(';');
const score=(j,s)=>{start(...j);G.S.p=s.split(';').map(r=>{const[i,x,y,on='']=r.split(',');return{i,x:+x,y:+y,f:0,on}});const pool=G.poolOf(...j);return G.S.p.every(p=>pool.includes(p.i))?G.judge().t:0};
module.exports={G,jobs,key,score,start};
if(!isMainThread){const{end,list,had}=workerData;{for(const j of list){if(Date.now()>end){parentPort.postMessage([key(...j),'','later']);continue}solve.near=0;const pre=key(j[0],j[1],''),was=had[key(...j)]||had[pre],from=was&&was.split(';').map(r=>{const[i,x,y]=r.split(',');return{i,x:+x,y:+y}});if(from){start(j[0],j[1],'');for(const q of from)q.r=G.room({x:q.x,y:q.y-1})}
const w=solve(j,from,Math.max(2500,(end-Date.now())/Math.min(list.length-list.indexOf(j),9)));if(w&&!j[2])had[pre]=line(w.p);parentPort.postMessage([key(...j),w?line(w.p):'',w?w.m:solve.near])}}}
else if(require.main===module){
if(process.argv[2]==='--check'){const b={};vm.runInNewContext(fs.readFileSync(OUT,'utf8'),{window:b});const bad=jobs().filter(j=>!b.cozyBest[key(...j)]||score(j,b.cozyBest[key(...j)])!==100);console.log(jobs().length-bad.length+' of '+jobs().length+' lineups score 100',bad.map(j=>key(...j)).join(' '));process.exit(bad.length?1:0)}
const had={},rough={};if(fs.existsSync(OUT)&&process.argv[2]!=='--all'){const b={};vm.runInNewContext(fs.readFileSync(OUT,'utf8'),{window:b});for(const j of jobs()){const k=key(...j),v=b.cozyBest[k];if(v&&score(j,v)===100){had[k]=v;rough[k]=mess(G.S.p)}}
if(process.argv[2]!=='--all')for(const j of jobs()){const k=key(...j),ban=G.TW.find(t=>t.id===j[2])?.ban||[],max=G.TW.find(t=>t.id===j[2])?.max||12;for(const i of jobs()){const v=had[key(...i)];if(i[0]!==j[0]||i[1]!==j[1]||!v||v.split(';').length>max||v.split(';').some(r=>ban.includes(r.split(',')[0])))continue;if(score(j,v)===100){const m=mess(G.S.p);if(!(m>=rough[k])){had[k]=v;rough[k]=m}}}}}
// Houses that are already found get tidied in a random order, so a few stubborn ones don't use up every run
const luck={};for(const j of jobs())luck[key(...j)]=Math.random();
const GOOD=+(process.argv[3]||1.2),todo=jobs().filter(j=>!had[key(...j)]||rough[key(...j)]>GOOD).sort((a,b)=>!!had[key(...a)]-!!had[key(...b)]||!!a[2]-!!b[2]&&(!had[key(...a)]||!had[key(...b)])||luck[key(...b)]-luck[key(...a)]),groups=todo.map(j=>[j]),W=Math.max(1,Math.min(+process.env.CORES||3,os.cpus().length-3)),out={...had};let miss=[];const end=Date.now()+55000;
let live=W;for(let w=0;w<W;w++)new Worker(__filename,{workerData:{end,list:groups.filter((_,i)=>i%W===w).flat(),had}}).on('message',([k,v,m])=>{if(v){if(!(m>=rough[k])){out[k]=v;rough[k]=m}}else if(!out[k])miss.push(k+':'+m)}).on('exit',()=>{if(--live)return;
fs.writeFileSync(OUT,'// Made by tools/solve.js. One 100-point house per theme, house and twist: item, x, y, what it sits on\nwindow.cozyBest='+JSON.stringify(out,Object.keys(out).sort(),0).replace(/","/g,'",\n"')+';\n');console.log(Object.keys(out).length+' solved. Missing: '+(miss.length>20?miss.length+', run it again':miss.join(' ')||'none')+'. Oddness: '+(v=>`median ${v[v.length>>1].toFixed(2)}, worst ${v.at(-1).toFixed(2)}, over ${GOOD}: ${v.filter(x=>x>GOOD).length}`)(Object.values(rough).sort((a,b)=>a-b)))})}
