// Finds a 100-point house for every theme, house and twist, using the game's own scoring, and writes best.js.
// Run after changing items, themes, twists, layouts or scoring:  node tools/solve.js
// It stops after about a minute and keeps what it found: run it again until nothing is missing. --all starts over.
// node tools/solve.js --check only re-scores the lineups already in best.js.
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm'),{Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'best.js');
function game(){const any=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?function*(){}:k==='then'?undefined:any,set:()=>true,apply:()=>any,construct:()=>any});
const store={getItem:()=>null,setItem(){},removeItem(){}},box={document:any,localStorage:store,navigator:{},location:{hostname:''},addEventListener(){},matchMedia:()=>({matches:false}),setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},scrollTo(){},requestAnimationFrame(){},innerWidth:1200,console,performance,Image:any};box.window=box;vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(ROOT,'themes.js'),'utf8'),box);
const js=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').match(/<script>\{([\s\S]*)\}<\/script>/)[1];
vm.runInContext('{'+js+';window.G={get S(){return S},get L(){return L},judge,settle,D,TW,Y,LAY,open,room}}',box);return box.G}
const G=game(),D=G.D,special=new Set(G.Y.list.flatMap(t=>t.items));
const key=(th,l,tw)=>G.Y.list[th].id+l+tw;
function jobs(){const o=[];G.Y.list.forEach((t,th)=>G.LAY.forEach((_,l)=>['',...G.TW.map(t=>t.id).filter(i=>i!=='hurry')].forEach(tw=>{const ban=G.TW.find(x=>x.id===tw)?.ban;if(!ban||t.wish.every(w=>w.some(i=>!ban.includes(i))))o.push([th,l,tw])})));return o}
const start=(th,l,tw)=>G.open(th,1,1,G.TW.find(t=>t.id===tw)||null,l);
// How untidy a house looks: overlapping items, and small things left on the floor
function mess(P){const B=P.map(p=>{const d=D[p.i];return{p,k:d.k,r:G.room(p),x0:p.x-d.w/2,x1:p.x+d.w/2,y0:d.k==='ceil'?p.y:p.y-d.h,y1:d.k==='ceil'?p.y+d.h:p.y,a:d.w*d.h}});let m=0;
for(let i=0;i<B.length;i++){const a=B[i];if(a.k==='small'&&!a.p.on)m+=a.p.i==='cat'||a.p.i==='yarn'?.15:.8;for(let j=0;j<i;j++){const b=B[j];if(a.k==='rug'||b.k==='rug'){if(a.k===b.k&&a.r===b.r)m+=.6;continue}if(a.p.on===b.p.i||b.p.on===a.p.i)continue;const w=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),h=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);if(w>0&&h>0)m+=w*h/Math.min(a.a,b.a)*(a.k===b.k?2.5:1.2)}}return m}
function solve([th,l,tw],seed,ms){start(th,l,tw);const S=G.S,rooms=G.LAY[l].rooms,t=G.TW.find(x=>x.id===tw),R=Math.random,n=t?.max||12;
const pool=[...G.Y.list[th].items,...Object.keys(D).filter(i=>!special.has(i))].filter(i=>!t?.ban?.includes(i)&&!D[i].bad);
const build=g=>{S.p=[];for(const small of[0,1])for(const q of g)if((D[q.i].k==='small')==small){const p={i:q.i,x:q.x,y:q.y,f:0,on:''};S.p.push(p);G.settle(p,q.r);p.x=Math.round(p.x)}return S.p};
const rnd=i=>{const r=R()*rooms.length|0,[a,b,fy]=rooms[r];return{i,r,x:Math.round(a+R()*(b-a)),y:fy-(D[i].k==='wall'?14+R()*120:D[i].k==='small'?R()*140:0)}};
let win=null;const E=g=>{const p=build(g),s=G.judge().t,m=mess(p);return[s,m,s-m*(s===100||win?.8:.04)]};
let top=null,best=0;const until=Date.now()+ms;
for(let go=0;go<400&&!win&&Date.now()<until;go++){const re=top&&go%4!==3;let cur=(re?top:seed&&go<2?seed.filter(q=>pool.includes(q.i)):[]).slice(0,n).map(q=>({...q}));while(cur.length<n){const u=pool.filter(i=>!cur.some(a=>a.i===i));cur.push(rnd(u[R()*u.length|0]))}
let e=E(cur);const N=26000,hot=re?2.2:seed&&go<2?3:8;for(let it=0;it<N;it++){const T=hot*(1-it/N)**1.5+.12,nx=cur.slice(),k=R()*n|0,z=R();
if(z<.35){const u=pool.filter(i=>!nx.some(a=>a.i===i));const i=u[R()*u.length|0];nx[k]=R()<.5&&D[i].k===D[nx[k].i].k?{...nx[k],i}:rnd(i)}else if(z<.5)nx[k]=rnd(nx[k].i);else if(z<.6){const o=nx[R()*n|0];nx[k]={...nx[k],r:o.r,x:Math.round(o.x+R()*160-80),y:rooms[o.r][2]-(D[nx[k].i].k==='floor'?0:20+R()*120)}}else nx[k]={...nx[k],x:Math.round(nx[k].x+R()*90-45),y:nx[k].y+(D[nx[k].i].k==='floor'?0:R()*50-25)};
const c=E(nx);if(c[2]>=e[2]||R()<Math.exp((c[2]-e[2])/T)){cur=nx;e=c;if(c[0]===100&&(!win||c[1]<win.m)){win={m:c[1],g:cur,p:S.p.map(p=>({...p}))}}if(c[0]>=best){best=c[0];top=nx;solve.near=best}}}}
return win}
const line=p=>p.map(p=>[p.i,p.x,Math.round(p.y*10)/10,...(p.on?[p.on]:[])].join(',')).join(';');
const score=(j,s)=>{start(...j);G.S.p=s.split(';').map(r=>{const[i,x,y,on='']=r.split(',');return{i,x:+x,y:+y,f:0,on}});return G.judge().t};
module.exports={G,jobs,key,score,start};
if(!isMainThread){const{end,list,had}=workerData;{for(const j of list){if(Date.now()>end){parentPort.postMessage([key(...j),'','later']);continue}solve.near=0;const pre=key(j[0],j[1],''),from=had[pre]&&had[pre].split(';').map(r=>{const[i,x,y]=r.split(',');return{i,x:+x,y:+y}});if(from){start(j[0],j[1],'');for(const q of from)q.r=G.room({x:q.x,y:q.y-1})}
const w=solve(j,from,Math.max(2500,(end-Date.now())/(list.length-list.indexOf(j))));if(w&&!j[2])had[pre]=line(w.p);parentPort.postMessage([key(...j),w?line(w.p):'',w?w.m:solve.near])}}}
else if(require.main===module){
if(process.argv[2]==='--check'){const b={};vm.runInNewContext(fs.readFileSync(OUT,'utf8'),{window:b});const bad=jobs().filter(j=>!b.cozyBest[key(...j)]||score(j,b.cozyBest[key(...j)])!==100);console.log(jobs().length-bad.length+' of '+jobs().length+' lineups score 100',bad.map(j=>key(...j)).join(' '));process.exit(bad.length?1:0)}
const had={};if(fs.existsSync(OUT)&&process.argv[2]!=='--all'){const b={};vm.runInNewContext(fs.readFileSync(OUT,'utf8'),{window:b});for(const j of jobs()){const k=key(...j),v=b.cozyBest[k];if(v&&score(j,v)===100)had[k]=v}}
const groups=jobs().filter(j=>!had[key(...j)]).map(j=>[j]),W=Math.max(1,Math.min(8,os.cpus().length-3)),out={...had};let miss=[];const end=Date.now()+55000;
let live=W;for(let w=0;w<W;w++)new Worker(__filename,{workerData:{end,list:groups.filter((_,i)=>i%W===w).flat(),had}}).on('message',([k,v,m])=>{if(v)out[k]=v;else miss.push(k+':'+m)}).on('exit',()=>{if(--live)return;
fs.writeFileSync(OUT,'// Made by tools/solve.js. One 100-point house per theme, house and twist: item, x, y, what it sits on\nwindow.cozyBest='+JSON.stringify(out,Object.keys(out).sort(),0).replace(/","/g,'",\n"')+';\n');console.log(Object.keys(out).length+' solved. Missing: '+(miss.join(' ')||'none'))})}
