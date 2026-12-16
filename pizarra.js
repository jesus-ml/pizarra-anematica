// Pizarra Anemática: presentación + pizarra con lápiz, graficadora animada y salas en vivo con Firebase.
import { firebaseConfig, IA_URL } from "./config.js";
import { getStroke } from "./vendor/perfect-freehand.mjs";
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
// Láminas de imagen: solo archivos de la carpeta cursos/ de este mismo sitio.
const okSrc=v=>/^cursos\/[a-z0-9_\-\/]+\.(webp|png|jpg|svg)$/.test(String(v))&&!String(v).includes('..')?String(v):'';
const W=1600,H=900,KEY='pizarra-hud-v1';
const PAPERS=[['blanco','Blanco','#fff'],['renglones','Renglones','repeating-linear-gradient(#fff 0 14px,#9cc4ec 14px 16px)'],['cuadricula','Cuadrícula','#fff linear-gradient(#cfe0dc 1px,transparent 1px) 0 0/14px 14px'],['oscuro','Oscuro','#0b2b30']];
const INK=['#14202b','#ffffff','#2f8cff','#0e8a6a','#ff4fa3'],SIZES=[['Fino',3],['Medio',5],['Grueso',9]],FC=['#36e08a','#3aa0ff','#ff4fa3','#7ef0ff'];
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
   if(c==='a'){tk.push(['x','a']);i++;continue}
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
 const fn=new Function('x','a','F','"use strict";return '+out);fn(1.234,1,F);return (x,a=1)=>fn(x,a,F)}

/* ---------- estado ---------- */
let deck=DEMO(),cur=0,tool='view',color=INK[2],si=0,palm=false,scale=1,k=1;
const strokes=new Map(),mine=[],tmp={};
let fb=null,sala=null,admin=true,follow=true,live=null,canWrite=true;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&Array.isArray(s.deck)&&s.deck.length){deck=s.deck;(s.ink||[]).forEach(o=>strokes.set(o.id,o))}}catch(e){}
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify({deck,ink:sala?[]:[...strokes.values()]}))}catch(e){}}
const ofSlide=id=>[...strokes.values()].filter(s=>s.slide===id).sort((a,b)=>a.o-b.o);
const slide=()=>deck[cur];

/* ---------- astronautas originales y colores de tripulación ---------- */
const CREW=['#ff4757','#3f8cff','#3ddc84','#ff6fb5','#9b6bff','#ffd43b','#f1f5f9','#4fd1ff','#a3e635','#8d6e63','#14b8a6','#2d3436'];
const colorDe=t=>{let h=0;for(const ch of String(t).trim().toLowerCase())h=(h*31+ch.charCodeAt(0))>>>0;return CREW[h%CREW.length]};
// Dibujo propio: casco redondo con visor circular, traje blanco y detalles del color de cada quien.
function astro(color,cls){return `<svg class="${cls||''}" viewBox="0 0 120 150" aria-hidden="true"><g stroke="#000" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<rect x="22" y="62" width="22" height="46" rx="10" fill="${color}"/><path d="M38 66 Q60 56 82 66 L86 112 Q60 120 34 112 Z" fill="#f4f6fa"/><rect x="52" y="78" width="18" height="14" rx="3" fill="${color}"/>
<path d="M38 72 Q22 84 26 102" fill="none" stroke-width="13"/><path d="M38 72 Q22 84 26 102" fill="none" stroke="#f4f6fa" stroke-width="7"/>
<path d="M82 72 Q100 80 98 98" fill="none" stroke-width="13"/><path d="M82 72 Q100 80 98 98" fill="none" stroke="#f4f6fa" stroke-width="7"/>
<rect x="42" y="110" width="15" height="28" rx="6" fill="#f4f6fa"/><rect x="63" y="110" width="15" height="28" rx="6" fill="#f4f6fa"/>
<rect x="39" y="132" width="20" height="11" rx="5" fill="${color}"/><rect x="61" y="132" width="20" height="11" rx="5" fill="${color}"/>
<circle cx="60" cy="38" r="30" fill="#f4f6fa"/><circle cx="60" cy="40" r="20" fill="#14324a"/><circle cx="60" cy="38" r="26" fill="none" stroke="${color}" stroke-width="4"/></g>
<circle cx="60" cy="38" r="30" fill="none" stroke="#000" stroke-width="5"/><ellipse cx="52" cy="33" rx="7" ry="4.5" fill="#bfe7ff" transform="rotate(-25 52 33)"/><circle cx="66" cy="47" r="2.5" fill="#bfe7ff" opacity=".7"/>
<line x1="60" y1="8" x2="60" y2="1" stroke="#000" stroke-width="4"/><circle cx="60" cy="2" r="4" fill="${color}" stroke="#000" stroke-width="3"/></svg>`}

/* ---------- estrellas que pasan detrás de la lámina ---------- */
{const cv=$('#estrellas'),g=cv.getContext('2d'),quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;let EW=0,EH=0,est=[];
 const crear=()=>{const d=Math.min(2,devicePixelRatio||1);EW=innerWidth;EH=innerHeight;cv.width=EW*d;cv.height=EH*d;g.setTransform(d,0,0,d,0,0);
  est=Array.from({length:Math.round(EW*EH/2600)},()=>{const z=Math.random();return{x:Math.random()*EW,y:Math.random()*EH,z,r:.4+z*1.6,v:.06+z*.7,t:Math.random()*6}})};
 const pinta=()=>{g.clearRect(0,0,EW,EH);for(const e of est){if(!quieto){e.x-=e.v;if(e.x<-4){e.x=EW+4;e.y=Math.random()*EH}e.t+=.03}g.globalAlpha=.4+.6*(e.z*.6+.4*Math.abs(Math.sin(e.t)));g.fillStyle=e.z>.85?'#cfe8ff':'#fff';g.beginPath();g.arc(e.x,e.y,e.r,0,7);g.fill()}g.globalAlpha=1;if(!quieto)requestAnimationFrame(pinta)};
 crear();pinta();addEventListener('resize',()=>{crear();if(quieto)pinta()})}

/* ---------- láminas ---------- */
const stage=$('#stage'),wrap=$('#wrap'),box=$('#slides'),cv=$('#ink'),ctx=cv.getContext('2d');let inkCtx=ctx;
function sky(){let st='';for(let i=0;i<140;i++){const x=(i*397)%1600,y=(i*233)%900,r=((i*7)%10)/10*1.8+.4;st+=`<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#fff" opacity="${(.35+((i*13)%10)/15).toFixed(2)}"/>`}
 return `<svg class="sky" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="height:100%;top:0"><defs><radialGradient id="pl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#5fe3a1"/><stop offset=".55" stop-color="#1c8f74"/><stop offset="1" stop-color="#0a3b3f"/></radialGradient>
 <radialGradient id="lu" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#9fc9ff"/><stop offset="1" stop-color="#2a4f8f"/></radialGradient></defs>${st}
 <g stroke="#000" stroke-width="6"><circle cx="1360" cy="1020" r="520" fill="url(#pl)"/><path d="M880 930 Q1360 720 1860 900" fill="none" stroke="#9ff0c8" stroke-width="10" opacity=".55"/>
 <circle cx="1180" cy="250" r="64" fill="url(#lu)"/><circle cx="1160" cy="236" r="12" fill="#1f3f73" stroke-width="3"/><circle cx="1204" cy="276" r="8" fill="#1f3f73" stroke-width="3"/></g>
 <g transform="translate(1330 300) rotate(16) scale(1.25)">${astro('#3ddc84').replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g></svg>`}
function slideHTML(s){
 const p='p-'+(s.paper||'blanco'),note=s.note?`<div class="note">${esc(s.note)}</div>`:'';
 if(s.type==='img')return `<section class="slide p-img"><img src="${esc(okSrc(s.src))}" alt="${esc(s.title)}" decoding="async" draggable="false"></section>`;
 if(s.type==='title')return `<section class="slide ${p}">${sky()}<div class="ttl"><p class="kick out">${esc(s.kicker)}</p><h1>${esc(s.title)}</h1><p class="sub">${esc(s.subtitle)}</p></div></section>`;
 const h=s.title?`<h2>${esc(s.title)}</h2>`:'';
 if(s.type==='graph')return `<section class="slide ${p}${s.big?' gbig':''}" data-id="${s.id}">${h}<div class="gside ui"><p>${esc(s.note)}</p><div class="fin"><input placeholder="f(x) = a*sin(x)" aria-label="Nueva función"><button>+</button></div><div class="chips"></div><p class="gtip">Usa la letra a para un parámetro con deslizador.</p></div><div class="gbox ui"><canvas></canvas><div class="gpar" hidden><span>a = <b>1.00</b></span><input type="range" min="-5" max="5" step="0.05" value="1" aria-label="Parámetro a"><button class="hb" data-a="anima">▶ a</button></div><div class="gctl">${GBTN.map(([a,t,ti])=>`<button class="hb" data-a="${a}" title="${ti}">${t}</button>`).join('')}</div></div></section>`;
 if(s.type==='board')return `<section class="slide ${p}">${s.title?`<h2 style="opacity:.35">${esc(s.title)}</h2>`:''}</section>`;

 if(s.type==='figure')return `<section class="slide ${p}">${h}<div class="figura">${s.svg||''}</div>${s.caption?`<p class="pie">${esc(s.caption)}</p>`:''}</section>`;
 if(s.svg)return `<section class="slide ${p} conFig">${h}<div class="col"><ul>${(s.bullets||[]).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>${s.formula?`<div class="fx">$$${esc(s.formula)}$$</div>`:''}</div><div class="figura lado">${s.svg}</div>${note}</section>`;
 return `<section class="slide ${p}">${h}<ul>${(s.bullets||[]).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>${s.formula?`<div class="fx">$$${esc(s.formula)}$$</div>`:''}${note}</section>`}
const plots={};
function render(){Object.values(plots).forEach(p=>p.stop());for(const k in plots)delete plots[k];
 box.innerHTML=deck.map(slideHTML).join('');
 box.querySelectorAll('.slide[data-id]').forEach(el=>{const s=deck.find(d=>d.id===el.dataset.id);if(s)plots[s.id]=makePlot(el,s)});
 try{window.MathJax&&MathJax.typesetPromise&&MathJax.typesetPromise([box])}catch(e){}
 radarDots();show(Math.min(cur,deck.length-1),true)}

/* ---------- graficadora ---------- */
const GBTN=[['play','▶ Animar','Volver a dibujar'],['recorrido','Recorrido','Un punto recorre la curva'],['tangente','Tangente','Recta tangente que se mueve'],['secante','Secante → tangente','La secante se acerca a la tangente cuando h tiende a 0'],['derivada',"f '(x)",'Dibuja la derivada'],['notables','Raíces y extremos','Marca raíces, máximos y mínimos'],['area','Área','Área bajo la curva'],['riemann','Riemann','Rectángulos que aproximan el área'],['zin','+','Acercar'],['zout','−','Alejar'],['home','⟲','Vista inicial'],['big','⤢','Graficadora a toda la lámina']];
const GMODES=['recorrido','tangente','secante','derivada','notables','area','riemann'];
function makePlot(el,s){
 const gb=el.querySelector('.gbox'),c=gb.querySelector('canvas'),g=c.getContext('2d');
 let GW=900,GH=620,view={cx:0,cy:1,u:70},fns=[],sel=0,t0=performance.now(),raf=0,run=false,aVal=1,aAnim=false,aT=0;
 const modes=new Set(Array.isArray(s.modes)?s.modes.filter(m=>GMODES.includes(m)):(s.mode?[s.mode]:[]));
 const par=gb.querySelector('.gpar'),rng=par.querySelector('input'),aLbl=par.querySelector('b');
 function compileAll(){fns=(s.fns||[]).map((src,i)=>{try{const raw=compile(src);return{src,f:x=>raw(x,aVal),col:FC[i%FC.length],usaA:/(^|[^a-z])a([^a-z]|$)|[0-9)]a/i.test(src.replace(/abs|asin|acos|atan|tan|raiz/gi,''))}}catch(e){return null}}).filter(Boolean);if(sel>=fns.length)sel=0;par.hidden=!fns.some(f=>f.usaA);chips()}
 function chips(){const ch=el.querySelector('.chips');ch.innerHTML=fns.map((f,i)=>`<div class="chip${i===sel?' sel':''}" data-i="${i}"><i style="background:${f.col}"></i><span></span><b data-x="${i}" title="Quitar">×</b></div>`).join('');ch.querySelectorAll('.chip span').forEach((sp,i)=>sp.textContent='f(x) = '+fns[i].src)}
 function size(){const big=el.classList.contains('gbig');GW=big?1560:900;GH=big?860:620;c.width=Math.round(GW*k);c.height=Math.round(GH*k);c.style.width=GW+'px';c.style.height=GH+'px';if(!run)draw(performance.now())}
 const X=x=>GW/2+(x-view.cx)*view.u,Y=y=>GH/2-(y-view.cy)*view.u,IX=px=>view.cx+(px-GW/2)/view.u;
 const der=(f,x)=>(f(x+1e-4)-f(x-1e-4))/2e-4;
 function step(){const r=70/view.u,p=10**Math.floor(Math.log10(r));return [1,2,5,10].map(m=>m*p).find(v=>v>=r)}
 function curve(f,lim,col,w,dash){g.save();g.beginPath();let on=false,last=null,head=null;
  for(let px=0;px<=lim;px+=2){const y=f(IX(px)),py=Y(y);if(!isFinite(py)||Math.abs(py)>GH*6||(last!==null&&Math.abs(py-last)>GH)){on=false;last=null;continue}on?g.lineTo(px,py):g.moveTo(px,py);on=true;last=py;head=[px,py]}
  if(dash)g.setLineDash(dash);g.strokeStyle=col;g.shadowColor=col;g.shadowBlur=22;g.lineWidth=w;g.lineJoin='round';g.stroke();g.shadowBlur=0;if(!dash){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.6;g.stroke()}g.restore();return head}
 function dot(x,y,col,r){g.save();g.fillStyle='#fff';g.shadowColor=col;g.shadowBlur=26;g.beginPath();g.arc(x,y,r||8,0,7);g.fill();g.restore()}
 function line(x1,y1,x2,y2,col,w){g.save();g.strokeStyle=col;g.shadowColor=col;g.shadowBlur=14;g.lineWidth=w||2.5;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
 function draw(now){
  g.setTransform(k,0,0,k,0,0);const bg=g.createRadialGradient(GW*.3,GH*.2,40,GW/2,GH/2,GW*.8);bg.addColorStop(0,'#0b2a32');bg.addColorStop(1,'#02090c');g.fillStyle=bg;g.fillRect(0,0,GW,GH);
  const st=step(),x0=IX(0),x1=IX(GW),y0=view.cy-GH/2/view.u,y1=view.cy+GH/2/view.u;
  g.lineWidth=1;for(let i=0;i<2;i++){const s2=i?st:st/5;g.strokeStyle=i?'rgba(140,255,210,.14)':'rgba(140,255,210,.05)';g.beginPath();for(let x=Math.ceil(x0/s2)*s2;x<=x1;x+=s2){g.moveTo(X(x),0);g.lineTo(X(x),GH)}for(let y=Math.ceil(y0/s2)*s2;y<=y1;y+=s2){g.moveTo(0,Y(y));g.lineTo(GW,Y(y))}g.stroke()}
  g.strokeStyle='rgba(200,255,235,.6)';g.lineWidth=2;g.beginPath();g.moveTo(0,Y(0));g.lineTo(GW,Y(0));g.moveTo(X(0),0);g.lineTo(X(0),GH);g.stroke();
  g.fillStyle='rgba(180,230,215,.75)';g.font='15px Lexend';const ax=Math.min(GH-8,Math.max(16,Y(0)+18)),ay=Math.min(GW-30,Math.max(6,X(0)+6));
  const fmt=v=>+v.toFixed(6)+'';for(let x=Math.ceil(x0/st)*st;x<=x1;x+=st)if(Math.abs(x)>st/2)g.fillText(fmt(x),X(x)+4,ax);for(let y=Math.ceil(y0/st)*st;y<=y1;y+=st)if(Math.abs(y)>st/2)g.fillText(fmt(y),ay,Y(y)-4);
  if(aAnim){aT+=1/60;aVal=+(Math.sin(aT*0.9)*3).toFixed(2);rng.value=aVal;aLbl.textContent=aVal.toFixed(2)}
  const T=(now-t0)/1000;let busy=false;const fo=fns[sel];
  if(fo&&modes.has('riemann')){const a=view.cx-3,b=view.cx+3,ns=[2,4,8,16,32,64],n=ns[Math.floor(T/1.3)%ns.length],h=(b-a)/n;let sum=0;g.save();
   for(let j=0;j<n;j++){const xm=a+(j+.5)*h,y=fo.f(xm);if(!isFinite(y))continue;sum+=y*h;const top=Math.min(Y(y),Y(0)),hh=Math.abs(Y(y)-Y(0));g.fillStyle=fo.col+'40';g.strokeStyle=fo.col;g.lineWidth=1.5;g.fillRect(X(a+j*h),top,h*view.u,hh);g.strokeRect(X(a+j*h),top,h*view.u,hh)}g.restore();
   tag(X(b)+10,Y(0)-20,`n = ${n}   suma ≈ ${sum.toFixed(3)}`,fo.col)}
  if(fo&&modes.has('area')){const a=view.cx-2.5,b=a+Math.min(5,(T%6)/6*7);g.save();g.beginPath();g.moveTo(X(a),Y(0));for(let x=a;x<=b;x+=1/view.u){const y=fo.f(x);if(isFinite(y))g.lineTo(X(x),Y(y))}g.lineTo(X(b),Y(0));g.closePath();const gr=g.createLinearGradient(0,0,0,GH);gr.addColorStop(0,fo.col+'88');gr.addColorStop(1,fo.col+'11');g.fillStyle=gr;g.fill();g.restore();
   let sum=0;const n=200,h=(b-a)/n;for(let j=0;j<=n;j++){const y=fo.f(a+j*h);if(isFinite(y))sum+=y*(j===0||j===n?1:j%2?4:2)}tag(X(b)+10,Y(fo.f(b)||0)-10,'∫ ≈ '+(sum*h/3).toFixed(3),fo.col)}
  fns.forEach((f,i)=>{const prog=aAnim?1:Math.min(1,Math.max(0,(T-i*.45)/1.6));if(prog<1)busy=true;const head=curve(f.f,GW*prog,f.col,5);if(prog<1&&head)dot(head[0],head[1],f.col,7)});
  if(fo&&!busy&&modes.has('derivada')){curve(x=>der(fo.f,x),GW,'#ffffff',3,[10,8]);tag(20,GH-100,"f '(x) es la punteada",'#ffffff')}
  if(fo&&!busy&&modes.has('notables')){const pts=[];let py=null,pd=null;
   for(let px=2;px<=GW;px+=2){const x=IX(px),y=fo.f(x),d=der(fo.f,x);if(!isFinite(y)||!isFinite(d)){py=pd=null;continue}
    if(py!==null&&Math.sign(y)!==Math.sign(py)&&Math.abs(y-py)<1e3/view.u)pts.push([x,0,'raíz']);
    if(pd!==null&&Math.sign(d)!==Math.sign(pd)&&Math.abs(d-pd)<50)pts.push([x,y,pd>0?'máx':'mín']);py=y;pd=d}
   const puestos=[];pts.slice(0,14).forEach(([x,y,t])=>{dot(X(x),Y(y),t==='raíz'?'#ffffff':fo.col,6);
    const lx=X(x)+10,ly=Y(y)+(t==='mín'?36:t==='raíz'?26:-12);if(puestos.some(([a,b])=>Math.abs(a-lx)<130&&Math.abs(b-ly)<34))return;puestos.push([lx,ly]);
    tag(lx,ly,t==='raíz'?`x = ${x.toFixed(2)}`:`${t} (${x.toFixed(2)}, ${y.toFixed(2)})`,t==='raíz'?'#9cc8ff':fo.col)})}
  if(fo&&!busy&&(modes.has('recorrido')||modes.has('tangente'))){
   let va=-1,vb=-1;for(let px=20;px<=GW-20;px+=4){const yy=Y(fo.f(IX(px)));if(isFinite(yy)&&yy>30&&yy<GH-70){if(va<0)va=px;vb=px}}if(va<0){va=GW*.1;vb=GW*.9}
   const ph=(T%8)/8,u=ph<.5?ph*2:2-ph*2,xm=IX(va+u*(vb-va)),ym=fo.f(xm),d=der(fo.f,xm);
   if(isFinite(ym)){if(modes.has('tangente')&&isFinite(d)){const L=4;line(X(xm-L),Y(ym-d*L),X(xm+L),Y(ym+d*L),'#ffffff');tag(X(xm)+14,Y(ym)+34,'m = '+d.toFixed(2),'#9cc8ff')}
    g.save();g.setLineDash([6,6]);g.strokeStyle='rgba(255,255,255,.45)';g.beginPath();g.moveTo(X(xm),Y(ym));g.lineTo(X(xm),Y(0));g.moveTo(X(xm),Y(ym));g.lineTo(X(0),Y(ym));g.stroke();g.restore();
    dot(X(xm),Y(ym),fo.col);tag(X(xm)+14,Y(ym)-14,`(${xm.toFixed(2)}, ${ym.toFixed(2)})`,fo.col)}}
  if(fo&&!busy&&modes.has('secante')){const xa=view.cx-1,ya=fo.f(xa),cyc=(T%6)/6,h=Math.max(.02,3*(1-cyc)**2),xb=xa+h,yb=fo.f(xb);
   if(isFinite(ya)&&isFinite(yb)){const m=(yb-ya)/h,L=6;line(X(xa-L),Y(ya-m*L),X(xa+L),Y(ya+m*L),'#ff4fa3',2.5);
    if(h<.1){const dt=der(fo.f,xa);line(X(xa-L),Y(ya-dt*L),X(xa+L),Y(ya+dt*L),'#ffffff',1.5)}
    dot(X(xa),Y(ya),fo.col,7);dot(X(xb),Y(yb),'#ff4fa3',7);tag(X(xb)+14,Y(yb)-14,`h = ${h.toFixed(3)}   m = ${m.toFixed(3)}`,'#ff4fa3')}}
  if(run)raf=requestAnimationFrame(draw)}
 function tag(x,y,t,col){g.save();g.font='600 18px Lexend';const w=g.measureText(t).width+16;x=Math.min(GW-w-6,Math.max(6,x));y=Math.min(GH-60,Math.max(26,y));g.fillStyle='rgba(0,0,0,.78)';g.fillRect(x,y-22,w,30);g.strokeStyle=col;g.strokeRect(x,y-22,w,30);g.fillStyle='#fff';g.fillText(t,x+8,y-1);g.restore()}
 function btns(){gb.querySelectorAll('[data-a]').forEach(b=>b.classList.toggle('on',modes.has(b.dataset.a)||(b.dataset.a==='big'&&el.classList.contains('gbig'))||(b.dataset.a==='anima'&&aAnim)))}
 gb.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(!a)return;const k2=a.dataset.a;
  if(k2==='play')t0=performance.now();else if(k2==='zin')view.u*=1.4;else if(k2==='zout')view.u/=1.4;else if(k2==='home')view={cx:0,cy:1,u:70};
  else if(k2==='anima')aAnim=!aAnim;
  else if(k2==='big'){el.classList.toggle('gbig');s.big=el.classList.contains('gbig');size();commit()}
  else{modes.has(k2)?modes.delete(k2):modes.add(k2);s.modes=[...modes];s.mode=s.modes[0]||'';t0=performance.now()-4000;commit()}btns()});
 rng.addEventListener('input',()=>{aAnim=false;aVal=+rng.value;aLbl.textContent=aVal.toFixed(2);btns()});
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
 return{full(){t0=performance.now()-1e5;if(!run)draw(performance.now())},start(){if(run)return;run=true;t0=performance.now();raf=requestAnimationFrame(draw)},stop(){run=false;cancelAnimationFrame(raf)},size}}

/* ---------- escalado y tinta ---------- */
function fit(){const r=wrap.getBoundingClientRect(),pad=Math.min(16,r.width*.02);scale=Math.min((r.width-pad*2)/W,(r.height-pad*2)/H);
 stage.style.transform=`translate(${(r.width-W*scale)/2}px,${(r.height-H*scale)/2}px) scale(${scale})`;k=Math.max(1,scale*(window.devicePixelRatio||1));
 cv.width=Math.round(W*k);cv.height=Math.round(H*k);cv.style.width=W+'px';cv.style.height=H+'px';ctx.setTransform(k,0,0,k,0,0);Object.values(plots).forEach(p=>p.size());draw()}
// Tinta tipo app de notas: el trazo se suaviza y se rellena como contorno (perfect-freehand), con estilos de pluma.
const PLUMAS={
 pluma:{n:'Pluma',m:1,a:1,o:{thinning:.6,smoothing:.5,streamline:.32,end:{taper:8}}},
 boli:{n:'Bolígrafo',m:.9,a:1,o:{thinning:.12,smoothing:.5,streamline:.32}},
 lapiz:{n:'Lápiz',m:1,a:.92,o:{thinning:.35,smoothing:.45,streamline:.3},grano:true},
 plumon:{n:'Plumón',m:2.1,a:.96,o:{thinning:0,smoothing:.6,streamline:.55}},
 hl:{n:'Resaltador',m:4,a:.32,o:{thinning:0,smoothing:.7,streamline:.6}}};
let penKind='pluma';
const grains=new Map();
function grain(c,col){const key=col;if(grains.has(key))return grains.get(key);const g=document.createElement('canvas');g.width=g.height=64;const x=g.getContext('2d');
 for(let i=0;i<2600;i++){x.globalAlpha=.25+Math.random()*.75;x.fillStyle=col;x.fillRect(Math.random()*64,Math.random()*64,1.2,1.2)}const pat=c.createPattern(g,'repeat');grains.set(key,pat);return pat}
function outline(s,done){const P=PLUMAS[s.t==='hl'?'hl':(PLUMAS[s.k]?s.k:'pluma')],sim=!s.p.some(q=>q[2]!==.5);
 const pts=getStroke(s.p,{size:s.w*P.m*1.25,simulatePressure:sim,last:done,...P.o});if(!pts.length)return null;
 let d='M'+pts[0][0].toFixed(2)+' '+pts[0][1].toFixed(2)+' Q';for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];d+=a[0].toFixed(2)+' '+a[1].toFixed(2)+' '+((a[0]+b[0])/2).toFixed(2)+' '+((a[1]+b[1])/2).toFixed(2)+' '}
 return{path:new Path2D(d+'Z'),P}}
function drawStroke(s){if(!s.p||!s.p.length)return;const done=s!==live&&!tmp[s.id];
 let o=done&&s._o;if(!o){o=outline(s,done);if(!o)return;if(done)s._o=o}
 inkCtx.save();inkCtx.globalAlpha=o.P.a;inkCtx.fillStyle=o.P.grano?grain(inkCtx,s.c):s.c;inkCtx.fill(o.path);inkCtx.restore()}
function draw(){ctx.clearRect(0,0,W,H);const id=slide()&&slide().id;for(const s of ofSlide(id))drawStroke(s);for(const s of Object.values(tmp))if(s.slide===id)drawStroke(s);if(live)drawStroke(live);$('#ammo').textContent=ofSlide(id).length}
// Un trazo viaja como texto compacto "x,y,presión;x,y,presión;..." para que quepa bien en Firebase.
const enc=p=>p.map(q=>(Math.round(q[0]*10)/10)+','+(Math.round(q[1]*10)/10)+','+Math.round(q[2]*100)).join(';');
const dec=t=>String(t||'').split(';').map(z=>z.split(',').map(Number)).filter(a=>a.length===3&&a.every(isFinite)).map(a=>[a[0],a[1],Math.min(1,Math.max(.05,a[2]/100))]);
const pack=s=>({by:s.by||'',c:s.c,w:s.w,t:s.t,k:s.k||'pluma',o:s.o,p:enc(s.p)});
const unpack=(id,slideId,d)=>({id,slide:String(slideId),by:String(d.by||''),c:/^#[0-9a-f]{6}$/i.test(d.c)?d.c:'#14202b',w:Math.min(20,+d.w||3),t:d.t==='hl'?'hl':'pen',k:PLUMAS[d.k]&&d.k!=='hl'?d.k:'pluma',o:+d.o||0,p:dec(d.p)});
function addStroke(s){strokes.set(s.id,s);mine.push(s.id);if(sala)net.addStroke(s);else saveLocal()}
function delStrokes(ids){ids.forEach(id=>{const s=strokes.get(id);if(!s)return;if(sala&&!admin&&s.by&&s.by!==fb.uid)return;strokes.delete(id);if(sala)net.delStroke(s)});if(!sala)saveLocal();draw()}
function pt(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]}
const press=e=>e.pointerType==='pen'?Math.max(.05,Math.min(1,e.pressure||.5)):.5;
function erase(x,y){const hit=ofSlide(slide().id).filter(s=>s.p.some(q=>Math.hypot(q[0]-x,q[1]-y)<18+s.w*(s.t==='hl'?2:.5))).map(s=>s.id);if(hit.length)delStrokes(hit)}
let lastEmit=0,penDown=false,guardUntil=0;
cv.addEventListener('pointerdown',e=>{if(e.pointerType==='pen'){penDown=true;if(!palm){palm=true;syncPalm()}}
 if(palm&&e.pointerType==='touch')return;
 try{cv.setPointerCapture(e.pointerId)}catch(_){}const[x,y]=pt(e);
 if(tool==='er'){live={t:'er'};erase(x,y);return}
 if(sala&&!canWrite){help('El profe pausó la escritura');live=null;return}
 live={id:uid(),slide:slide().id,by:fb?fb.uid:'',t:tool,k:penKind,c:color,w:SIZES[si][1],o:Date.now(),p:[[x,y,press(e)]]};draw()});
cv.addEventListener('pointermove',e=>{if(!live)return;let evs=e.getCoalescedEvents?e.getCoalescedEvents():[];if(!evs.length)evs=[e];
 for(const ev of evs){const[x,y]=pt(ev);if(live.t==='er'){erase(x,y);continue}const l=live.p[live.p.length-1];if(Math.hypot(x-l[0],y-l[1])>.4)live.p.push([x,y,press(ev)])}
 if(live.t!=='er'){draw();if(performance.now()-lastEmit>90)stream(false)}});
function stream(done){if(!sala||!live||live.t==='er')return;lastEmit=performance.now();net.liveStroke(live,done)}
function end(e){if(e.pointerType==='pen'){penDown=false;guardUntil=performance.now()+900}
 if(!live)return;if(live.t!=='er'){stream(true);addStroke(live)}live=null;draw()}
cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
let vx=null;
stage.addEventListener('pointerdown',e=>{vx=(tool==='view'&&!e.target.closest('.ui')&&!(palm&&e.pointerType==='touch'))?e.clientX:null});
stage.addEventListener('pointerup',e=>{if(vx===null)return;const dx=e.clientX-vx;vx=null;if(Math.abs(dx)>50)show(cur+(dx<0?1:-1));else{const r=stage.getBoundingClientRect();show(cur+(e.clientX>r.left+r.width/2?1:-1))}});

/* ---------- HUD ---------- */
const ICON={view:'<path d="M5 3l14 9-6 1-3 6z"/>',pen:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>',hl:'<path d="M9 15l-4 5h6l2-2M8 14l7-10 5 4-8 10z"/>',er:'<path d="M8 20h12M5 15l8-9 6 6-7 8H9z"/>'};
function setTool(t){tool=t;stage.classList.toggle('view',t==='view');$$('[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===t));$('#wicon').innerHTML=ICON[t]}
let ht;function help(t){const h=$('#help');h.textContent=t;h.classList.add('on');clearTimeout(ht);ht=setTimeout(()=>h.classList.remove('on'),3200)}
let mt,won=false;function mission(t,sub){const m=$('#mission');m.textContent=t;if(sub){const s=document.createElement('small');s.textContent=sub;m.appendChild(s)}m.classList.add('on');clearTimeout(mt);mt=setTimeout(()=>m.classList.remove('on'),2200)}
function radarDots(){const r=$('#radar');r.querySelectorAll('.dot,.pasillo').forEach(d=>d.remove());const n=deck.length,cols=Math.max(2,Math.ceil(Math.sqrt(n*1.8))),rows=Math.ceil(n/cols);
 deck.forEach((s,i)=>{const row=Math.floor(i/cols),c0=i%cols,col=row%2?cols-1-c0:c0,x=(col+.5)/cols*100,y=22+(row+.5)/rows*72;
  if(i){const p=document.createElement('span');p.className='pasillo';const pr=Math.floor((i-1)/cols),pc0=(i-1)%cols,pcol=pr%2?cols-1-pc0:pc0,px=(pcol+.5)/cols*100,py=22+(pr+.5)/rows*72;
   p.style.cssText=`left:${Math.min(px,x)}%;top:${Math.min(py,y)}%;width:${Math.abs(px-x)}%;height:${Math.abs(py-y)}%`;r.appendChild(p)}
  const d=document.createElement('span');d.className='dot';d.style.left=x+'%';d.style.top=y+'%';d.dataset.i=i;d.title=s.title||('Lámina '+(i+1));r.appendChild(d)})}
$('#radar').onclick=e=>{if(document.body.classList.contains('mapaplegado')){plegarMapa(false);return}const i=e.target.dataset.i;show(i!==undefined?+i:cur+1)};
// El mapa se pliega a una pestañita «Mapa» para que no tape la lámina; tocarla lo vuelve a abrir.
function plegarMapa(v){document.body.classList.toggle('mapaplegado',v);$('#radar').title=v?'Mostrar el mapa de láminas':'Mapa de la nave: toca una sala para ir a esa lámina';savePrefs()}
$('#plegar').onclick=e=>{e.stopPropagation();plegarMapa(true)};
function hud(){const n=deck.length,p=x=>String(x).padStart(2,'0');$('#pos').textContent=`${cur+1} / ${n}`;$('#money').textContent=`${p(cur+1)}/${p(n)}`;$('#prog').style.width=(n>1?cur/(n-1)*100:100)+'%';$$('#radar .dot').forEach(d=>d.classList.toggle('cur',+d.dataset.i===cur))}
setInterval(()=>{const d=new Date();$('#clock').textContent=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')},1000);
function show(i,quiet){const prev=cur;cur=Math.max(0,Math.min(deck.length-1,i));$$('.slide').forEach((s,j)=>s.classList.toggle('on',j===cur));
 Object.entries(plots).forEach(([id,p])=>id===slide().id?p.start():p.stop());hud();draw();
 if(!quiet&&prev!==cur){if(cur===deck.length-1&&deck.length>1&&!won){won=true;mission('¡Misión cumplida!','Todas las láminas completadas')}else if(slide().title&&slide().type!=='board'&&slide().type!=='img')mission(slide().title.replace(/\$/g,'').replace(/\\[a-zA-Z]+/g,''))}
 if(admin&&sala&&!quiet)pushState()}
$$('[data-t]').forEach(b=>b.onclick=()=>{if(b.dataset.t==='pen'&&tool==='pen'){togglePens();return}setTool(b.dataset.t);if(b.dataset.t==='pen'&&!penTip){penTip=1;help('Toca otra vez el lápiz para elegir pluma, bolígrafo, lápiz o plumón')}});
let penTip=0;const pens=$('#pens');
pens.innerHTML=Object.entries(PLUMAS).filter(([k])=>k!=='hl').map(([k,v])=>`<button class="pk" data-k="${k}"><canvas width="120" height="36"></canvas><span>${v.n}</span></button>`).join('')+`<div class="pszs">${SIZES.map(([n],i)=>`<button class="hb" data-sz="${i}">${n}</button>`).join('')}</div>`;
function previews(){pens.querySelectorAll('.pk').forEach(b=>{const c=b.querySelector('canvas'),x=c.getContext('2d');x.clearRect(0,0,120,36);const pts=[];for(let i=0;i<=40;i++){const t=i/40;pts.push([8+t*104,18+Math.sin(t*Math.PI*2)*9,.25+.75*Math.sin(t*Math.PI)])}
 const keep=inkCtx;inkCtx=x;drawStroke({id:'pv',p:pts,c:'#eafff4',w:SIZES[si][1],t:'pen',k:b.dataset.k});inkCtx=keep;b.classList.toggle('on',b.dataset.k===penKind)});pens.querySelectorAll('[data-sz]').forEach(b=>b.classList.toggle('on',+b.dataset.sz===si))}
function togglePens(force){const on=force!==undefined?force:!pens.classList.contains('on');pens.classList.toggle('on',on);if(!on)return;previews();
 const r=$('[data-t=pen]').getBoundingClientRect(),pw=pens.offsetWidth,ph=pens.offsetHeight,vw=innerWidth,vh=innerHeight,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 let x,y;if(bar.edge==='left'){x=r.right+10;y=r.top}else if(bar.edge==='right'){x=r.left-pw-10;y=r.top}else if(bar.edge==='top'){x=r.left;y=r.bottom+10}else{x=r.left;y=r.top-ph-10}
 pens.style.left=cl(x,8,vw-pw-8)+'px';pens.style.top=cl(y,8,vh-ph-8)+'px'}
pens.addEventListener('click',e=>{const k=e.target.closest('[data-k]'),z=e.target.closest('[data-sz]');if(k){penKind=k.dataset.k;try{localStorage.setItem(KEY+'-pluma',penKind)}catch(_){}togglePens(false)}if(z){si=+z.dataset.sz;$('#size').textContent=SIZES[si][0];previews()}});
document.addEventListener('pointerdown',e=>{if(pens.classList.contains('on')&&!e.target.closest('#pens,[data-t=pen]'))togglePens(false)});
try{const pk=localStorage.getItem(KEY+'-pluma');if(PLUMAS[pk]&&pk!=='hl')penKind=pk}catch(e){}
$('#sws').innerHTML=INK.map((c,i)=>`<button class="sw${c===color?' on':''}" data-c="${i}" style="background:${c}" aria-label="Color ${i+1}"></button>`).join('');
$$('.sw[data-c]').forEach(b=>b.onclick=()=>{color=INK[+b.dataset.c];$$('.sw').forEach(x=>x.classList.toggle('on',x===b));if(tool==='view'||tool==='er')setTool('pen')});
/* ---------- más colores: colores Pantone del año (hex aproximados) y selector libre ---------- */
const PANTONE=[['Cloud Dancer',2026,'#F0EEE9'],['Mocha Mousse',2025,'#A47864'],['Peach Fuzz',2024,'#FFBE98'],['Viva Magenta',2023,'#BB2649'],['Very Peri',2022,'#6667AB'],['Illuminating',2021,'#F5DF4D'],['Ultimate Gray',2021,'#939597'],['Classic Blue',2020,'#0F4C81'],['Living Coral',2019,'#FF6F61'],['Ultra Violet',2018,'#5F4B8B'],['Greenery',2017,'#88B04B'],['Rose Quartz',2016,'#F7CAC9'],['Serenity',2016,'#92A8D1'],['Marsala',2015,'#955251'],['Radiant Orchid',2014,'#B163A3'],['Emerald',2013,'#009473'],['Tangerine Tango',2012,'#DD4124'],['Honeysuckle',2011,'#D94F70'],['Turquoise',2010,'#45B5AA'],['Mimosa',2009,'#F0C05A'],['Blue Iris',2008,'#5A5B9F'],['Chili Pepper',2007,'#9B1B30'],['Sand Dollar',2006,'#DECDBE'],['Blue Turquoise',2005,'#53B0AE'],['Tigerlily',2004,'#E2583E'],['Aqua Sky',2003,'#7BC4C4'],['True Red',2002,'#BF1932'],['Fuchsia Rose',2001,'#C74375'],['Cerulean',2000,'#9BB7D4']];
const BASICOS=[['Pantone Black C','','#2D2926'],['Reflex Blue C','','#001489'],['Process Cyan C','','#00AEEF'],['Green C','','#00AB84'],['355 C','','#009639'],['Process Magenta C','','#D62598'],['Yellow C','','#FEDD00'],['Red 032 C','','#EF3340'],['Purple C','','#BB29BB'],['Cool Gray 7 C','','#97999B'],['Transformative Teal (WGSN 2026)','','#11545A'],['Blanco','','#FFFFFF']];
const paleta=$('#paleta'),mas=$('#masColores'),okHex=v=>/^#[0-9a-fA-F]{6}$/.test(v);
const fila=(t,arr)=>`<p class="pt">${t}</p><div class="pgrid">${arr.map(([n,a,c])=>`<button class="pc" data-hex="${c}" style="background:${c}" title="${esc(n)}${a?' '+a:''}" aria-label="${esc(n)}${a?' '+a:''}"></button>`).join('')}</div>`;
paleta.innerHTML=fila('Pantone, color del año 2000–2026',PANTONE)+fila('Pantone básicos',BASICOS)+`<label class="libre">Otro color <input type="color" id="colorLibre" value="#11545A"></label><p class="pnom" id="pnom">Toca un color</p>`;
function usarColor(c,nombre){if(!okHex(c))return;color=c.toLowerCase();$$('.sw').forEach(x=>x.classList.remove('on'));mas.classList.add('on');mas.style.setProperty('--elegido',c);$('#pnom').textContent=nombre||c.toUpperCase();
 paleta.querySelectorAll('.pc').forEach(b=>b.classList.toggle('on',b.dataset.hex.toLowerCase()===color));try{localStorage.setItem(KEY+'-color',JSON.stringify([c,nombre||'']))}catch(_){}if(tool==='view'||tool==='er')setTool('pen')}
function togglePaleta(force){const on=force!==undefined?force:!paleta.classList.contains('on');paleta.classList.toggle('on',on);if(!on)return;
 const r=mas.getBoundingClientRect(),pw=paleta.offsetWidth,ph=paleta.offsetHeight,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 let x=r.left+r.width/2-pw/2,y=r.top-ph-10;if(y<8)y=r.bottom+10;
 if(document.querySelector('#bar.v')){x=r.right+10;if(x+pw>innerWidth-8)x=r.left-pw-10;y=r.top+r.height/2-ph/2}
 paleta.style.left=cl(x,8,innerWidth-pw-8)+'px';paleta.style.top=cl(y,8,innerHeight-ph-8)+'px'}
mas.onclick=()=>togglePaleta();
paleta.addEventListener('click',e=>{const b=e.target.closest('.pc');if(b){usarColor(b.dataset.hex,b.title);togglePaleta(false)}});
$('#colorLibre').addEventListener('input',e=>usarColor(e.target.value,'Color libre '+e.target.value.toUpperCase()));
document.addEventListener('pointerdown',e=>{if(paleta.classList.contains('on')&&!e.target.closest('#paleta,#masColores'))togglePaleta(false)});
try{const g=JSON.parse(localStorage.getItem(KEY+'-color')||'null');if(g&&okHex(g[0]))mas.style.setProperty('--elegido',g[0])}catch(_){}
$('#size').onclick=()=>{si=(si+1)%SIZES.length;$('#size').textContent=SIZES[si][0]};
function undo(){const id=slide().id;for(let i=mine.length-1;i>=0;i--){const s=strokes.get(mine[i]);if(s&&s.slide===id){mine.splice(i,1);delStrokes([s.id]);return}}}
$('#undo').onclick=undo;
// Botones peligrosos: hay que mantenerlos presionados 0.8 s (con teclado basta Enter).
function hold(el,fn,msg){let t=null;const stop=()=>{clearTimeout(t);t=null;el.classList.remove('holding')};
 el.addEventListener('pointerdown',e=>{if(e.button>0)return;el.classList.add('holding');t=setTimeout(()=>{stop();fn()},800)});
 ['pointerup','pointerleave','pointercancel'].forEach(k=>el.addEventListener(k,()=>{if(t){stop();help(msg)}}));
 el.addEventListener('click',e=>{if(e.detail===0)fn()});el.addEventListener('contextmenu',e=>e.preventDefault())}
hold($('#clear'),()=>{delStrokes(ofSlide(slide().id).map(s=>s.id));help('Lámina limpia')},'Mantén presionado para limpiar la lámina');
// La palma no activa botones: mientras el stylus escribe (y un momento después) se ignoran los toques con el dedo.
let blockClick=false;
// Una palma deja un contacto grande; un dedo, uno chico. Y si el stylus está cerca de la pantalla (hover), la mano va a apoyarse.
const esPalma=e=>e.pointerType==='touch'&&((e.width||0)>34||(e.height||0)>34);
let escT=0;const escribiendo=()=>{document.body.classList.add('escribiendo');clearTimeout(escT);escT=setTimeout(()=>document.body.classList.remove('escribiendo'),1600)};
document.addEventListener('pointermove',e=>{if(e.pointerType==='pen'){guardUntil=Math.max(guardUntil,performance.now()+(e.buttons?900:1500));if(e.target.closest&&e.target.closest('#stage'))escribiendo()}},true);
document.addEventListener('pointerdown',e=>{if(e.pointerType==='pen'){if(e.target.closest&&e.target.closest('#stage'))escribiendo();preguntaMano()}},true);
document.addEventListener('pointerdown',e=>{
 const enUI=!!e.target.closest('#bar,#radar,.ui,#hud,#pens,#paleta');
 blockClick=e.pointerType==='touch'&&(esPalma(e)||((penDown||performance.now()<guardUntil)&&enUI));
 // palma sobre la lámina: no dibuja ni pasa lámina
 if(e.pointerType==='touch'&&(esPalma(e)||(palm&&(penDown||performance.now()<guardUntil)))&&!enUI&&!e.target.closest('#menu,#lobby'))blockClick=true;
 if(blockClick){e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('click',e=>{if(blockClick){blockClick=false;e.preventDefault();e.stopPropagation()}},true);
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
function fullscreen(){const d=document,el=d.documentElement,on=d.fullscreenElement||d.webkitFullscreenElement;
 try{if(on){(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}const req=el.requestFullscreen||el.webkitRequestFullscreen;
  if(req){const r=req.call(el);if(r&&r.catch)r.catch(noFs);menu.classList.remove('on');return}}catch(e){}noFs()}
function noFs(){document.body.classList.add('mini');savePrefs();placeBar();help('Este navegador no deja pantalla completa. En iPhone: Compartir → Agregar a inicio y ábrela desde el ícono.')}
$('#fs').onclick=fullscreen;$('#fsb').onclick=fullscreen;
$('#mini').onclick=()=>{document.body.classList.toggle('mini');savePrefs();placeBar()};
function savePrefs(){try{localStorage.setItem(KEY+'-prefs',JSON.stringify({edge:bar.edge,pos:bar.pos,mini:document.body.classList.contains('mini'),nohud:document.body.classList.contains('nohud'),nomapa:document.body.classList.contains('nomapa'),mapaplegado:document.body.classList.contains('mapaplegado'),zurdo:document.body.classList.contains('zurdo')}))}catch(e){}}
// Barra flotante: se arrastra desde el agarre y al soltarla se pega al borde más cercano (horizontal arriba/abajo, vertical a los lados).
const barEl=$('#bar'),bar={edge:'bottom',pos:.5};
function placeBar(){const vw=innerWidth,vh=innerHeight,m=8,e=bar.edge,v=e==='left'||e==='right';
 barEl.classList.toggle('v',v);barEl.classList.toggle('h',!v);barEl.style.left='0px';barEl.style.top='0px';
 const bw=barEl.offsetWidth,bh=barEl.offsetHeight,cl=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 let x,y;if(v){x=e==='left'?m:vw-bw-m;y=cl(bar.pos*vh-bh/2,m,vh-bh-m)}else{y=e==='top'?m:vh-bh-m;x=cl(bar.pos*vw-bw/2,m,vw-bw-m)}
 barEl.style.left=x+'px';barEl.style.top=y+'px';
 const g=(v?bw:bh)+m*2;wrap.style.inset=e==='top'?g+'px 0 0 0':e==='bottom'?'0 0 '+g+'px 0':e==='left'?'0 0 0 '+g+'px':'0 '+g+'px 0 0';
 $$('[data-bp]').forEach(b=>b.classList.toggle('on',b.dataset.bp===e))}
function setEdge(e,pos){bar.edge=e;if(pos!==undefined)bar.pos=pos;placeBar();savePrefs()}
$$('[data-bp]').forEach(b=>b.onclick=()=>setEdge(b.dataset.bp,.5));
{const gp=$('#grip');let d=null;
 gp.addEventListener('pointerdown',e=>{const r=barEl.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top,moved:false};gp.setPointerCapture(e.pointerId);barEl.classList.add('drag');e.preventDefault()});
 gp.addEventListener('pointermove',e=>{if(!d)return;d.moved=true;barEl.style.left=(e.clientX-d.dx)+'px';barEl.style.top=(e.clientY-d.dy)+'px'});
 const drop=e=>{if(!d)return;barEl.classList.remove('drag');const vw=innerWidth,vh=innerHeight,x=e.clientX,y=e.clientY;
  if(d.moved){const dist={left:x,right:vw-x,top:y,bottom:vh-y},edge=Object.keys(dist).sort((a,b)=>dist[a]-dist[b])[0];setEdge(edge,(edge==='left'||edge==='right')?y/vh:x/vw)}else placeBar();d=null};
 gp.addEventListener('pointerup',drop);gp.addEventListener('pointercancel',drop)}
addEventListener('resize',placeBar);
$('#nohud').onchange=e=>{document.body.classList.toggle('nohud',e.target.checked);savePrefs()};
// Modo zurdo: la mano izquierda apoya la palma a la izquierda y abajo, así que los controles se van a la derecha.
function ponerMano(z){$('#zurdo').checked=z;document.body.classList.toggle('zurdo',z);palm=true;syncPalm();setEdge(z?'right':'left',.5);ls('mano',z?'izq':'der');help(z?'Modo zurdo: barra a la derecha, lejos de tu palma':'Modo diestro: barra a la izquierda, lejos de tu palma')}
$('#zurdo').onchange=e=>ponerMano(e.target.checked);
// La primera vez que se usa el stylus, pregunta la mano y acomoda todo.
function preguntaMano(){if(ls('mano'))return;ls('mano','preguntando');$('#mano').classList.add('on')}
$$('[data-mano]').forEach(b=>b.onclick=()=>{$('#mano').classList.remove('on');ponerMano(b.dataset.mano==='izq')});
$('#nomapa').onchange=e=>{document.body.classList.toggle('nomapa',e.target.checked);savePrefs()};

/* ---------- que la pizarra no se cierre por accidente ---------- */
// El gesto de deslizar desde el borde (o el botón atrás) se queda dentro de la pizarra.
try{history.pushState({pz:1},'',location.href)}catch(e){}
addEventListener('popstate',()=>{if(saliendo)return;try{history.pushState({pz:1},'',location.href)}catch(e){}help('Para salir usa Menú → Salir de la sala')});
// Evita el menú de mantener presionado y la selección de texto con la palma.
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});
try{const pr=JSON.parse(localStorage.getItem(KEY+'-prefs')||'{}');if(pr.mini)document.body.classList.add('mini');if(pr.zurdo){document.body.classList.add('zurdo');$('#zurdo').checked=true}if(pr.nomapa){document.body.classList.add('nomapa');$('#nomapa').checked=true}if(pr.mapaplegado!==false)document.body.classList.add('mapaplegado');if(pr.nohud){document.body.classList.add('nohud');$('#nohud').checked=true}
 const old={abajo:'bottom',izquierda:'left',derecha:'right'};bar.edge=['top','bottom','left','right'].includes(pr.edge)?pr.edge:(old[pr.bp]||'bottom');bar.pos=typeof pr.pos==='number'?pr.pos:.5}catch(e){}
/* ---------- descargar notas en PDF (vía imprimir → Guardar como PDF) ---------- */
function exportar(){const P=$('#print');P.innerHTML='';const els=$$('#slides .slide');
 Object.values(plots).forEach(p=>p.full());
 deck.forEach((s,i)=>{const pg=document.createElement('div');pg.className='pg';const cl=els[i].cloneNode(true);cl.classList.add('on');
  const oc=els[i].querySelectorAll('canvas');cl.querySelectorAll('canvas').forEach((c,j)=>{const im=new Image();try{im.src=oc[j].toDataURL('image/png')}catch(e){}im.style.cssText='position:absolute;left:0;top:0;width:'+c.style.width+';height:'+c.style.height;c.replaceWith(im)});
  pg.appendChild(cl);const ofs=document.createElement('canvas');ofs.width=W*1.5;ofs.height=H*1.5;const oc2=ofs.getContext('2d');
  const keep=ctx;oc2.setTransform(1.5,0,0,1.5,0,0);inkCtx=oc2;for(const st of ofSlide(s.id))drawStroke(st);inkCtx=keep;
  const im=new Image();im.className='inkimg';im.src=ofs.toDataURL('image/png');pg.appendChild(im);P.appendChild(pg)});
 const t0=document.title;document.title='Notas '+(sala?'sala '+sala+' ':'')+new Date().toLocaleDateString('es-MX').replace(/\//g,'-');
 const done=()=>{document.title=t0;P.innerHTML='';removeEventListener('afterprint',done)};addEventListener('afterprint',done);
 menu.classList.remove('on');setTimeout(()=>{try{window.print()}catch(e){help('Tu navegador no deja imprimir desde aquí')}},150)}
$('#pdf').onclick=exportar;$('#pdf2').onclick=exportar;
hold($('#reset'),()=>{deck=DEMO();cur=0;won=false;if(!sala)strokes.clear();commit();render();menu.classList.remove('on')},'Mantén presionado para reiniciar');
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,textarea'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
 const kk=e.key.toLowerCase();if(kk==='escape'){menu.classList.contains('on')?menu.classList.remove('on'):openMenu();return}if(menu.classList.contains('on'))return;
 if(kk==='arrowright'||kk===' '||kk==='pagedown')show(cur+1);else if(kk==='arrowleft'||kk==='pageup')show(cur-1);else if(kk==='p')setTool('pen');else if(kk==='h')setTool('hl');else if(kk==='e')setTool('er');else if(kk==='v')setTool('view');else if(kk==='m')openMenu();else if(kk==='f')fullscreen()});

/* ---------- armar presentación ---------- */
const str=(v,n)=>String(v??'').slice(0,n);
// Figuras SVG hechas por la IA: se limpian antes de mostrarlas (sin scripts, eventos ni enlaces externos).
function limpiaSVG(src){src=String(src||'').trim();if(!src||src.length>60000||!/^<svg[\s>]/i.test(src))return'';
 try{const d=new DOMParser().parseFromString(src,'image/svg+xml'),sv=d.documentElement;if(sv.nodeName.toLowerCase()!=='svg'||d.querySelector('parsererror'))return'';
  sv.querySelectorAll('script,foreignObject,iframe,object,embed,audio,video,animate[attributeName=href],set').forEach(n=>n.remove());
  for(const el of [sv,...sv.querySelectorAll('*')])for(const a of [...el.attributes]){const n=a.name.toLowerCase(),v=a.value.trim().toLowerCase();
   if(n.startsWith('on')||((n==='href'||n==='xlink:href')&&!v.startsWith('#')&&!v.startsWith('data:image/'))||v.includes('javascript:'))el.removeAttribute(a.name)}
  if(!sv.getAttribute('viewBox')){const w=parseFloat(sv.getAttribute('width'))||600,h=parseFloat(sv.getAttribute('height'))||450;sv.setAttribute('viewBox',`0 0 ${w} ${h}`)}
  sv.removeAttribute('width');sv.removeAttribute('height');sv.setAttribute('preserveAspectRatio','xMidYMid meet');return new XMLSerializer().serializeToString(sv)}catch(e){return''}}
function clean(arr){return(Array.isArray(arr)?arr:[]).slice(0,40).map(s=>{s=s||{};
 if(s.type==='img'&&okSrc(s.src))return{id:uid(),type:'img',src:okSrc(s.src),title:str(s.title,140),paper:'blanco'};
 const t=['title','text','graph','board','figure'].includes(s.type)?s.type:'text';
 const o={id:uid(),type:t,title:str(s.title,140),paper:['blanco','renglones','cuadricula','oscuro'].includes(s.paper)?s.paper:(t==='title'?'oscuro':t==='graph'||t==='board'?'cuadricula':'blanco')};
 if(t==='title'){o.kicker=str(s.kicker,60);o.subtitle=str(s.subtitle,160)}
 if(t==='text'){o.bullets=(Array.isArray(s.bullets)?s.bullets:[]).slice(0,7).map(b=>str(b,300));o.formula=str(s.formula,700).replace(/^\$+|\$+$/g,'');o.note=str(s.note,220);o.svg=limpiaSVG(s.svg)}
 if(t==='figure'){o.svg=limpiaSVG(s.svg);o.caption=str(s.caption,260);if(!o.svg){o.type='text';o.bullets=[o.caption||'(figura no disponible)']}}
 if(t==='graph'){o.fns=(Array.isArray(s.fns)?s.fns:[]).slice(0,4).map(f=>str(f,80)).filter(f=>{try{compile(f);return true}catch(e){return false}});if(!o.fns.length)o.fns=['x^2'];o.mode=GMODES.includes(s.mode)?s.mode:'recorrido';if(Array.isArray(s.modes))o.modes=s.modes.filter(m=>GMODES.includes(m));o.big=!!s.big;o.note=str(s.note,200)}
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
$('#buildFmt').onclick=()=>{const t=$('#theory').value;
 // Este botón no usa IA: solo entiende el formato (#, ##, -, graf:, pizarra:). Con texto de un PDF da láminas sin sentido.
 if(!/^\s*#{1,2}\s/m.test(t)){$('#status').textContent=pdfB64?'«Armar con formato» no usa IA y no entiende un PDF. Usa «Copiar prompt para Claude» y adjunta el PDF en Claude (o «Armar con IA» si configuraste el Worker).':'«Armar con formato» solo entiende el formato de abajo (líneas con # y ##). Para texto libre usa «Copiar prompt para Claude».';return}
 apply(clean(parseFmt(t)))};
/* ---------- mis cursos: presentaciones ya hechas en la carpeta cursos/ ---------- */
// Cada clase se carga como láminas de imagen (las páginas del PDF de Beamer), así no cambia nada del formato.
let cursos=null;
async function verCursos(){const L=$('#listaCursos');
 if(!cursos){L.textContent='Cargando…';try{const r=await fetch('cursos/cursos.json',{cache:'no-cache'});if(!r.ok)throw Error(r.status);cursos=(await r.json()).cursos||[]}catch(e){cursos=null;L.textContent='No pude cargar la lista de cursos.';return}}
 L.innerHTML=cursos.map((c,ci)=>`<div class="curso"><h5>${esc(c.nombre)} <small>${esc(c.clave||'')}</small></h5>${c.classroom?`<p class="cr">Google Classroom: <b>${esc(c.classroom)}</b></p>`:''}<div class="clases">${(c.clases||[]).map((k,ki)=>`<div class="clase"><button class="hb go" data-c="${ci}" data-k="${ki}"><b>Sesión ${ki+1}</b> ${esc(k.titulo)}</button><small>${esc(k.unidades||'')} ${(k.laminas||[]).length} láminas <a href="${esc(/^cursos\/[a-z0-9_\-\/]+\.pdf$/.test(String(k.pdf))?k.pdf:'#')}" target="_blank" rel="noopener">PDF</a></small></div>`).join('')}</div></div>`).join('')||'Todavía no hay cursos.';
 L.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=cursos[+b.dataset.c];cargarClase(c,c.clases[+b.dataset.k])})}
function cargarClase(c,k){
 const slides=(k.laminas||[]).slice(0,40).map((l,i)=>({id:String(c.id+k.id+'p'+(i+1)).replace(/[^A-Za-z0-9]/g,'').slice(0,24),type:'img',src:okSrc(l.src),title:str(l.title,140),paper:'blanco'})).filter(s=>s.src);
 if(!slides.length){$('#listaCursos').insertAdjacentText('afterbegin','Esa clase no tiene láminas. ');return}
 deck=slides;cur=0;won=false;commit();render();show(0,true);menu.classList.remove('on');mission(c.nombre,k.titulo)}
$('.mi[data-p="pc"]').addEventListener('click',verCursos);

/* ---------- importar, prompt para Claude e IA propia ---------- */
const status=t=>{$('#status').textContent=t};
const nsl=()=>Math.max(3,Math.min(30,+$('#nsl').value||10));
let pdfB64='',pdfNombre='';
const PROMPT=(txt,n,conPdf)=>`Eres un profesor experto de matemáticas que diseña clases para preparatoria y universidad. ${conPdf?'La TEORÍA viene en el PDF adjunto: léelo completo, incluidas fórmulas, tablas y figuras (abajo va también el texto extraído, que puede traer las fórmulas rotas; ante cualquier duda manda el PDF).':'Usa la TEORÍA de abajo.'} Arma una presentación de unas ${n} láminas en español claro y directo, fiel al contenido y en el mismo orden.
Devuelve SOLO JSON válido (sin texto antes ni después) con esta forma: {"slides":[...]}. Recuerda escapar cada barra invertida de LaTeX en JSON (\\frac se escribe "\\\\frac").
Tipos de lámina:
{"type":"title","kicker":"materia o tema corto","title":"título corto","subtitle":"una línea"}
{"type":"text","title":"...","bullets":["..."],"formula":"LaTeX sin signos $ (opcional; puede usar \\begin{aligned})","note":"pie opcional","svg":"figura SVG opcional, se muestra a la derecha","paper":"blanco"}
{"type":"figure","title":"...","svg":"<svg viewBox='0 0 1200 620' ...>...</svg>","caption":"qué muestra la figura, puede llevar $...$"}
{"type":"graph","title":"...","fns":["x^2"],"modes":["uno o dos de: recorrido, tangente, secante, derivada, notables, area, riemann"],"note":"qué observar, una línea"}
{"type":"board","title":"Ejercicio: ...","paper":"renglones|cuadricula"}
Reglas:
- La primera lámina es title. Definiciones, teoremas y fórmulas importantes van completos y exactos en LaTeX. Máximo 5 viñetas por lámina y 20 palabras por viñeta; matemáticas en línea entre $...$.
- Incluye ejemplos resueltos paso a paso cuando el PDF los tenga (usa formula con \\begin{aligned} para los pasos).
- Cuando una idea se entienda mejor con un dibujo (conjuntos, regiones del plano, diagramas, triángulos, rectas numéricas, flechas de funciones, tablas), dibújala tú como SVG, como harías con TikZ: un solo <svg> con viewBox, sin <script>, sin imágenes externas ni eventos; trazos de 3 a 4 px, letras de 22 a 30 px en font-family sans-serif, fondo transparente, colores #14202b (tinta), #0e8a6a (verde), #2f8cff (azul) y #ff4fa3 (acento), rellenos suaves con fill-opacity 0.2. En SVG las fórmulas se escriben como texto simple (x², ≤, √, π, ∈); el LaTeX va en bullets, formula y caption.
- Para funciones de una variable usa mejor una lámina graph (animada): "fns" con sintaxis de calculadora y variable x: x^2, 3*x-1, sin(x), cos(x), sqrt(x), exp(x), ln(x), abs(x); máximo 3; puedes usar la letra a como parámetro con deslizador.
- Termina con uno o dos ejercicios en láminas board. No inventes contenido que no esté en la teoría salvo ejemplos sencillos.
TEORÍA (texto extraído):
"""${txt.slice(0,conPdf?20000:40000)}"""`;
function importText(t){const m=String(t).match(/\{[\s\S]*\}|\[[\s\S]*\]/);if(!m){status('No encontré JSON. ¿Pegaste la respuesta completa?');return}
 try{const v=JSON.parse(m[0]);apply(clean(Array.isArray(v)?v:v.slides))}catch(e){status('El JSON no es válido: '+e.message)}}
$('#copyPrompt').onclick=async()=>{const txt=$('#theory').value.trim();if(!txt&&!pdfB64){status('Pega primero tu teoría o sube un PDF.');return}const p=PROMPT(txt,nsl(),!!pdfB64);
 try{await navigator.clipboard.writeText(p);status(pdfB64?`Prompt copiado. En Claude adjunta tu PDF (${pdfNombre}) y pega el prompt; copia el JSON que te dé, pégalo aquí y presiona «Importar JSON».`:'Prompt copiado. Pégalo en Claude, copia el JSON que te dé, pégalo aquí y presiona «Importar JSON».')}
 catch(e){$('#theory').value=p;$('#theory').select();status('Copia el texto seleccionado y pégalo en Claude.')}};
$('#importJSON').onclick=()=>importText($('#theory').value);
if(!IA_URL)$('#buildAI').style.display='none';
$('#buildAI').onclick=async()=>{const txt=$('#theory').value.trim();if(!txt&&!pdfB64){status('Pega primero tu teoría o sube un PDF.');return}
 const b=$('#buildAI');b.disabled=true;status(pdfB64?'Claude está leyendo el PDF y armando las láminas… (puede tardar uno o dos minutos)':'Armando la misión…');
 try{const r=await fetch(IA_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt:PROMPT(txt,nsl(),!!pdfB64),pdf:pdfB64||undefined})});
  if(!r.ok)throw Error('el servidor respondió '+r.status);const j=await r.json();importText(j.text||'')}
 catch(e){status('No se pudo armar: '+e.message)}finally{b.disabled=false}};


/* ---------- subir PDF o texto como teoría ---------- */
// pdf.js 3.11.174 desde cdnjs: primero el worker como script (sin hilo aparte), luego la librería.
let pdfLib=null;
function cargarPdf(){if(pdfLib)return pdfLib;const add=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('no se pudo cargar el lector de PDF'));document.head.appendChild(s)});
 const B='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';pdfLib=add(B+'pdf.worker.min.js').then(()=>add(B+'pdf.min.js')).then(()=>{const L=window.pdfjsLib;L.GlobalWorkerOptions.workerSrc=B+'pdf.worker.min.js';return L});pdfLib.catch(()=>{pdfLib=null});return pdfLib}
$('#pdfIn').onchange=async e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;const st=t=>{$('#status').textContent=t};st('Leyendo '+f.name+'…');
 try{let txt='',pags=0;
  if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){const buf=await f.arrayBuffer();
   if(buf.byteLength<=24e6){pdfB64=await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]||'');fr.readAsDataURL(new Blob([buf],{type:'application/pdf'}))});pdfNombre=f.name}else{pdfB64='';pdfNombre=''}
   const L=await cargarPdf();const doc=await L.getDocument({data:new Uint8Array(buf.slice(0)),isEvalSupported:false}).promise;pags=doc.numPages;
   for(let i=1;i<=pags;i++){const c=await (await doc.getPage(i)).getTextContent();txt+=c.items.map(it=>it.str+(it.hasEOL?'\n':' ')).join('')+'\n\n';st(`Leyendo página ${i} de ${pags}…`)}}
  else if(/\.json$/i.test(f.name)){st('Importando '+f.name+'…');importText(await f.text());return}
  else txt=await f.text();
  txt=txt.replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  if(txt.length<40&&!pdfB64){st('Ese PDF parece escaneado (son fotos de páginas) y no trae texto que se pueda leer. Prueba con un PDF que permita seleccionar el texto.');return}
  if(txt.length<40&&pdfB64){st(`PDF cargado (${pags} páginas). No trae texto seleccionable, pero se manda completo a Claude, que lo lee como imagen. Usa «Armar con IA» o «Copiar prompt para Claude».`);return}
  const t=$('#theory');t.value=(t.value.trim()?t.value.trim()+'\n\n':'')+txt;
  st(`Listo: ${f.name}${pags?` (${pags} páginas)`:''}, ${txt.length<1000?txt.length+' caracteres':Math.round(txt.length/1000)+' mil caracteres'}.${txt.length>40000?' Es largo: se usarán los primeros 40 mil; si quieres, borra lo que no sea del tema.':''} Ahora dale a armar.`)}
 catch(err){st('No pude leer el archivo: '+(err&&err.message||err))}};

/* ---------- guardar y sincronizar ---------- */
let writing=false,dirty=false,ct,lastDeck='';
function commit(){saveLocal();clearTimeout(ct);ct=setTimeout(pushState,400)}
async function pushState(){if(!sala||!admin)return;dirty=true;if(writing)return;writing=true;
 while(dirty){dirty=false;const ds=JSON.stringify(deck);lastDeck=ds;try{await FB.update(R('estado'),{i:cur,deck:ds})}catch(e){help('No se pudo sincronizar la clase');break}}writing=false}
function liveText(t){$('#livetxt').textContent=t}
function crew(lista){const c=$('#crew');c.innerHTML=lista.slice(0,8).map(n=>astro(colorDe(n),'mini')).join('')+(lista.length>8?`<b>+${lista.length-8}</b>`:'');c.title=lista.join(', ')}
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
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(KEY+'-'+k)||'null');localStorage.setItem(KEY+'-'+k,JSON.stringify(v))}catch(e){return null}};
function nuevaLlave(){const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';const r=crypto.getRandomValues(new Uint32Array(10));for(const x of r)c+=abc[x%abc.length];return c}
async function crearSala(){await conectar();let c='';
 for(let k=0;k<6;k++){c=nuevoCodigo();const s=await FB.get(FB.ref(fb.db,'pizarras/'+c+'/owner'));if(!s.exists())break}
 await FB.set(FB.ref(fb.db,'pizarras/'+c),{owner:fb.uid,creada:FB.serverTimestamp(),permisos:{escribir:true},estado:{i:cur,deck:JSON.stringify(deck)},jugadores:{[fb.uid]:{apodo:'Profe'}}});
 const llave=nuevaLlave();await FB.set(FB.ref(fb.db,'llaves/'+c),llave);const L=ls('llaves')||{};L[c]=llave;ls('llaves',L);
 try{const m=JSON.parse(localStorage.getItem(KEY+'-salas')||'[]');m.unshift(c);localStorage.setItem(KEY+'-salas',JSON.stringify(m.slice(0,10)))}catch(e){}
 await unirse(c,'Profe')}
async function unirse(c,apodo){await conectar();c=String(c).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);
 const o=await FB.get(FB.ref(fb.db,'pizarras/'+c+'/owner'));if(!o.exists())throw Error('No hay ninguna sala con el código '+c);
 sala=c;admin=o.val()===fb.uid||(await FB.get(R('admins/'+fb.uid))).exists();
 if(admin)apodo='Profe';
 await FB.set(R('jugadores/'+fb.uid),{apodo:String(apodo).slice(0,20)});
 ls('ultima',{sala:c,apodo});
 const lv=(ls('llaves')||{})[c];if(admin&&lv){$('#llave').textContent=lv;$('#llaveBox').hidden=false}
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
 const gente=()=>{const ids=Object.keys(cn);crew(ids.map(id=>(jug[id]||{}).apodo||'Alguien'));const ul=$('#gente');ul.innerHTML='';
  ids.forEach(id=>{const li=document.createElement('li'),nm=(jug[id]||{}).apodo||'Alguien';li.innerHTML=astro(colorDe(nm),'mini');li.append(nm+(id===fb.uid?' (tú)':''));ul.appendChild(li)});
  liveText(ids.length>1?`Sala ${sala}: ${ids.length} conectados.`:`Sala ${sala}: comparte el código o el enlace.`)};
 FB.onValue(R('jugadores'),s=>{jug=s.val()||{};gente()});FB.onValue(R('conectados'),s=>{cn=s.val()||{};gente()});
 history.replaceState(null,'','?sala='+sala);
 $('#salirMenu').hidden=false;
 FB.onValue(R('owner'),s=>{if(!s.exists()&&!saliendo){saliendo=true;ls('ultima',{});location.href=location.pathname+'?cerrada=1'}});
 $('#code').textContent=sala;$('#salaInfo').hidden=false;$('#noSala').hidden=true;
 lobby.classList.remove('on');mission('Sala '+sala,admin?'Tú presentas':'Bienvenido, '+apodo)}
$('#lock').onchange=e=>{if(sala&&admin)FB.set(R('permisos/escribir'),!e.target.checked).catch(()=>help('No se pudo cambiar'))};
$('#copyLink').onclick=async()=>{const u=location.origin+location.pathname+'?sala='+sala;try{await navigator.clipboard.writeText(u);help('Enlace copiado')}catch(e){help(u)}};
const salir=()=>{ls('ultima',{});saliendo=true;location.href=location.pathname};
hold($('#leave'),salir,'Mantén presionado para salir de la sala');
hold($('#salirMenu'),salir,'Mantén presionado para salir de la sala');
const olvidar=c=>{ls('salas',(ls('salas')||[]).filter(x=>x!==c));const L=ls('llaves')||{};delete L[c];ls('llaves',L);const u=ls('ultima');if(u&&u.sala===c)ls('ultima',{})};
async function borrarSala(c){await conectar();await FB.remove(FB.ref(fb.db,'pizarras/'+c));olvidar(c)}
hold($('#borrarSala'),async()=>{try{saliendo=true;await borrarSala(sala);location.href=location.pathname+'?cerrada=1'}catch(e){saliendo=false;help('No se pudo borrar la sala: '+e.message)}},'Mantén presionado para cerrar y borrar la sala');
let saliendo=false;
// Aviso si se cierra o recarga por accidente estando en una sala.
addEventListener('beforeunload',e=>{if(sala&&!saliendo){e.preventDefault();e.returnValue=''}});
async function recuperar(c,llave){await conectar();c=String(c).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);llave=String(llave).toUpperCase().replace(/[^A-Z0-9]/g,'');
 await FB.set(FB.ref(fb.db,'llavesUsadas/'+c+'/'+fb.uid),llave);
 try{await FB.set(FB.ref(fb.db,'pizarras/'+c+'/admins/'+fb.uid),true)}catch(e){throw Error('La llave no coincide con esa sala')}
 const L=ls('llaves')||{};L[c]=llave;ls('llaves',L);await unirse(c,'Profe')}

/* ---------- pantalla de inicio ---------- */
const lobby=$('#lobby'),lmsg=t=>{$('#lmsg').textContent=t};
try{$('#apodo').value=localStorage.getItem(KEY+'-apodo')||''}catch(e){}
const qs=new URLSearchParams(location.search).get('sala');
if(qs){$('#codigo').value=qs.toUpperCase().slice(0,4);setTimeout(()=>$('#apodo').focus(),50)}
// Si te saliste por accidente: botón para volver, y si el enlace ya trae tu sala, entras solo.
if(new URLSearchParams(location.search).has('cerrada')){lmsg('La sala se cerró.');history.replaceState(null,'',location.pathname)}
function pintarMisSalas(){const box=$('#misSalas'),m=(ls('salas')||[]).slice(0,5);box.innerHTML='';if(!m.length)return;
 const t=document.createElement('p');t.style.margin='10px 0 6px';t.textContent='Tus salas en este dispositivo:';box.appendChild(t);
 m.forEach(c=>{const row=document.createElement('div');row.className='row';row.style.margin='0 0 6px';const nm=document.createElement('b');nm.textContent='Sala '+c;nm.style.cssText='min-width:96px;color:#fff';
  const en=document.createElement('button');en.className='hb';en.textContent='Entrar';en.onclick=async()=>{lmsg('Entrando…');try{await unirse(c,'Profe')}catch(e){olvidar(c);pintarMisSalas();lmsg(e.message)}};
  const bo=document.createElement('button');bo.className='hb hold';bo.textContent='Borrar';bo.title='Mantén presionado';
  hold(bo,async()=>{lmsg('Borrando sala '+c+'…');try{await borrarSala(c);lmsg('Sala '+c+' borrada.')}catch(e){olvidar(c);lmsg('Esa sala ya no estaba o no es tuya; la quité de la lista.')}pintarMisSalas()},'Mantén presionado para borrar la sala');
  row.append(nm,en,bo);box.appendChild(row)})}
pintarMisSalas();
const ult=ls('ultima');
if(ult&&ult.sala){const v=$('#volver');v.textContent='Volver a la sala '+ult.sala;v.hidden=false;
 v.onclick=async()=>{lmsg('Volviendo…');try{await unirse(ult.sala,ult.apodo||'Alguien')}catch(e){lmsg(e.message)}};
 if(qs&&qs.toUpperCase()===ult.sala){lmsg('Volviendo a tu sala…');unirse(ult.sala,ult.apodo||'Alguien').catch(e=>lmsg(e.message))}}
$('#recuperar').onclick=async()=>{const c=$('#rcod').value.trim(),k=$('#rllave').value.trim();if(c.length<4||k.length<8){lmsg('Escribe el código y la llave de 10 caracteres');return}
 lmsg('Recuperando…');try{await recuperar(c,k)}catch(e){lmsg(e.message)}};
$('#crear').onclick=async()=>{lmsg('Creando sala…');try{await crearSala()}catch(e){lmsg('No se pudo crear la sala: '+e.message)}};
$('#entrar').onclick=async()=>{const c=$('#codigo').value.trim(),a=$('#apodo').value.trim();if(c.length<4){lmsg('Escribe el código de 4 caracteres');return}if(!a){lmsg('Escribe tu apodo');return}
 try{localStorage.setItem(KEY+'-apodo',a)}catch(e){}lmsg('Entrando…');try{await unirse(c,a)}catch(e){lmsg(e.message)}};
$('#solo').onclick=()=>lobby.classList.remove('on');
$('#crear2').onclick=async()=>{liveText('Creando sala…');try{await crearSala();menu.classList.remove('on')}catch(e){liveText('No se pudo crear la sala: '+e.message)}};
$('#abrirInicio').onclick=()=>{menu.classList.remove('on');lobby.classList.add('on')};
$$('#lobby input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')$('#entrar').click()}));

/* ---------- arranque ---------- */
$('#lastro').innerHTML=astro('#3ddc84','flota');$('#mastro').innerHTML=astro('#3f8cff','flota chico');
new ResizeObserver(fit).observe(wrap);
setTool('view');render();placeBar();fit();
}
