// Pizarra Anemática: presentación + pizarra con lápiz, graficadora animada y salas en vivo con Firebase.
import { firebaseConfig, IA_URL } from "./config.js";
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const W=1600,H=900,KEY='pizarra-hud-v1';
const PAPERS=[['blanco','Blanco','#fff'],['renglones','Renglones','repeating-linear-gradient(#fff 0 14px,#9cc4ec 14px 16px)'],['cuadricula','Cuadrícula','#fff linear-gradient(#cfe0dc 1px,transparent 1px) 0 0/14px 14px'],['oscuro','Oscuro','#0b2b30']];
const INK=['#14202b','#ffffff','#2f8cff','#0e8a6a','#ff4fa3'],SIZES=[['Fino',3],['Medio',6],['Grueso',11]],FC=['#36e08a','#3aa0ff','#ff4fa3','#7ef0ff'];
const DEMO=()=>[
 {id:uid(),type:'title',paper:'oscuro',kicker:'Cálculo diferencial',title:'La derivada',subtitle:'Misión 1: de la recta secante a la recta tangente'},
 {id:uid(),type:'text',paper:'blanco',title:'¿Qué mide la derivada?',bullets:['La rapidez con la que cambia una cantidad','Geométricamente, la pendiente de la recta tangente','Se construye como el límite de pendientes secantes'],formula:"f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}",note:''},
 {id:uid(),type:'graph',paper:'cuadricula',title:'Mírala moverse',fns:['x^2','sin(x)'],mode:'tangente',note:'Activa Tangente: la pendiente cambia punto a punto. Arrastra para mover la vista.'},
 {id:uid(),type:'text',paper:'renglones',title:'Ejercicio',bullets:['Calcula $f\'(x)$ para $f(x)=x^2$ usando la definición'],formula:'',note:'Resuelve en los renglones con el lápiz'},
 {id:uid(),type:'board',paper:'cuadricula',title:'Pizarrón'}];

/* ---------- compilador de funciones de calculadora ---------- */
const FN={sin:'sin',cos:'cos',tan:'tan',asin:'asin',acos:'acos',atan:'atan',sqrt:'sqrt',abs:'abs',exp:'exp',ln:'log',log:'log10',floor:'floor',ceil:'ceil',sinh:'sinh',cosh:'cosh',tanh:'tanh',sec:'sec',csc:'csc',cot:'cot',sen:'sin',raiz:'sqrt'};
const F={...Object.fromEntries(Object.entries(FN).filter(([k,v])=>Math[v]).map(([k,v])=>[k,Math[v]])),sec:x=>1/Math.cos(x),csc:x=>1/Math.sin(x),cot:x=>1/Math.tan(x)};
function compile(src){
 const s=String(src).toLowerCase().replace(/\s+/g,'').replace(/^(y|f\(x\))=/,'').replace(/π/g,'pi').replace(/·|×/g,'*').replace(/−/g,'-').replace(/²/g,'^2').replace(/³/g,'^3');
 if(!s||s.length>120||!/^[0-9a-z+\-*/^().]*$/.test(s))throw Error('Caracteres no válidos');
 const tk=[];let i=0;
 while(i<s.length){const c=s[i];
  if(/[0-9.]/.test(c)){let j=i;while(j<s.length&&/[0-9.]/.test(s[j]))j++;tk.push(['n',s.slice(i,j)]);i=j;continue}
  if(/[a-z]/.test(c)){const m=Object.keys(F).sort((a,b)=>b.length-a.length).find(k=>s.startsWith(k,i));
   if(m){tk.push(['f',m]);i+=m.length;continue}
   if(s.startsWith('pi',i)){tk.push(['n','Math.PI']);i+=2;continue}
   if(c==='x'){tk.push(['x','x']);i++;continue}
   if(c==='e'){tk.push(['n','Math.E']);i++;continue}
   throw Error('No conozco "'+s.slice(i,i+4)+'"')}
  tk.push(['o',c]);i++}
 let out='',prev=null,depth=0;
 for(const t of tk){
  const val=t[0]==='n'||t[0]==='x'||(t[0]==='o'&&t[1]===')'),startsVal=t[0]!=='o'||t[1]==='(';
  if(prev&&(prev[0]==='n'||prev[0]==='x'||(prev[0]==='o'&&prev[1]===')'))&&startsVal)out+='*';
  if(t[0]==='f'){out+='F.'+t[1];prev=t;continue}
  if(t[0]==='o'){if(t[1]==='(')depth++;if(t[1]===')')depth--;if(depth<0)throw Error('Paréntesis');
   if(t[1]==='-'&&prev&&prev[0]==='o'&&prev[1]==='^'){out+='-';prev=['o','-'];continue}
   if(t[1]==='-'&&(!prev||(prev[0]==='o'&&prev[1]!==')'))){out+='(-1)*';prev=['o','*'];continue}
   out+=t[1]==='^'?'**':t[1];prev=t;continue}
  out+=t[1];prev=t}
 if(depth)throw Error('Paréntesis sin cerrar');
 const fn=new Function('x','F','"use strict";return '+out);fn(1.234,F);return x=>fn(x,F)}

/* ---------- estado ---------- */
let deck=DEMO(),cur=0,tool='view',color=INK[2],si=0,palm=false,scale=1,k=1;
const strokes=new Map(),mine=[],tmp={};
let fb=null,sala=null,admin=true,follow=true,live=null,canWrite=true;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&Array.isArray(s.deck)&&s.deck.length){deck=s.deck;(s.ink||[]).forEach(o=>strokes.set(o.id,o))}}catch(e){}
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify({deck,ink:sala?[]:[...strokes.values()]}))}catch(e){}}
const ofSlide=id=>[...strokes.values()].filter(s=>s.slide===id).sort((a,b)=>a.o-b.o);
const slide=()=>deck[cur];

/* ---------- láminas ---------- */
const stage=$('#stage'),wrap=$('#wrap'),box=$('#slides'),cv=$('#ink'),ctx=cv.getContext('2d');
function sky(){let r='',x=0,n=0;while(x<1600){const w=50+((n*37)%70),h=80+((n*53)%170);r+=`<rect x="${x}" y="${330-h}" width="${w}" height="${h}"/>`;for(let y=330-h+16;y<320;y+=26)for(let wx=x+10;wx<x+w-12;wx+=18)if((wx+y+n)%3)r+=`<rect x="${wx}" y="${y}" width="6" height="9" fill="#2f8cff" opacity=".35"/>`;x+=w+6;n++}
 const palm=(px,s)=>`<g transform="translate(${px} 330) scale(${s})"><path d="M0 0 C 6 -80 18 -150 10 -230" stroke="#020a0c" stroke-width="12" fill="none"/><g fill="#020a0c"><path d="M10 -230 C -40 -250 -90 -230 -120 -190 C -80 -215 -40 -220 10 -225z"/><path d="M10 -230 C 60 -260 110 -240 140 -200 C 100 -225 60 -228 10 -225z"/><path d="M10 -230 C -10 -280 -60 -300 -90 -290 C -50 -280 -20 -260 10 -228z"/><path d="M10 -230 C 40 -290 90 -300 120 -280 C 80 -280 50 -260 10 -228z"/></g></g>`;
 return `<svg class="sky" viewBox="0 0 1600 330" preserveAspectRatio="none"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#36c46a" stop-opacity="0"/><stop offset="1" stop-color="#36c46a" stop-opacity=".25"/></linearGradient></defs><rect width="1600" height="330" fill="url(#sg)"/><g fill="#03141a">${r}</g>${palm(1180,1)}${palm(1320,.8)}${palm(1450,1.15)}</svg>`}
function slideHTML(s){
 const p='p-'+(s.paper||'blanco'),note=s.note?`<div class="note">${esc(s.note)}</div>`:'';
 if(s.type==='title')return `<section class="slide ${p}">${sky()}<div class="ttl"><p class="kick out">${esc(s.kicker)}</p><h1>${esc(s.title)}</h1><p class="sub">${esc(s.subtitle)}</p></div></section>`;
 const h=s.title?`<h2>${esc(s.title)}</h2>`:'';
 if(s.type==='graph')return `<section class="slide ${p}" data-id="${s.id}">${h}<div class="gside ui"><p>${esc(s.note)}</p><div class="fin"><input placeholder="f(x) = x^3 - 2x" aria-label="Nueva función"><button>+</button></div><div class="chips"></div></div><div class="gbox ui"><canvas></canvas><div class="gctl">${[['play','▶ Animar'],['recorrido','Recorrido'],['tangente','Tangente'],['area','Área'],['zin','+'],['zout','−'],['home','⟲']].map(([a,t])=>`<button class="hb" data-a="${a}">${t}</button>`).join('')}</div></div></section>`;
 if(s.type==='board')return `<section class="slide ${p}">${s.title?`<h2 style="opacity:.35">${esc(s.title)}</h2>`:''}</section>`;
 return `<section class="slide ${p}">${h}<ul>${(s.bullets||[]).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>${s.formula?`<div class="fx">$$${esc(s.formula)}$$</div>`:''}${note}</section>`}
const plots={};
function render(){Object.values(plots).forEach(p=>p.stop());for(const k in plots)delete plots[k];
 box.innerHTML=deck.map(slideHTML).join('');
 box.querySelectorAll('.slide[data-id]').forEach(el=>{const s=deck.find(d=>d.id===el.dataset.id);if(s)plots[s.id]=makePlot(el,s)});
 try{window.MathJax&&MathJax.typesetPromise&&MathJax.typesetPromise([box])}catch(e){}
 radarDots();show(Math.min(cur,deck.length-1),true)}

/* ---------- graficadora ---------- */
function makePlot(el,s){
 const gb=el.querySelector('.gbox'),c=gb.querySelector('canvas'),g=c.getContext('2d'),GW=900,GH=620;
 let view={cx:0,cy:1,u:70},fns=[],sel=0,t0=performance.now(),raf=0,run=false;
 const modes=new Set(s.mode?[s.mode]:[]);
 function compileAll(){fns=(s.fns||[]).map((src,i)=>{try{return{src,f:compile(src),col:FC[i%FC.length]}}catch(e){return null}}).filter(Boolean);if(sel>=fns.length)sel=0;chips()}
 function chips(){const ch=el.querySelector('.chips');ch.innerHTML=fns.map((f,i)=>`<div class="chip${i===sel?' sel':''}" data-i="${i}"><i style="background:${f.col}"></i><span></span><b data-x="${i}" title="Quitar">×</b></div>`).join('');ch.querySelectorAll('.chip span').forEach((sp,i)=>sp.textContent='f(x) = '+fns[i].src)}
 function size(){c.width=Math.round(GW*k);c.height=Math.round(GH*k);c.style.width=GW+'px';c.style.height=GH+'px'}
 const X=x=>GW/2+(x-view.cx)*view.u,Y=y=>GH/2-(y-view.cy)*view.u,IX=px=>view.cx+(px-GW/2)/view.u;
 function step(){const r=70/view.u,p=10**Math.floor(Math.log10(r));return [1,2,5,10].map(m=>m*p).find(v=>v>=r)}
 function draw(now){
  g.setTransform(k,0,0,k,0,0);const bg=g.createRadialGradient(GW*.3,GH*.2,40,GW/2,GH/2,GW*.8);bg.addColorStop(0,'#0b2a32');bg.addColorStop(1,'#02090c');g.fillStyle=bg;g.fillRect(0,0,GW,GH);
  const st=step(),x0=IX(0),x1=IX(GW),y0=view.cy-GH/2/view.u,y1=view.cy+GH/2/view.u;
  g.lineWidth=1;for(let i=0;i<2;i++){const s2=i?st:st/5;g.strokeStyle=i?'rgba(140,255,210,.14)':'rgba(140,255,210,.05)';g.beginPath();for(let x=Math.ceil(x0/s2)*s2;x<=x1;x+=s2){g.moveTo(X(x),0);g.lineTo(X(x),GH)}for(let y=Math.ceil(y0/s2)*s2;y<=y1;y+=s2){g.moveTo(0,Y(y));g.lineTo(GW,Y(y))}g.stroke()}
  g.strokeStyle='rgba(200,255,235,.6)';g.lineWidth=2;g.beginPath();g.moveTo(0,Y(0));g.lineTo(GW,Y(0));g.moveTo(X(0),0);g.lineTo(X(0),GH);g.stroke();
  g.fillStyle='rgba(180,230,215,.75)';g.font='15px Lexend';const ax=Math.min(GH-8,Math.max(16,Y(0)+18)),ay=Math.min(GW-30,Math.max(6,X(0)+6));
  const fmt=v=>+v.toFixed(6)+'';for(let x=Math.ceil(x0/st)*st;x<=x1;x+=st)if(Math.abs(x)>st/2)g.fillText(fmt(x),X(x)+4,ax);for(let y=Math.ceil(y0/st)*st;y<=y1;y+=st)if(Math.abs(y)>st/2)g.fillText(fmt(y),ay,Y(y)-4);
  const T=(now-t0)/1000;let busy=false;
  fns.forEach((fo,i)=>{const prog=Math.min(1,Math.max(0,(T-i*.45)/1.6));if(prog<1)busy=true;const lim=GW*prog;
   g.save();g.beginPath();let on=false,last=null,head=null;
   for(let px=0;px<=lim;px+=2){const x=IX(px),y=fo.f(x),py=Y(y);if(!isFinite(py)||Math.abs(py)>GH*6||(last!==null&&Math.abs(py-last)>GH)){on=false;last=null;continue}on?g.lineTo(px,py):g.moveTo(px,py);on=true;last=py;head=[px,py]}
   g.strokeStyle=fo.col;g.shadowColor=fo.col;g.shadowBlur=22;g.lineWidth=5;g.lineJoin='round';g.stroke();g.shadowBlur=0;g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.6;g.stroke();
   if(prog<1&&head){g.fillStyle='#fff';g.shadowColor=fo.col;g.shadowBlur=30;g.beginPath();g.arc(head[0],head[1],7,0,7);g.fill()}g.restore()});
  const fo=fns[sel];
  if(fo&&!busy&&modes.size){
   let va=-1,vb=-1;for(let px=20;px<=GW-20;px+=4){const yy=Y(fo.f(IX(px)));if(isFinite(yy)&&yy>30&&yy<GH-70){if(va<0)va=px;vb=px}}if(va<0){va=GW*.1;vb=GW*.9}
   const ph=(T%8)/8,u=ph<.5?ph*2:2-ph*2,xm=IX(va+u*(vb-va)),ym=fo.f(xm),d=(fo.f(xm+1e-4)-fo.f(xm-1e-4))/2e-4;
   if(modes.has('area')){const a=view.cx-2.5,b=a+Math.min(5,(T%6)/6*7);g.save();g.beginPath();g.moveTo(X(a),Y(0));for(let x=a;x<=b;x+=1/view.u){const y=fo.f(x);if(isFinite(y))g.lineTo(X(x),Y(y))}g.lineTo(X(b),Y(0));g.closePath();const gr=g.createLinearGradient(0,0,0,GH);gr.addColorStop(0,fo.col+'88');gr.addColorStop(1,fo.col+'11');g.fillStyle=gr;g.fill();g.restore();
    let sum=0;const n=200,h=(b-a)/n;for(let j=0;j<=n;j++){const y=fo.f(a+j*h);if(isFinite(y))sum+=y*(j===0||j===n?1:j%2?4:2)}tag(X(b)+10,Y(fo.f(b)||0)-10,'∫ ≈ '+(sum*h/3).toFixed(3),fo.col)}
   if(isFinite(ym)&&(modes.has('recorrido')||modes.has('tangente'))){
    if(modes.has('tangente')&&isFinite(d)){g.save();g.strokeStyle='#ffffff';g.shadowColor='#9cc8ff';g.shadowBlur=14;g.lineWidth=2.5;g.beginPath();const L=4;g.moveTo(X(xm-L),Y(ym-d*L));g.lineTo(X(xm+L),Y(ym+d*L));g.stroke();g.restore();tag(X(xm)+14,Y(ym)+34,'m = '+d.toFixed(2),'#9cc8ff')}
    g.save();g.setLineDash([6,6]);g.strokeStyle='rgba(255,255,255,.45)';g.beginPath();g.moveTo(X(xm),Y(ym));g.lineTo(X(xm),Y(0));g.moveTo(X(xm),Y(ym));g.lineTo(X(0),Y(ym));g.stroke();g.restore();
    g.save();g.fillStyle='#fff';g.shadowColor=fo.col;g.shadowBlur=26;g.beginPath();g.arc(X(xm),Y(ym),8,0,7);g.fill();g.restore();
    tag(X(xm)+14,Y(ym)-14,`(${xm.toFixed(2)}, ${ym.toFixed(2)})`,fo.col)}}
  if(run)raf=requestAnimationFrame(draw)}
 function tag(x,y,t,col){g.save();g.font='600 18px Lexend';const w=g.measureText(t).width+16;x=Math.min(GW-w-6,Math.max(6,x));y=Math.min(GH-60,Math.max(26,y));g.fillStyle='rgba(0,0,0,.78)';g.fillRect(x,y-22,w,30);g.strokeStyle=col;g.strokeRect(x,y-22,w,30);g.fillStyle='#fff';g.fillText(t,x+8,y-1);g.restore()}
 function btns(){gb.querySelectorAll('[data-a]').forEach(b=>b.classList.toggle('on',modes.has(b.dataset.a)))}
 gb.querySelector('.gctl').addEventListener('click',e=>{const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
  if(a==='play')t0=performance.now();else if(a==='zin')view.u*=1.4;else if(a==='zout')view.u/=1.4;else if(a==='home')view={cx:0,cy:1,u:70};
  else{modes.has(a)?modes.delete(a):modes.add(a);s.mode=[...modes][0]||'';commit()}btns()});
 let drag=null;
 c.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,view.cx,view.cy];c.setPointerCapture(e.pointerId);c.style.cursor='grabbing'});
 c.addEventListener('pointermove',e=>{if(!drag)return;const r=c.getBoundingClientRect(),f=GW/r.width;view.cx=drag[2]-(e.clientX-drag[0])*f/view.u;view.cy=drag[3]+(e.clientY-drag[1])*f/view.u});
 c.addEventListener('pointerup',()=>{drag=null;c.style.cursor='grab'});
 c.addEventListener('wheel',e=>{e.preventDefault();view.u*=e.deltaY<0?1.12:1/1.12},{passive:false});
 const inp=el.querySelector('.fin input');
 const addFn=()=>{const v=inp.value.trim();if(!v)return;try{compile(v);s.fns=[...(s.fns||[]),v].slice(0,4);inp.value='';compileAll();sel=fns.length-1;t0=performance.now();commit()}catch(err){help('Función no válida: '+err.message)}};
 el.querySelector('.fin button').onclick=addFn;inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')addFn()});
 el.querySelector('.chips').addEventListener('click',e=>{const x=e.target.dataset.x;if(x!==undefined){s.fns.splice(+x,1);compileAll();commit();return}const ch=e.target.closest('.chip');if(ch){sel=+ch.dataset.i;chips()}});
 compileAll();btns();size();
 return{start(){if(run)return;run=true;t0=performance.now();raf=requestAnimationFrame(draw)},stop(){run=false;cancelAnimationFrame(raf)},size(){size();if(!run)draw(performance.now())}}}

/* ---------- escalado y tinta ---------- */
function fit(){const r=wrap.getBoundingClientRect(),pad=Math.min(16,r.width*.02);scale=Math.min((r.width-pad*2)/W,(r.height-pad*2)/H);
 stage.style.transform=`translate(${(r.width-W*scale)/2}px,${(r.height-H*scale)/2}px) scale(${scale})`;k=Math.max(1,scale*(window.devicePixelRatio||1));
 cv.width=Math.round(W*k);cv.height=Math.round(H*k);cv.style.width=W+'px';cv.style.height=H+'px';ctx.setTransform(k,0,0,k,0,0);Object.values(plots).forEach(p=>p.size());draw()}
function seg(s,from){const p=s.p;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=s.c;
 for(let i=Math.max(1,from);i<p.length;i++){const a=p[i-1],b=p[i],z=p[i-2]||a;ctx.lineWidth=s.w*(a[2]+b[2])/2;ctx.beginPath();
  ctx.moveTo(i===1?a[0]:(z[0]+a[0])/2,i===1?a[1]:(z[1]+a[1])/2);ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);if(i===p.length-1)ctx.lineTo(b[0],b[1]);ctx.stroke()}}
function drawStroke(s){if(!s.p||!s.p.length)return;
 if(s.t==='hl'){ctx.globalAlpha=.32;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=s.c;ctx.lineWidth=s.w*4;ctx.beginPath();ctx.moveTo(s.p[0][0],s.p[0][1]);for(const q of s.p)ctx.lineTo(q[0],q[1]);ctx.stroke();ctx.globalAlpha=1;return}
 if(s.p.length===1){ctx.fillStyle=s.c;ctx.beginPath();ctx.arc(s.p[0][0],s.p[0][1],s.w*s.p[0][2]/2+.5,0,7);ctx.fill();return}seg(s,1)}
function draw(){ctx.clearRect(0,0,W,H);const id=slide()&&slide().id;for(const s of ofSlide(id))drawStroke(s);for(const s of Object.values(tmp))if(s.slide===id)drawStroke(s);if(live)drawStroke(live);$('#ammo').textContent=ofSlide(id).length}
// Un trazo viaja como texto compacto "x,y,presión;x,y,presión;..." para que quepa bien en Firebase.
const enc=p=>p.map(q=>Math.round(q[0])+','+Math.round(q[1])+','+Math.round(q[2]*100)).join(';');
const dec=t=>String(t||'').split(';').map(z=>z.split(',').map(Number)).filter(a=>a.length===3&&a.every(isFinite)).map(a=>[a[0],a[1],a[2]/100]);
const pack=s=>({by:s.by||'',c:s.c,w:s.w,t:s.t,o:s.o,p:enc(s.p)});
const unpack=(id,slideId,d)=>({id,slide:String(slideId),by:String(d.by||''),c:/^#[0-9a-f]{6}$/i.test(d.c)?d.c:'#14202b',w:Math.min(20,+d.w||3),t:d.t==='hl'?'hl':'pen',o:+d.o||0,p:dec(d.p)});
function addStroke(s){strokes.set(s.id,s);mine.push(s.id);if(sala)net.addStroke(s);else saveLocal()}
function delStrokes(ids){ids.forEach(id=>{const s=strokes.get(id);if(!s)return;if(sala&&!admin&&s.by&&s.by!==fb.uid)return;strokes.delete(id);if(sala)net.delStroke(s)});if(!sala)saveLocal();draw()}
function pt(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]}
const press=e=>e.pointerType==='pen'?Math.max(.15,e.pressure||.5)*1.6:1;
function erase(x,y){const hit=ofSlide(slide().id).filter(s=>s.p.some(q=>Math.hypot(q[0]-x,q[1]-y)<18+s.w*(s.t==='hl'?2:.5))).map(s=>s.id);if(hit.length)delStrokes(hit)}
let sx=null,lastEmit=0;
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='pen'&&!palm){palm=true;syncPalm()}
 if(palm&&e.pointerType==='touch'){sx=e.clientX;return}
 cv.setPointerCapture(e.pointerId);const[x,y]=pt(e);
 if(tool==='er'){live={t:'er'};erase(x,y);return}
 if(sala&&!canWrite){help('El profe pausó la escritura');live=null;return}
 live={id:uid(),slide:slide().id,by:fb?fb.uid:'',t:tool,c:color,w:SIZES[si][1],o:Date.now(),p:[[x,y,press(e)]]};draw()});
cv.addEventListener('pointermove',e=>{if(!live)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];
 for(const ev of evs){const[x,y]=pt(ev);if(live.t==='er'){erase(x,y);continue}const l=live.p[live.p.length-1];if(Math.hypot(x-l[0],y-l[1])>.8)live.p.push([x,y,l[2]*.6+press(ev)*.4])}
 if(live.t!=='er'){draw();if(performance.now()-lastEmit>90)stream(false)}});
function stream(done){if(!sala||!live||live.t==='er')return;lastEmit=performance.now();net.liveStroke(live,done)}
function end(e){if(sx!==null&&e.pointerType==='touch'){const dx=e.clientX-sx;sx=null;if(Math.abs(dx)>60)show(cur+(dx<0?1:-1));return}
 if(!live)return;if(live.t!=='er'){stream(true);addStroke(live)}live=null;draw()}
cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
let vx=null;
stage.addEventListener('pointerdown',e=>{vx=(tool==='view'&&!e.target.closest('.ui'))?e.clientX:null});
stage.addEventListener('pointerup',e=>{if(vx===null)return;const dx=e.clientX-vx;vx=null;if(Math.abs(dx)>50)show(cur+(dx<0?1:-1));else{const r=stage.getBoundingClientRect();show(cur+(e.clientX>r.left+r.width/2?1:-1))}});

/* ---------- HUD ---------- */
const ICON={view:'<path d="M5 3l14 9-6 1-3 6z"/>',pen:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>',hl:'<path d="M9 15l-4 5h6l2-2M8 14l7-10 5 4-8 10z"/>',er:'<path d="M8 20h12M5 15l8-9 6 6-7 8H9z"/>'};
function setTool(t){tool=t;stage.classList.toggle('view',t==='view');$$('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('#wicon').innerHTML=ICON[t]}
let ht;function help(t){const h=$('#help');h.textContent=t;h.classList.add('on');clearTimeout(ht);ht=setTimeout(()=>h.classList.remove('on'),3200)}
let mt,won=false;function mission(t,sub){const m=$('#mission');m.textContent=t;if(sub){const s=document.createElement('small');s.textContent=sub;m.appendChild(s)}m.classList.add('on');clearTimeout(mt);mt=setTimeout(()=>m.classList.remove('on'),2200)}
function radarDots(){const r=$('#radar');r.querySelectorAll('.dot').forEach(d=>d.remove());deck.forEach((s,i)=>{const a=-Math.PI/2+i/deck.length*Math.PI*2,d=document.createElement('span');d.className='dot';d.style.left=50+38*Math.cos(a)+'%';d.style.top=50+38*Math.sin(a)+'%';d.dataset.i=i;r.appendChild(d)})}
$('#radar').onclick=e=>{const i=e.target.dataset.i;show(i!==undefined?+i:cur+1)};
function hud(){const n=deck.length,p=x=>String(x).padStart(2,'0');$('#pos').textContent=`${cur+1} / ${n}`;$('#money').textContent=`${p(cur+1)}/${p(n)}`;$('#prog').style.width=(n>1?cur/(n-1)*100:100)+'%';$$('#radar .dot').forEach(d=>d.classList.toggle('cur',+d.dataset.i===cur))}
setInterval(()=>{const d=new Date();$('#clock').textContent=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')},1000);
function show(i,quiet){const prev=cur;cur=Math.max(0,Math.min(deck.length-1,i));$$('.slide').forEach((s,j)=>s.classList.toggle('on',j===cur));
 Object.entries(plots).forEach(([id,p])=>id===slide().id?p.start():p.stop());hud();draw();
 if(!quiet&&prev!==cur){if(cur===deck.length-1&&deck.length>1&&!won){won=true;mission('¡Clase superada!','RESPETO +')}else if(slide().title&&slide().type!=='board')mission(slide().title)}
 if(admin&&sala&&!quiet)pushState()}
$$('[data-t]').forEach(b=>b.onclick=()=>setTool(b.dataset.t));
$('#sws').innerHTML=INK.map((c,i)=>`<button class="sw${c===color?' on':''}" data-c="${i}" style="background:${c}" aria-label="Color ${i+1}"></button>`).join('');
$$('.sw').forEach(b=>b.onclick=()=>{color=INK[+b.dataset.c];$$('.sw').forEach(x=>x.classList.toggle('on',x===b));if(tool==='view'||tool==='er')setTool('pen')});
$('#size').onclick=()=>{si=(si+1)%SIZES.length;$('#size').textContent=SIZES[si][0]};
function undo(){const id=slide().id;for(let i=mine.length-1;i>=0;i--){const s=strokes.get(mine[i]);if(s&&s.slide===id){mine.splice(i,1);delStrokes([s.id]);return}}}
$('#undo').onclick=undo;
let armed=0;$('#clear').onclick=()=>{const b=$('#clear');if(!armed){armed=1;b.classList.add('on');help('Toca otra vez para limpiar la lámina');setTimeout(()=>{armed=0;b.classList.remove('on')},2000);return}armed=0;b.classList.remove('on');delStrokes(ofSlide(slide().id).map(s=>s.id))};
function setPaper(p){slide().paper=p;const el=$$('.slide')[cur];el.className=el.className.replace(/p-\w+/,'p-'+p);paperBtns();commit()}
$('#paper').onclick=()=>{const order=PAPERS.map(p=>p[0]),nx=order[(order.indexOf(slide().paper||'blanco')+1)%order.length];setPaper(nx);help('Fondo: '+PAPERS.find(p=>p[0]===nx)[1])};
function paperBtns(){$('#papers').innerHTML=PAPERS.map(([id,t,bg])=>`<button data-pp="${id}" class="${(slide().paper||'blanco')===id?'on':''}" style="background:${bg};${id==='oscuro'?'color:#fff':''}">${t}</button>`).join('');$$('[data-pp]').forEach(b=>b.onclick=()=>setPaper(b.dataset.pp))}
function insert(s){deck.splice(cur+1,0,s);commit();render();show(cur+1)}
$('#add').onclick=()=>{insert({id:uid(),type:'board',paper:'renglones',title:''});setTool('pen')};
$('#addg').onclick=()=>{insert({id:uid(),type:'graph',paper:'cuadricula',title:'Graficadora',fns:['x^2'],mode:'recorrido',note:'Escribe una función y presiona +.'});setTimeout(()=>{const i=$$('.slide')[cur].querySelector('.fin input');i&&i.focus()},300)};
function syncPalm(){$('#palm').classList.toggle('on',palm)}$('#palm').onclick=()=>{palm=!palm;syncPalm();help(palm?'Solo el stylus escribe; con el dedo pasas láminas':'El dedo también escribe')};
$('#prev').onclick=()=>show(cur-1);$('#next').onclick=()=>show(cur+1);
const menu=$('#menu');function openMenu(){paperBtns();menu.classList.add('on')}
$('#openmenu').onclick=openMenu;$('#resume').onclick=()=>menu.classList.remove('on');
$$('.mi[data-p]').forEach(b=>b.onclick=()=>{$$('.mi').forEach(x=>x.classList.toggle('on',x===b));$$('.pane').forEach(p=>p.classList.toggle('on',p.id===b.dataset.p))});
$('#fs').onclick=()=>{try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>help('Tu navegador no permite pantalla completa aquí'))}catch(e){}};
let ra=0;$('#reset').onclick=()=>{if(!ra){ra=1;$('#reset').textContent='¿Seguro? Toca otra vez';setTimeout(()=>{ra=0;$('#reset').textContent='Reiniciar demo'},2500);return}ra=0;$('#reset').textContent='Reiniciar demo';deck=DEMO();cur=0;won=false;if(!sala)strokes.clear();commit();render();menu.classList.remove('on')};
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,textarea'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
 const kk=e.key.toLowerCase();if(kk==='escape'){menu.classList.contains('on')?menu.classList.remove('on'):openMenu();return}if(menu.classList.contains('on'))return;
 if(kk==='arrowright'||kk===' '||kk==='pagedown')show(cur+1);else if(kk==='arrowleft'||kk==='pageup')show(cur-1);else if(kk==='p')setTool('pen');else if(kk==='h')setTool('hl');else if(kk==='e')setTool('er');else if(kk==='v')setTool('view');else if(kk==='m')openMenu()});

/* ---------- armar presentación ---------- */
const str=(v,n)=>String(v??'').slice(0,n);
function clean(arr){return(Array.isArray(arr)?arr:[]).slice(0,30).map(s=>{s=s||{};const t=['title','text','graph','board'].includes(s.type)?s.type:'text';
 const o={id:uid(),type:t,title:str(s.title,140),paper:['blanco','renglones','cuadricula','oscuro'].includes(s.paper)?s.paper:(t==='title'?'oscuro':t==='graph'||t==='board'?'cuadricula':'blanco')};
 if(t==='title'){o.kicker=str(s.kicker,60);o.subtitle=str(s.subtitle,160)}
 if(t==='text'){o.bullets=(Array.isArray(s.bullets)?s.bullets:[]).slice(0,6).map(b=>str(b,220));o.formula=str(s.formula,300).replace(/^\$+|\$+$/g,'');o.note=str(s.note,200)}
 if(t==='graph'){o.fns=(Array.isArray(s.fns)?s.fns:[]).slice(0,4).map(f=>str(f,80)).filter(f=>{try{compile(f);return true}catch(e){return false}});if(!o.fns.length)o.fns=['x^2'];o.mode=['recorrido','tangente','area'].includes(s.mode)?s.mode:'recorrido';o.note=str(s.note,200)}
 return o})}
function parseFmt(txt){const out=[];let c=null;const nw=o=>{c=o;out.push(o)};
 for(let ln of txt.split('\n')){ln=ln.trim();if(!ln)continue;
  if(ln.startsWith('## '))nw({type:'text',title:ln.slice(3),bullets:[]});
  else if(ln.startsWith('# '))nw({type:'title',title:ln.slice(2)});
  else if(/^graf:/i.test(ln)){const f=ln.replace(/^graf:/i,'').split(',').map(x=>x.trim()).filter(Boolean);if(c&&c.type==='text'&&!c.bullets.length){c.type='graph';c.fns=f}else nw({type:'graph',title:'Gráfica',fns:f})}
  else if(/^pizarra/i.test(ln))nw({type:'board',title:'Pizarrón',paper:(ln.split(':')[1]||'renglones').trim()});
  else if(/^nota:/i.test(ln)){if(c)c.note=ln.slice(5).trim()}
  else if(ln.startsWith('$$')){if(!c||c.type!=='text')nw({type:'text',title:'',bullets:[]});c.formula=ln.replace(/\$\$/g,'').trim()}
  else{const b=ln.replace(/^[-*•]\s*/,'');if(c&&c.type==='title'&&!c.subtitle)c.subtitle=b;else{if(!c||c.type!=='text')nw({type:'text',title:'',bullets:[]});c.bullets.push(b)}}}
 return out}
function apply(slides){if(!slides.length){$('#status').textContent='No encontré contenido para armar láminas.';return}
 const app=document.querySelector('input[name=how]:checked').value==='app';deck=app?deck.concat(slides):slides;won=false;commit();render();show(app?deck.length-slides.length:0,true);
 $('#status').textContent=`Listo: ${slides.length} láminas.`;menu.classList.remove('on');mission('Misión nueva',slides.length+' láminas')}
$('#buildFmt').onclick=()=>apply(clean(parseFmt($('#theory').value)));
/* ---------- importar, prompt para Claude e IA propia ---------- */
const status=t=>{$('#status').textContent=t};
const nsl=()=>Math.max(3,Math.min(20,+$('#nsl').value||8));
const PROMPT=(txt,n)=>`Eres diseñador de clases de matemáticas para preparatoria y universidad. Con la TEORÍA de abajo arma una presentación de unas ${n} láminas en español claro y directo.
Devuelve SOLO JSON con esta forma: {"slides":[...]}.
Tipos de lámina:
{"type":"title","kicker":"materia o tema corto","title":"título corto","subtitle":"una línea"}
{"type":"text","title":"...","bullets":["..."],"formula":"LaTeX sin signos $ (opcional)","note":"pie opcional","paper":"blanco"}
{"type":"graph","title":"...","fns":["x^2"],"mode":"recorrido|tangente|area","note":"qué observar, una línea"}
{"type":"board","title":"Ejercicio: ...","paper":"renglones|cuadricula"}
Reglas: la primera lámina es title. Máximo 5 viñetas por lámina y 18 palabras por viñeta. Matemáticas en línea dentro de viñetas entre $...$ en LaTeX. Las funciones de "fns" usan sintaxis de calculadora con variable x: x^2, 3*x-1, sin(x), cos(x), sqrt(x), exp(x), ln(x), abs(x), máximo 3. Incluye al menos una lámina graph si el tema tiene funciones, y termina con un ejercicio en board. No inventes datos que no estén en la teoría salvo ejemplos sencillos.
TEORÍA:
"""${txt.slice(0,12000)}"""`;
function importText(t){const m=String(t).match(/\{[\s\S]*\}|\[[\s\S]*\]/);if(!m){status('No encontré JSON. ¿Pegaste la respuesta completa?');return}
 try{const v=JSON.parse(m[0]);apply(clean(Array.isArray(v)?v:v.slides))}catch(e){status('El JSON no es válido: '+e.message)}}
$('#copyPrompt').onclick=async()=>{const txt=$('#theory').value.trim();if(!txt){status('Pega primero tu teoría.');return}const p=PROMPT(txt,nsl());
 try{await navigator.clipboard.writeText(p);status('Prompt copiado. Pégalo en Claude, copia el JSON que te dé, pégalo aquí y presiona «Importar JSON».')}
 catch(e){$('#theory').value=p;$('#theory').select();status('Copia el texto seleccionado y pégalo en Claude.')}};
$('#importJSON').onclick=()=>importText($('#theory').value);
if(!IA_URL)$('#buildAI').style.display='none';
$('#buildAI').onclick=async()=>{const txt=$('#theory').value.trim();if(!txt){status('Pega primero tu teoría.');return}
 const b=$('#buildAI');b.disabled=true;status('Armando la misión…');
 try{const r=await fetch(IA_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:PROMPT(txt,nsl())})});
  if(!r.ok)throw Error('el servidor respondió '+r.status);const j=await r.json();importText(j.text||'')}
 catch(e){status('No se pudo armar: '+e.message)}finally{b.disabled=false}};

/* ---------- guardar y sincronizar ---------- */
let writing=false,dirty=false,ct,lastDeck='';
function commit(){saveLocal();clearTimeout(ct);ct=setTimeout(pushState,400)}
async function pushState(){if(!sala||!admin)return;dirty=true;if(writing)return;writing=true;
 while(dirty){dirty=false;const ds=JSON.stringify(deck);lastDeck=ds;try{await FB.update(R('estado'),{i:cur,deck:ds})}catch(e){help('No se pudo sincronizar la clase');break}}writing=false}
function liveText(t){$('#livetxt').textContent=t}
function stars(n){$$('#stars span').forEach((s,i)=>s.classList.toggle('lit',i<n))}
$('#follow').onchange=e=>{follow=e.target.checked};

/* ---------- salas en vivo con Firebase ---------- */
const G='https://www.gstatic.com/firebasejs/10.12.2/';
let FB=null;const net={};
async function conectar(){if(fb)return fb;
 const [A,AU,D]=await Promise.all([import(G+'firebase-app.js'),import(G+'firebase-auth.js'),import(G+'firebase-database.js')]);
 const app=A.initializeApp(firebaseConfig),auth=AU.getAuth(app);
 const id=await new Promise((res,rej)=>{const off=AU.onAuthStateChanged(auth,u=>{if(u){off();res(u.uid)}});AU.signInAnonymously(auth).catch(rej)});
 FB=D;fb={db:D.getDatabase(app),uid:id};return fb}
const R=p=>FB.ref(fb.db,'pizarras/'+sala+(p?'/'+p:''));
const okId=v=>/^[A-Za-z0-9]{1,24}$/.test(String(v))?String(v):'';
function nuevoCodigo(){const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<4;i++)c+=abc[Math.floor(Math.random()*abc.length)];return c}
net.addStroke=s=>{FB.set(R('trazos/'+s.slide+'/'+s.id),pack(s)).catch(()=>help('No se pudo guardar el trazo (¿el profe pausó la escritura?)'))};
net.delStroke=s=>{FB.remove(R('trazos/'+s.slide+'/'+s.id)).catch(()=>{})};
net.liveStroke=(s,done)=>{const r=R('vivo/'+s.id);if(done){FB.remove(r).catch(()=>{});return}
 const d={...pack(s),s:s.slide};if(d.p.length>19000)return;if(!s._od){s._od=1;FB.onDisconnect(r).remove()}FB.set(r,d).catch(()=>{})};
async function crearSala(){await conectar();let c='';
 for(let k=0;k<6;k++){c=nuevoCodigo();const s=await FB.get(FB.ref(fb.db,'pizarras/'+c+'/owner'));if(!s.exists())break}
 await FB.set(FB.ref(fb.db,'pizarras/'+c),{owner:fb.uid,creada:FB.serverTimestamp(),permisos:{escribir:true},estado:{i:cur,deck:JSON.stringify(deck)},jugadores:{[fb.uid]:{apodo:'Profe'}}});
 try{const m=JSON.parse(localStorage.getItem(KEY+'-salas')||'[]');m.unshift(c);localStorage.setItem(KEY+'-salas',JSON.stringify(m.slice(0,10)))}catch(e){}
 await unirse(c,'Profe')}
async function unirse(c,apodo){await conectar();c=String(c).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);
 const o=await FB.get(FB.ref(fb.db,'pizarras/'+c+'/owner'));if(!o.exists())throw Error('No hay ninguna sala con el código '+c);
 sala=c;admin=o.val()===fb.uid;
 if(!admin)await FB.set(R('jugadores/'+fb.uid),{apodo:String(apodo).slice(0,20)});
 const con=R('conectados/'+fb.uid);
 FB.onValue(FB.ref(fb.db,'.info/connected'),s=>{if(s.val()){FB.onDisconnect(con).remove();FB.set(con,true).catch(()=>{})}});
 strokes.clear();mine.length=0;document.body.classList.toggle('alumno',!admin);
 let first=true;
 FB.onValue(R('estado'),s=>{const v=s.val()||{},ds=typeof v.deck==='string'?v.deck:'';
  if(ds&&ds!==lastDeck&&(!admin||first)){try{const nd=JSON.parse(ds);if(Array.isArray(nd)&&nd.length){deck=clean(nd).map((x,i)=>({...x,id:okId(nd[i]&&nd[i].id)||x.id}));lastDeck=ds;render()}}catch(e){}}
  if(!admin&&follow&&Number.isInteger(v.i))show(v.i,true);
  if(admin&&first&&Number.isInteger(v.i))show(v.i,true);first=false});
 const onSlide=s=>{const sid=s.key,val=s.val()||{};
  for(const [id,st] of strokes)if(st.slide===sid&&!(id in val))strokes.delete(id);
  for(const [id,d] of Object.entries(val)){if(!strokes.has(id))strokes.set(id,unpack(id,sid,d||{}));delete tmp[id]}draw()};
 FB.onChildAdded(R('trazos'),onSlide);FB.onChildChanged(R('trazos'),onSlide);
 FB.onChildRemoved(R('trazos'),s=>{for(const [id,st] of strokes)if(st.slide===s.key)strokes.delete(id);draw()});
 FB.onValue(R('vivo'),s=>{const v=s.val()||{};for(const k in tmp)delete tmp[k];
  for(const [id,d] of Object.entries(v)){if(!d||d.by===fb.uid||strokes.has(id))continue;tmp[id]=unpack(id,d.s,d)}draw()});
 let firstP=true;
 FB.onValue(R('permisos/escribir'),s=>{canWrite=s.val()!==false;$('#lock').checked=!canWrite;if(!admin&&!firstP)help(canWrite?'Ya puedes escribir':'El profe pausó la escritura');firstP=false});
 let jug={},cn={};
 const gente=()=>{const ids=Object.keys(cn);stars(Math.min(5,ids.length));const ul=$('#gente');ul.innerHTML='';
  ids.forEach(id=>{const li=document.createElement('li');li.textContent=((jug[id]||{}).apodo||'Alguien')+(id===fb.uid?' (tú)':'');ul.appendChild(li)});
  liveText(ids.length>1?`Sala ${sala}: ${ids.length} conectados.`:`Sala ${sala}: comparte el código o el enlace.`)};
 FB.onValue(R('jugadores'),s=>{jug=s.val()||{};gente()});FB.onValue(R('conectados'),s=>{cn=s.val()||{};gente()});
 history.replaceState(null,'','?sala='+sala);
 $('#code').textContent=sala;$('#salaInfo').hidden=false;$('#noSala').hidden=true;
 lobby.classList.remove('on');mission('Sala '+sala,admin?'Tú presentas':'Bienvenido, '+apodo)}
$('#lock').onchange=e=>{if(sala&&admin)FB.set(R('permisos/escribir'),!e.target.checked).catch(()=>help('No se pudo cambiar'))};
$('#copyLink').onclick=async()=>{const u=location.origin+location.pathname+'?sala='+sala;try{await navigator.clipboard.writeText(u);help('Enlace copiado')}catch(e){help(u)}};
$('#leave').onclick=()=>{location.href=location.pathname};

/* ---------- pantalla de inicio ---------- */
const lobby=$('#lobby'),lmsg=t=>{$('#lmsg').textContent=t};
try{$('#apodo').value=localStorage.getItem(KEY+'-apodo')||''}catch(e){}
const qs=new URLSearchParams(location.search).get('sala');
if(qs){$('#codigo').value=qs.toUpperCase().slice(0,4);setTimeout(()=>$('#apodo').focus(),50)}
$('#crear').onclick=async()=>{lmsg('Creando sala…');try{await crearSala()}catch(e){lmsg('No se pudo crear la sala: '+e.message)}};
$('#entrar').onclick=async()=>{const c=$('#codigo').value.trim(),a=$('#apodo').value.trim();if(c.length<4){lmsg('Escribe el código de 4 caracteres');return}if(!a){lmsg('Escribe tu apodo');return}
 try{localStorage.setItem(KEY+'-apodo',a)}catch(e){}lmsg('Entrando…');try{await unirse(c,a)}catch(e){lmsg(e.message)}};
$('#solo').onclick=()=>lobby.classList.remove('on');
$('#crear2').onclick=async()=>{liveText('Creando sala…');try{await crearSala();menu.classList.remove('on')}catch(e){liveText('No se pudo crear la sala: '+e.message)}};
$('#abrirInicio').onclick=()=>{menu.classList.remove('on');lobby.classList.add('on')};
$$('#lobby input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')$('#entrar').click()}));

/* ---------- arranque ---------- */
new ResizeObserver(fit).observe(wrap);
setTool('view');render();fit();
}
