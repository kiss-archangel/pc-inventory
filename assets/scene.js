/* Stage — 3D-сцена: карта України з виділеною Рівненською областю → місто (Three.js r128).
   Потребує assets/geo.js (контури). Глобальний об'єкт Stage. */
(function(){
'use strict';
const D2R=Math.PI/180,K=.1,L0=50.981,O0=26.416,COS0=Math.cos(L0*D2R),NC=80;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),eio=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,eo=t=>1-Math.pow(1-t,3),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xz=(lat,lon)=>[(lon-O0)*COS0,-(lat-L0)];
let rings=[],edgeM,caps,T,host,renderer,scene,camera,cityG,bld,ground,hemi,sun,dotsM,ctxM,lineM,pinsEl,tipEl,hudEl,ray,ready=false,shown=false,raf=0,last=0,W=1,H=1,dpr=1;
const S={u:0,ut:0,clk:0,t:0,focus:null,pend:undefined,data:{pins:[],pcs:{},sel:null},key:'',px:0,py:0,tx:0,ty:0,pm:null,P:null,rise:-1,n:0,zoom:1,zt:1,panX:0,panZ:0,panTX:0,panTZ:0};
let th=[],dl=[],cx=[],cz=[],sw=[],pcAt=[];
const MAXC=1300,TMAX=260;
/* ---- геометрія карти ---- */
const toPlane=r=>{const o=[];for(let i=0;i<r.length;i+=2)o.push(xz(r[i+1],r[i]));return o};
const inRing=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
function bounds(rs){let a=1e9,b=1e9,c=-1e9,d=-1e9;rs.forEach(r=>r.forEach(p=>{a=Math.min(a,p[0]);c=Math.max(c,p[0]);b=Math.min(b,p[1]);d=Math.max(d,p[1])}));return[a,b,c,d]}
function grid(rs,step,skip){const[x0,z0,x1,z1]=bounds(rs),out=[],dz=step*.866;let row=0;
 for(let z=z0;z<=z1;z+=dz,row++)for(let x=x0+(row&1?step/2:0);x<=x1;x+=step)if(rs.some(r=>inRing(x,z,r))&&!(skip&&skip(x,z)))out.push(x,0,z);return out}
function radTex(v,amax){const n=64,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-n/2+.5,y-n/2+.5)/(n/2),i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v;d[i+3]=clamp(1.15-r*1.15)*amax}
 const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.needsUpdate=true;t.magFilter=t.minFilter=T.LinearFilter;return t}
const VS='uniform float uScale,uWorld,uGlow,uN,uT;varying float vW;uniform vec3 uC['+NC+'];varying float vG,vD;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float g=0.;'+
 'if(uGlow>.5){for(int i=0;i<'+NC+';i++){if(float(i)>=uN)break;g=max(g,uC[i].z*smoothstep(.05,0.,length(position.xz-uC[i].xy)));}}'+
 'vG=g;vD=length(position.xz);vW=uGlow>.5?pow(max(0.,sin(vD*6.-uT*1.8)),10.):0.;gl_PointSize=clamp(uWorld*(1.+g*.9)*uScale/-mv.z,1.3,7.);}';
const FS='uniform vec3 uColor,uHot;uniform float uFade,uAlpha,uGlow;varying float vW;varying float vG,vD;void main(){float fd=uGlow>.5?1.:1.-smoothstep(1.4,4.6,vD);gl_FragColor=vec4(mix(mix(uColor,vec3(.18,.61,1.),vW*.8),uHot,vG),uAlpha*uFade*fd*(.62+.38*vG));}';
function dotsMat(glow,color,world,alpha){return new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:VS,fragmentShader:FS,uniforms:{uT:{value:0},uScale:{value:1},uWorld:{value:world},uGlow:{value:glow},uN:{value:0},uC:{value:Array.from({length:NC},()=>new T.Vector3())},uColor:{value:new T.Color(color)},uHot:{value:new T.Color(0xe8552d)},uFade:{value:1},uAlpha:{value:alpha}}})}

function setZoom(z){S.zt=clamp(z,.55,2.8);updHud()}
function resetView(){S.zt=1;S.panTX=0;S.panTZ=0;updHud()}
function updHud(){if(!hudEl)return;const pct=Math.round(S.zt*100);const lbl=hudEl.querySelector('.zm-v');if(lbl)lbl.textContent=pct+'%';const rst=hudEl.querySelector('[data-z="0"]');if(rst)rst.style.opacity=(Math.abs(S.zt-1)<.02&&Math.hypot(S.panTX,S.panTZ)<.01)?'.45':'1'}

function init(el){
 if(ready)return true;T=window.THREE;if(!T||!el||!window.GEO)return false;host=el;
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){return false}
 dpr=Math.min(window.devicePixelRatio||1,2);renderer.setPixelRatio(dpr);renderer.setClearColor(0xffffff,0);host.appendChild(renderer.domElement);
 scene=new T.Scene();scene.fog=new T.Fog(0xfbfbfb,2.3*K,5.4*K);camera=new T.PerspectiveCamera(35,1,.01,80);ray=new T.Raycaster();
 const riv=window.GEO.rivne.map(toPlane),ua=window.GEO.ua.map(toPlane),mob=innerWidth<700;
 const g1=new T.BufferGeometry();g1.setAttribute('position',new T.Float32BufferAttribute(grid(riv,mob?.02:.0155),3));
 dotsM=dotsMat(1,0x4b4b52,.0088,.95);const d1=new T.Points(g1,dotsM);d1.renderOrder=2;scene.add(d1);
 const g2=new T.BufferGeometry();g2.setAttribute('position',new T.Float32BufferAttribute(grid(ua,mob?.075:.05,(x,z)=>riv.some(r=>inRing(x,z,r))),3));
 ctxM=dotsMat(0,0x9a9aa4,.0115,.7);const d2=new T.Points(g2,ctxM);d2.renderOrder=1;scene.add(d2);
 riv.forEach(r=>{const p=[];r.forEach(q=>p.push(q[0],.002,q[1]));const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));lineM=new T.LineBasicMaterial({color:0x17171a,transparent:true,opacity:.3});scene.add(new T.LineLoop(g,lineM))});
 extras(riv);
 const sh=new T.Mesh(new T.PlaneGeometry(3.6,3.6).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:radTex(120,34),transparent:true,depthWrite:false,fog:false}));sh.position.y=-.006;sh.material.name='shadow';scene.add(sh);S.shadow=sh;
 cityG=new T.Group();cityG.matrixAutoUpdate=false;scene.add(cityG);
 const bg=new T.BoxGeometry(1,1,1);bg.translate(0,.5,0);
 bld=new T.InstancedMesh(bg,new T.MeshLambertMaterial({color:0xffffff}),MAXC);bld.count=0;bld.frustumCulled=false;bld.instanceColor=new T.InstancedBufferAttribute(new Float32Array(MAXC*3),3);cityG.add(bld);
 caps=new T.InstancedMesh(bg,new T.MeshBasicMaterial({color:0x17171a}),TMAX);caps.count=0;caps.frustumCulled=false;cityG.add(caps);
 ground=new T.Mesh(new T.PlaneGeometry(3.2,3.2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:radTex(252,255),transparent:true,depthWrite:false,fog:false,opacity:0}));ground.position.y=-.003;ground.renderOrder=-1;cityG.add(ground);
 hemi=new T.HemisphereLight(0xffffff,0xb9b9c2,.6);scene.add(hemi);sun=new T.DirectionalLight(0xffffff,.6);sun.position.set(-1,1.7,1.1);cityG.add(sun);cityG.add(sun.target);
 pinsEl=document.createElement('div');pinsEl.className='pins';host.appendChild(pinsEl);
 tipEl=document.createElement('div');tipEl.className='tip';host.appendChild(tipEl);
 hudEl=document.createElement('div');hudEl.className='map-hud';
 hudEl.innerHTML='<button type="button" data-z="1" title="Збільшити масштаб (+)">＋</button><span class="zm-v" title="Поточний масштаб">100%</span><button type="button" data-z="-1" title="Зменшити масштаб (−)">−</button><button type="button" data-z="0" title="Скинути вигляд (0)">⟲</button>';
 host.appendChild(hudEl);
 hudEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=+b.dataset.z;if(d===0)resetView();else setZoom(S.zt*(d>0?1.25:.8))});
 pinsEl.addEventListener('click',e=>{const b=e.target.closest('.pin');if(b&&Stage.onPick)Stage.onPick(b.dataset.c)});
 bindControls();
 addEventListener('resize',resize);addEventListener('pointermove',onMove,{passive:true});
 addEventListener('click',e=>{if(!ready||!shown||S.u<.97||e.button||dragMoved||e.target.closest?.('.hcards,.pills,.big,.ddm,header,.modsec,dialog,.pin,.map-hud'))return;const r=host.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);const h=ray.intersectObject(bld)[0],p=h&&pcAt[h.instanceId];if(p&&p.id&&Stage.onPickPC)Stage.onPickPC(p.id)});
 resize();ready=true;setData(S.data,true);if(S.want!==undefined)focus(S.want);return true}

let dragMoved=false;
function bindControls(){
 const uiSel='.hcards,.pills,.big,.ddm,header,.modsec,dialog,.pin,.map-hud';
 // Масштабування колесом миші
 addEventListener('wheel',e=>{
  if(!ready||!shown||document.querySelector('dialog[open]'))return;
  if(e.target.closest?.(uiSel))return;
  // Якщо прокрутка вниз за межі hero (до модулів), не блокуємо скрол сторінки на мобільних/вузьких екранах,
  // окрім випадків коли користувач явно крутить над картою у десктопному hero
  if(W<1100&&window.scrollY>20)return;
  e.preventDefault();
  const factor=e.deltaY<0?1.14:0.88;
  setZoom(S.zt*factor);
 },{passive:false});

 // Перетягування (pan) мишею та двопальцевий pinch-zoom на сенсорних екранах
 let dragging=false,sx=0,sy=0,px0=0,pz0=0,pinchD=0,pinchZ=1;
 addEventListener('pointerdown',e=>{
  if(!ready||!shown||e.button!==0||e.target.closest?.(uiSel))return;
  if(W<1100&&window.scrollY>20)return;
  dragging=true;dragMoved=false;sx=e.clientX;sy=e.clientY;px0=S.panTX;pz0=S.panTZ;
 });
 addEventListener('pointermove',e=>{
  if(!dragging)return;
  const dx=e.clientX-sx,dy=e.clientY-sy;
  if(Math.hypot(dx,dy)>5)dragMoved=true;
  if(!dragMoved)return;
  const spd=0.0022/S.zt;
  S.panTX=clamp(px0-dx*spd,-1.4,1.4);
  S.panTZ=clamp(pz0-dy*spd,-1.2,1.2);
  updHud();
 },{passive:true});
 addEventListener('pointerup',()=>{dragging=false});

 addEventListener('touchstart',e=>{
  if(!ready||!shown||e.target.closest?.(uiSel))return;
  if(e.touches.length===2){
   dragging=false;
   pinchD=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
   pinchZ=S.zt;
  }
 },{passive:true});
 addEventListener('touchmove',e=>{
  if(!ready||!shown||e.touches.length!==2||!pinchD)return;
  if(e.target.closest?.(uiSel))return;
  e.preventDefault();
  const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  setZoom(pinchZ*(d/pinchD));
 },{passive:false});
 addEventListener('touchend',()=>{pinchD=0},{passive:true});

 // Клавіші +, -, 0
 addEventListener('keydown',e=>{
  if(!ready||!shown||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
  if(e.key==='='||e.key==='+')setZoom(S.zt*1.22);
  else if(e.key==='-'||e.key==='_')setZoom(S.zt*0.82);
  else if(e.key==='0')resetView();
 });
}

function extras(riv){
 riv.forEach(r=>{const s=new T.Shape(r.map(p=>new T.Vector2(p[0],-p[1])));const m=new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x2f9bff,transparent:true,opacity:.07,depthWrite:false,fog:false}));m.position.y=-.002;scene.add(m);rings.fill=m;
  const pos=[],along=[];let len=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/.006);for(let j=0;j<n;j++){pos.push(a[0]+(b[0]-a[0])*j/n,.004,a[1]+(b[1]-a[1])*j/n);along.push(len+d*j/n)}len+=d}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('al',new T.Float32BufferAttribute(along.map(v=>v/len),1));
  edgeM=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uFade:{value:1},uS:{value:dpr}},
   vertexShader:'attribute float al;uniform float uT,uS;varying float v;void main(){v=pow(fract(al*3.-uT*.22),5.);gl_PointSize=(1.5+v*3.5)*uS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform float uFade;varying float v;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(mix(vec3(.18,.61,1.),vec3(.96,.53,.12),v),(.25+.75*v)*uFade);}'});
  scene.add(new T.Points(g,edgeM))})}
function setRings(){rings.forEach(m=>{scene.remove(m);m.material.dispose()});rings.length=0;const g=rings.geo||(rings.geo=new T.RingGeometry(.84,1,40).rotateX(-Math.PI/2));
 S.pp.forEach((p,idx)=>{const pin=S.data.pins[idx],isHQ=pin?.hq,isSel=pin?.sel;
  const col=isSel?0xe8552d:(isHQ?0x17171a:(pin?.st=='bad'?0xd6402a:pin?.st=='warn'?0xf0a23b:0x2fb872));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:col,transparent:true,depthWrite:false,fog:false}));
  m.position.set(p[0],.001,p[1]);m.userData.hq=isHQ;m.userData.sel=isSel;scene.add(m);rings.push(m)})}
function resize(){W=Math.max(1,host.clientWidth||innerWidth);H=Math.max(1,host.clientHeight||innerHeight);renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();const s=H*dpr/(2*Math.tan(camera.fov*D2R/2));dotsM.uniforms.uScale.value=ctxM.uniforms.uScale.value=s}
function onMove(e){S.tx=e.clientX/innerWidth*2-1;S.ty=e.clientY/innerHeight*2-1;
 if(!ready||S.u<.97||(e.target.closest&&e.target.closest('.hcards,.pills,.big,.ddm,header,.map-hud'))){tipEl.style.opacity=0;return}
 const r=host.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);
 const h=ray.intersectObject(bld)[0],p=h&&pcAt[h.instanceId];
 if(p){tipEl.textContent=p.tip;tipEl.style.cssText='opacity:1;transform:translate('+(e.clientX-r.left+14)+'px,'+(e.clientY-r.top+14)+'px)';document.body.style.cursor='pointer'}else{tipEl.style.opacity=0;document.body.style.cursor=''}}
function setData(d,force){const k=JSON.stringify(d);if(!force&&k==S.key)return;S.key=k;S.data=d;if(!ready)return;
 pinsEl.innerHTML=d.pins.map(p=>{
  const isSel=p.sel||d.sel===p.name||d.sel===p.city;
  return`<button type="button" class="pin st-${esc(p.st||'ok')}${p.hq?' hq':''}${isSel?' sel':''}" data-c="${esc(p.name)}"><svg class="p-lead" width="2" height="2"><line x1="0" y1="0" x2="0" y2="0"/></svg><i class="p-dot"></i><span class="p-card"><em class="p-ind"></em><span class="p-name">${esc(p.title||p.name)}</span><b class="p-val">${esc(p.label)}</b></span></button>`;
 }).join('');
 const n=Math.min(NC,d.pins.length);dotsM.uniforms.uN.value=n;S.pp=d.pins.map(p=>xz(p.lat,p.lon));setRings();
 if(S.focus&&S.u>0){buildCity(S.focus);S.rise=-1}}
function focus(name){if(!ready){S.want=name;return}
 if(!name){S.ut=0;S.pend=undefined;return}
 if(S.focus===name&&S.ut==1)return;
 if(S.u>0&&S.focus&&S.focus!==name)S.u=Math.min(S.u,.45);
 start(name)}
function start(name){let i=S.data.pins.findIndex(x=>x.name==name);if(i<0)i=S.data.pins.findIndex(x=>x.city==name);if(i<0)return;const p=S.data.pins[i],q=xz(p.lat,p.lon);S.focus=name;S.pend=undefined;
 if(S.u==0)S.pm=mapPose();buildCity(name);S.P=new T.Vector3(q[0],0,q[1]);
 cityG.matrix.makeBasis(new T.Vector3(K,0,0),new T.Vector3(0,K,0),new T.Vector3(0,0,K));cityG.matrix.setPosition(S.P);cityG.matrixWorldNeedsUpdate=true;S.ut=1}
function mapPose(){const a=Math.sin(S.clk*.1)*.24,d=Math.max(3.5,3.2/camera.aspect)/S.zoom,el=56*D2R;return new T.Vector3(Math.sin(a)*d*Math.cos(el)+S.panX,d*Math.sin(el),Math.cos(a)*d*Math.cos(el)+S.panZ)}
function buildCity(name){const pcs=(S.data.pcs[name]||[]).slice(0,TMAX),rnd=rng(hash(name)),c=.037,G=46,p1=rnd()*6,p2=rnd()*6,cells=[];
 for(let i=0;i<G;i++)for(let j=0;j<G;j++){const x=(i-G/2+.5)*c,z=(j-G/2+.5)*c,r=Math.hypot(x,z),a=Math.atan2(z,x);
  if(r>.72+.08*Math.sin(a*3+p1)+.05*Math.sin(a*5+p2))continue;if(i%8==3||j%8==3||rnd()<.05)continue;cells.push({x:x+(rnd()-.5)*.006,z:z+(rnd()-.5)*.006,r})}
 const order=cells.map((q,i)=>[q.r+(rnd()-.5)*.14,i]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]),tw=new Map(),sh=pcs.slice();
 for(let i=sh.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[sh[i],sh[j]]=[sh[j],sh[i]]}
 sh.slice(0,order.length).forEach((p,k)=>tw.set(order[k],p));
 const col=new T.Color,n=Math.min(cells.length,MAXC);th=[];dl=[];cx=[];cz=[];sw=[];pcAt=[];
 for(let i=0;i<n;i++){const q=cells[i],p=tw.get(i),l=rnd();cx.push(q.x);cz.push(q.z);dl.push(clamp(q.r/.8));pcAt.push(p||null);
  if(p){th.push(p.bad?.3+rnd()*.4:.1+rnd()*.26);sw.push(.026+rnd()*.008);col.setHex(p.os=='Windows'?0x2f9bff:p.os=='Linux'?0xf5871f:0x62626c)}
  else{th.push(.014+Math.pow(rnd(),2.1)*.17*(1.25-q.r));sw.push(.02+rnd()*.014);const v=.68+l*.16;col.setRGB(v*.98,v,v*1.02)}
  col.toArray(bld.instanceColor.array,i*3)}
 bld.count=n;bld.instanceColor.needsUpdate=true;S.n=n;S.rise=-1}
function place(r){const o=new T.Object3D;let m=0;for(let i=0;i<S.n;i++){const p=clamp(r*1.9-dl[i]*.9);o.position.set(cx[i],0,cz[i]);o.scale.set(sw[i],Math.max(th[i]*eo(p),.0004),sw[i]);o.updateMatrix();bld.setMatrixAt(i,o.matrix);
  if(pcAt[i]&&pcAt[i].bad){o.position.y=o.scale.y;o.scale.set(sw[i]*1.04,.022*eo(p)+.0001,sw[i]*1.04);o.updateMatrix();caps.setMatrixAt(m++,o.matrix)}}caps.count=m;caps.instanceMatrix.needsUpdate=true;bld.instanceMatrix.needsUpdate=true}

// Кандидати зміщення плашки навколо географічної точки (ox, oy) для уникнення перекриттів
const OFFSETS=[
 [12,0],[12,-26],[12,26],[-12,0,true],[-12,-26,true],[-12,26,true],
 [16,-48],[16,48],[-16,-48,true],[-16,48,true],
 [24,-70],[24,70],[-24,-70,true],[-24,70,true],
 [0,-36,0,true],[0,36,0,true]
];

function step(dt){if(!ready)return;
 S.zoom+=(S.zt-S.zoom)*Math.min(1,dt*10);
 S.panX+=(S.panTX-S.panX)*Math.min(1,dt*10);
 S.panZ+=(S.panTZ-S.panZ)*Math.min(1,dt*10);
 if(S.u!=S.ut){const d=dt/(S.ut>S.u?1.3:1);S.u=S.ut>S.u?Math.min(S.ut,S.u+d):Math.max(S.ut,S.u-d);
  if(S.u==0&&S.pend!==undefined){const nx=S.pend;S.pend=undefined;S.focus=null;if(nx)start(nx)}}
 S.t+=dt;if(S.u==0&&!S.pend)S.clk+=dt;
 const u=S.u,e1=eio(clamp(u*1.15)),e2=eio(clamp((u-.08)/.92));
 S.px+=(S.tx-S.px)*Math.min(1,dt*3);S.py+=(S.ty-S.py)*Math.min(1,dt*3);
 const pm=u==0?mapPose():(S.pm||mapPose()),tm=new T.Vector3(S.panX,0,-.05+S.panZ);
 let pos=pm.clone(),tgt=tm.clone();
 if(u>0&&S.P){const zCity=1/clamp(S.zoom,.65,2.4);const pc=S.P.clone().add(new T.Vector3(0,1.95*K*zCity,2.75*K*zCity)),tc=S.P.clone().add(new T.Vector3(0,.34*K,0)),rm=pm.clone().sub(tm),rc=pc.clone().sub(tc),dm=rm.length(),dc=rc.length(),
  q=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(rm.clone().normalize(),rc.clone().normalize()),e2);
  tgt=tm.clone().lerp(tc,e1);pos=tgt.clone().add(rm.normalize().applyQuaternion(q).multiplyScalar(dm*Math.pow(dc/dm,e2)))}
 if(!S.cam){S.cam=pos.clone().multiplyScalar(1.7);S.look=tgt.clone()}const sm=1-Math.exp(-dt*8);S.cam.lerp(pos,sm);S.look.lerp(tgt,sm);pos=S.cam.clone();tgt=S.look.clone();
 camera.up.set(0,1,0);camera.position.copy(pos);camera.lookAt(tgt);
 const k=pos.distanceTo(tgt)*.012*(1-e1*.4);camera.position.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),S.px*k).addScaledVector(new T.Vector3(0,1,0),-S.py*k*.7);camera.lookAt(tgt);
 const wide=W>=1100;camera.setViewOffset(W,H,wide?W*.04:0,wide?H*(.08*e1-.01):H*(.13*e1+.15*(1-e1)),W,H);
 const f=1-ss(.5,.9,u);dotsM.uniforms.uFade.value=ctxM.uniforms.uFade.value=f;lineM.opacity=.3*f;dotsM.uniforms.uT.value=S.t;edgeM.uniforms.uT.value=S.t;edgeM.uniforms.uFade.value=f;rings.fill.material.opacity=.07*f;
 S.shadow.material.opacity=f;ground.material.opacity=ss(.5,.95,u);
 const rs=eo(clamp((u-.35)/.65));if(Math.abs(rs-S.rise)>.002){place(rs);S.rise=rs}bld.visible=caps.visible=ground.visible=u>.4;

 // Адаптація рівня деталізації (LOD) до масштабу та розміру екрана
 const mob=W<700;
 const farMode=S.zoom<(mob?.95:.78);
 const closeMode=S.zoom>=(mob?1.25:1.3);
 pinsEl.classList.toggle('lod-far',farMode);
 pinsEl.classList.toggle('lod-close',closeMode);
 if(hudEl)hudEl.style.opacity=u<.35?'1':'0';

 // Оновлення позицій маркерів та інтелектуальне розведення підписів без накладання
 const pins=S.data.pins,pp=S.pp||[],ac=dotsM.uniforms.uC.value,cp=[];
 for(let i=0;i<Math.min(NC,pp.length);i++){const a=eo(clamp((S.t-.5-i*.08)/.7));ac[i].set(pp[i][0],pp[i][1],a*(pins[i]?.hq?.4:.2));cp[i]=a}

 S.pSt=S.pSt||{};
 const pLerp=1-Math.exp(-dt*11);
 const els=pinsEl.children,boxes=[],dotBoxes=[];
 // Порядок пріоритету: вибрані -> ГУ -> з проблемами -> інші
 const order=[];
 for(let i=0;i<els.length;i++){
  const p=pins[i];if(!p||!pp[i])continue;
  const prio=(p.sel||p.name===S.focus?1000:0)+(p.hq?500:0)+(p.st==='bad'?200:p.st==='warn'?100:0)-i;
  order.push({i,prio});
 }
 order.sort((a,b)=>b.prio-a.prio);

 // Спочатку проєктуємо координати всіх точок на екран
 const proj=new Array(els.length);
 for(let i=0;i<els.length;i++){
  if(!pins[i]||!pp[i])continue;
  const v=new T.Vector3(pp[i][0],.001,pp[i][1]).project(camera);
  proj[i]={x:(v.x+1)/2*W,y:(1-v.y)/2*H,z:v.z};
  dotBoxes.push([proj[i].x-6,proj[i].y-6,proj[i].x+6,proj[i].y+6,i]);
 }

 // Обмежувальні межі UI-інтерфейсу, щоб підписи не залізали під верхні кнопки чи праві картки
 const padL=mob?10:18,padR=wide?W-316:W-14,padT=mob?150:190,padB=wide?H-54:H-190;

 for(let k=0;k<order.length;k++){
  const i=order[k].i,b=els[i],p=pins[i],pr=proj[i];
  const st=S.pSt[p.name]||(S.pSt[p.name]={lx:12,ly:-12,slot:0,init:false});
  const baseAl=(u<.55&&pr.z<1)?clamp(1-u*2)*(cp[i]||0):0;
  b.style.transform=`translate(${pr.x.toFixed(1)}px,${pr.y.toFixed(1)}px)`;
  b.style.opacity=baseAl;
  b.style.pointerEvents=baseAl>.4?'auto':'none';

  const card=b.querySelector('.p-card'),lead=b.querySelector('.p-lead line');
  if(!card)continue;

  const isPriority=p.sel||p.hq||p.name===S.focus;
  const cw=card.offsetWidth||96,ch=card.offsetHeight||24;

  // Перевіряємо слот із гістерезисом (спочатку тестуємо попередній слот, щоб плашки не стрибали туди-сюди)
  const evalSlot=(s,margin)=>{
   const[ox,oy,leftAlign,centerAlign]=OFFSETS[s];
   const lx=centerAlign?-cw/2:(leftAlign?ox-cw:ox);
   const ly=oy-ch/2;
   const x0=pr.x+lx-margin,y0=pr.y+ly-margin,x1=x0+cw+margin*2,y1=y0+ch+margin*2;
   if(x0<padL||x1>padR||y0<padT||y1>padB)return null;
   if(boxes.some(r=>x0<r[2]&&x1>r[0]&&y0<r[3]&&y1>r[1]))return null;
   if(s<10&&dotBoxes.some(d=>d[4]!==i&&x0<d[2]&&x1>d[0]&&y0<d[3]&&y1>d[1]))return null;
   return{s,lx,ly,x0:pr.x+lx-3,y0:pr.y+ly-2,x1:pr.x+lx+cw+3,y1:pr.y+ly+ch+2,ox,oy,leftAlign,centerAlign};
  };

  let chosen=st.init?evalSlot(st.slot,0):null;
  if(!chosen){
   for(let s=0;s<OFFSETS.length;s++){
    chosen=evalSlot(s,3);
    if(chosen)break;
   }
  }

  if(!chosen&&isPriority){
   const lx=12,ly=-ch/2;
   chosen={s:0,lx,ly,x0:pr.x+lx-3,y0:pr.y+ly-2,x1:pr.x+lx+cw+3,y1:pr.y+ly+ch+2,ox:12,oy:0,leftAlign:false,centerAlign:false};
  }

  if(chosen&&(!farMode||isPriority||k<14)){
   b.classList.remove('dot-only');
   st.slot=chosen.s;
   if(!st.init){st.lx=chosen.lx;st.ly=chosen.ly;st.init=true}
   else{st.lx+=(chosen.lx-st.lx)*pLerp;st.ly+=(chosen.ly-st.ly)*pLerp}
   card.style.transform=`translate(${st.lx.toFixed(1)}px,${st.ly.toFixed(1)}px)`;
   if(baseAl>.3)boxes.push([chosen.x0,chosen.y0,chosen.x1,chosen.y1]);
   const tx=chosen.centerAlign?0:chosen.ox,ty=chosen.oy,dist=Math.hypot(st.lx,st.ly+ch/2);
   if(lead&&dist>16){
    lead.setAttribute('x1','0');lead.setAttribute('y1','0');
    lead.setAttribute('x2',tx.toFixed(1));lead.setAttribute('y2',ty.toFixed(1));
    lead.parentElement.style.opacity='1';
   }else if(lead){
    lead.parentElement.style.opacity='0';
   }
  }else{
   b.classList.add('dot-only');
   if(lead)lead.parentElement.style.opacity='0';
  }

  const m=rings[i];
  if(m){
   const rw=(S.t*.6+i*.17)%1;
   const sc=(m.userData.hq||m.userData.sel)?(.016+rw*.062):(.011+rw*.042);
   m.scale.setScalar(sc);
   m.material.opacity=(1-rw)*((m.userData.hq||m.userData.sel)?.85:.6)*f;
  }
 }
 renderer.render(scene,camera)}
function loop(t){raf=0;if(!shown||document.hidden)return;const dt=Math.min(.05,((t-last)||16)/1000);last=t;step(dt);raf=requestAnimationFrame(loop)}
function show(b){shown=b;if(!b)document.body.style.cursor='';if(host)host.classList.toggle('on',b);if(b&&!raf&&ready){last=performance.now();raf=requestAnimationFrame(loop)}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&shown&&!raf&&ready){last=performance.now();raf=requestAnimationFrame(loop)}});
window.Stage={init,setData,focus,show,setZoom,resetView,onPick:null,onPickPC:null,_step:step,_state:S,_resize:resize};
})();
