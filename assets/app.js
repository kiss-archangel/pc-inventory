const CFG0=window.APP_CONFIG||{};
const ID0=CFG0.sheetId||'';
const GR={'ГУ':['ГУ'],'3 ДПРЗ':['1 ДПРЧ (м. Рівне)','2 ДПРЧ  (м. Рівне)','3 ДПРЧ   (м. Рівне)','25 ДПРЧ   (м. Рівне)','4 ДПРЧ (с-ще. Клевань)','17 ДПРЧ   (м. Острог)','18 ДПРЧ   (м. Здолбунів)','26 ДПРЧ   (смт Мізоч)','5 ДПРЧ    (м. Дубно)','6 ДПРЧ    (смт Млинів)','7 ДПРЧ   (м. Радивилів)','24 ДПРЧ   (смт Демидівка)','2 ДПРП   (с. Козин)','6 ДПРП   (с. Острожець)'],
'5 ДПРЗ':['8 ДПРЧ    (м. Сарни)','9 ДПРЧ   (м. Березне)','ДПРЧ-10 (с-ще.Рокитно)','11 ДПРЧ   (смт Володимирець)','12 ДПРЧ   (м. Вараш)','13 ДПРЧ  (смт Зарічне)','14 ДПРЧ  (м. Дубровиця)','15 ДПРЧ  (м. Корець)','16 ДПРЧ  (смт. Гоща)','19 ДПРЧ   (м. Костопіль)','27 ДПРЧ  (смт Рафалівка)','3 ДПРП   (с. Моквин)','4 ДПРП   (смт. Соснове)','7 ДПРП   (смт Степань)'],
'АРЗ СП':['ЧСТ (м. Рівне)','АРЗ  Адмін будівля','АРЧ АРЗ СП','ЧЗ АРЗ СП']};
const DEF={id:ID0,every:60,intro:true,cid:CFG0.clientId||'',units:Object.entries(GR).flatMap(([g,a])=>a.map(n=>({name:n,group:g})))};
const FIELDS=[['unit','Підрозділ'],['dept','Відділ / сектор'],['pos','Посада'],['person','Закріплена особа'],['model','Модель ПК'],['type','Тип ПК'],['inv','Інвентарний №'],['mol','Матеріальна особа'],['recv','Введено в експлуатацію'],['cpu','Процесор'],['rel','Рік випуску'],['name','Назва ПК'],['ip','IP'],['mac','MAC'],['win','ОС Windows (версія)'],['ubu','ОС Ubuntu (версія)'],['agent','Агент захисту (ТАК/ні)'],['ver','Версія / тип агента'],['note','Примітки']];
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=s=>String(s||'').replace(/\s+/g,' ').trim();
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem('pcinv.'+k))||d}catch(e){return d}},sv=(k,v)=>{try{localStorage.setItem('pcinv.'+k,JSON.stringify(v))}catch(e){}};
let cfg={...DEF,...ld('cfg',{})},ov=ld('ov',{edit:{},del:[],add:[]}),base=[],status={},src='sheet',tab='ov',timer,last=null;if(!cfg.cid)cfg.cid=DEF.cid;
let F={q:'',u:'',o:'',a:'',i:'',sk:'unit',sd:1,pg:0};
/* ---------- parsing ---------- */
function csv(t){const r=[];let row=[],c='',q=false;for(let i=0;i<t.length;i++){const h=t[i];if(q){if(h=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=h}else if(h=='"')q=true;else if(h==','){row.push(c);c=''}else if(h=='\n'||h=='\r'){if(h=='\r'&&t[i+1]=='\n')i++;row.push(c);r.push(row);row=[];c=''}else c+=h}if(c||row.length){row.push(c);r.push(row)}return r}
function hmap(h){const m={};h.forEach((x,i)=>{x=col(x).toLowerCase();let k=null;
if(x.includes('модель пк'))k='model';else if(x.includes('тип пк'))k='type';else if(x.includes('посада'))k='pos';else if(x.includes('закріплена'))k='person';else if(x.includes('інвентар'))k='inv';else if(x.includes('матеріальна'))k='mol';else if(x.includes('отримано'))k='recv';else if(x.includes('примітки'))k='note';else if(x.includes('модель процесора'))k='cpu';else if(x.includes('дата випуску'))k='rel';else if(x.includes('назва пк'))k='name';else if(x.includes('адреса')&&(x.includes('ір')||x.includes('ip')))k='ip';else if(x.includes('адреса')&&x.includes('мас'))k='mac';else if(x.includes('windw')||x.includes('windows'))k='win';else if(x.includes('ubuntu'))k='ubu';else if(x.includes('наявність'))k='agent';else if(x.includes('версія аг'))k='ver';
if(k&&!(k in m))m[k]=i});return m}
function parse(rows,u){const label=col(u.name),hi=rows.findIndex(r=>r.some(c=>col(c).toLowerCase().includes('модель пк')));if(hi<0)return[];
const m=hmap(rows[hi]),out=[];let dept='';
for(let i=hi+1;i<rows.length;i++){const r=rows[i].map(col),ne=r.filter(Boolean);if(!ne.length)continue;
if(ne.length==1&&!/^\d+$/.test(ne[0])){dept=ne[0];continue}
if(!/^\d+$/.test(r[0]))continue;
const o={id:label+'#'+i,unit:label,group:u.group||'Інше',dept};for(const k in m)o[k]=(r[m[k]]||'').replace(/^-$/,'');
if(!(o.model||o.person||o.pos||o.inv))continue;
FIELDS.forEach(([k])=>{if(!(k in o))o[k]=''});out.push(o)}return out}
async function getSheet(n){const b=`https://docs.google.com/spreadsheets/d/${cfg.id}/gviz/tq?tqx=out:csv&sheet=`;
let r=await fetch(b+encodeURIComponent(n));if(!r.ok&&col(n)!==n)r=await fetch(b+encodeURIComponent(col(n)));if(!r.ok)throw new Error('HTTP '+r.status);return r.text()}
async function refresh(){if(src=='file'){src='sheet'}dot('ld','Завантаження…');
let res;
if(tok||cfg.api){try{const j=tok?await viaOAuth():await(await fetch(cfg.api)).json();res=Object.keys(j).map(n=>{let u=cfg.units.find(x=>col(x.name)==col(n))||{name:n,group:'Інше'};const recs=parse(j[n],u);if(recs.length&&!cfg.units.includes(u)){cfg.units.push(u);sv('cfg',cfg)}return{u,recs}}).filter(x=>x.recs.length||cfg.units.includes(x.u))}catch(e){res=[{u:{name:'Apps Script'},err:e.message}]}}
else res=await Promise.all(cfg.units.map(async u=>{try{return{u,recs:parse(csv(await getSheet(u.name)),u)}}catch(e){return{u,err:e.message}}}));
const ok=res.filter(x=>!x.err);status={};res.forEach(x=>status[col(x.u.name)]=x.err||x.recs.length);
if(!ok.length){dot('er','Немає доступу до таблиці');render();return}
base=ok.flatMap(x=>x.recs);last=new Date();dot('ok','Оновлено '+last.toLocaleTimeString('uk'));render()}
let tok=null,tc=null;
function signIn(){if(!cfg.cid){alert('Вкажіть OAuth Client ID');return}if(!window.google){alert('Бібліотеку Google не завантажено (немає інтернету?)');return}
tc=google.accounts.oauth2.initTokenClient({client_id:cfg.cid,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',callback:r=>{if(r.access_token){tok=r.access_token;refresh()}else dot('er','Вхід не вдався: '+(r.error||''))}});tc.requestAccessToken()}
async function viaOAuth(){const h={Authorization:'Bearer '+tok},B='https://sheets.googleapis.com/v4/spreadsheets/'+cfg.id;
const chk=async r=>{if(r.status==401){tok=null;throw new Error('Сесія Google закінчилась — увійдіть знову')}if(!r.ok)throw new Error('Sheets API '+r.status+(r.status==403?' (немає доступу до таблиці або не ввімкнено Google Sheets API)':''));return r.json()};
const names=(await chk(await fetch(B+'?fields=sheets.properties.title',{headers:h}))).sheets.map(x=>x.properties.title),o={};
for(let i=0;i<names.length;i+=8){const ch=names.slice(i,i+8),q=ch.map(n=>'ranges='+encodeURIComponent("'"+n.replace(/'/g,"''")+"'")).join('&');
const j=await chk(await fetch(B+'/values:batchGet?'+q,{headers:h}));j.valueRanges.forEach((v,k)=>o[ch[k]]=v.values||[])}return o}
function dot(c,t){$('#dot').className='dot '+c;$('#stt').textContent=t}
function auto(){clearInterval(timer);if(cfg.every>0)timer=setInterval(()=>{if(src=='sheet'&&!$('#dlg').open&&!window._sw)refresh()},cfg.every*1000)}
function importFile0(f){const rd=new FileReader();rd.onload=e=>{const wb=XLSX.read(e.target.result,{type:'array'});let all=[];
wb.SheetNames.forEach(n=>{let u=cfg.units.find(x=>col(x.name)==col(n));if(!u){u={name:n,group:'Інше'}}
const rows=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''});const rc=parse(rows,u);if(rc.length){all.push(...rc);if(!cfg.units.includes(u))cfg.units.push(u)}});
base=all;src='file';normUnits();dot('ld','Із файлу: '+f.name);render()};rd.readAsArrayBuffer(f)}
function loadXLSX(){return window.XLSX?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=()=>no(new Error('Не вдалося завантажити бібліотеку XLSX'));document.head.appendChild(s)})}
function importFile(f){if(f)loadXLSX().then(()=>importFile0(f)).catch(e=>alert(e.message))}
/* ---------- derived ---------- */
const osOf=r=>r.win&&r.win!='-'?'Windows':r.ubu&&r.ubu!='-'?'Linux':'Невідомо';
const agOf=r=>/так/i.test(r.agent)||!!r.ver||/trelix|cortex/i.test(r.agent);
const verOf=r=>r.ver||(/так/i.test(r.agent)?'':r.agent)||'';
const nm=s=>String(s||'').replace(/[^0-9a-f]/gi,'').toUpperCase();
function data(){const d=new Set(ov.del),gm={},rk=unitRank();cfg.units.forEach(u=>gm[col(u.name)]=u.group||'Інше');base.forEach(r=>{r.group=gm[r.unit]||r.group||'Інше'});
return base.filter(r=>!d.has(r.id)).map(r=>ov.edit[r.id]?{...r,...ov.edit[r.id]}:r).concat(ov.add.map(r=>({...r,group:gm[r.unit]||r.group||'Інше'}))).sort((a,b)=>(rk[a.unit]??9999)-(rk[b.unit]??9999))}
function analyze(L){const mac={},ip={},inv={},fl=new Map();
L.forEach(r=>{const a=nm(r.mac);if(a.length>=12)(mac[a]=mac[a]||[]).push(r);const p=col(r.ip);if(/^\d+\.\d+\.\d+\.\d+$/.test(p))(ip[p]=ip[p]||[]).push(r);const v=col(r.inv);if(v&&!/^(б\/н|-)$/i.test(v))(inv[v]=inv[v]||[]).push(r)});
L.forEach(r=>{const f=[],o=osOf(r);if(o=='Невідомо')f.push(['Немає ОС','o']);if(!agOf(r))f.push(['Немає агента','r']);if(!col(r.ip))f.push(['Немає IP','o']);if(!nm(r.mac))f.push(['Немає MAC','o']);
const a=nm(r.mac);if(a.length>=12&&mac[a].length>1)f.push(['Дубль MAC','r']);if(ip[col(r.ip)]?.length>1)f.push(['Дубль IP','r']);if(inv[col(r.inv)]?.length>1)f.push(['Дубль інв. №','o']);
if(/10/.test(r.win))f.push(['Windows 10','o']);if(/списан/i.test(r.note))f.push(['На списання','r']);const y=parseInt(r.rel);if(y&&y<=2016)f.push(['Старе (≤2016)','o']);fl.set(r.id,f.filter(x=>issOk(x[0])))});return fl}
function stat(L){const s={t:L.length,l:0,w:0,u:0,a:0};L.forEach(r=>{const o=osOf(r);o=='Linux'?s.l++:o=='Windows'?s.w++:s.u++;if(agOf(r))s.a++});return s}
const pc=(a,b)=>b?Math.round(a/b*100):0;
const sbar=s=>`<div class="bar"><i style="width:${pc(s.l,s.t)}%;background:var(--g)"></i><i style="width:${pc(s.w,s.t)}%;background:var(--bl)"></i><i style="width:${100-pc(s.l,s.t)-pc(s.w,s.t)}%;background:var(--o)"></i></div>`;
/* ---------- views ---------- */
function render(){if(!allowedTab([tab]))tab=tabList().find(allowedTab)[0];$('#nav').innerHTML=tabList().filter(allowedTab).map(([k,n])=>`<button class="${k==tab?'on':''}" onclick="tab='${k}';render()">${ic(k)}<span>${k=='st'&&!me.admin?'Профіль':n}</span></button>`).join('');
const L=data(),fl=analyze(L);let h='';
if(!L.length)h=`<div class="warn">Дані не завантажено. Таблиця має бути доступна «усім, хто має посилання» (перегляд) — або імпортуйте .xlsx у вкладці «Налаштування», або підключіть Apps Script.${Object.values(status).find(v=>typeof v=='string')?'<br>Помилка: '+esc(Object.values(status).find(v=>typeof v=='string')):''}</div>`;
h+=({ov:vOv,un:vUn,rg:vRg,is:vIs,st:vSt})[tab](L,fl);const o={};document.querySelectorAll('.mod').forEach(e=>o[e.dataset.id]=e.getBoundingClientRect());$('#app').innerHTML=h;
document.querySelectorAll('.mod').forEach(e=>{const a=o[e.dataset.id];if(!a||!e.animate)return;const b=e.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'})});cnt();afterRender()}
function kpi(l,v,s,c=''){return`<div class="card kpi"><div class="l">${l}</div><div class="v ${c}" data-v="${v}">${v}</div><div class="s">${s||''}</div></div>`}
let lay=ld('lay',{});if(!lay.tabs)lay={tabs:{ov:{order:lay.order||[],hidden:lay.hidden||[],size:Object.fromEntries(Object.entries(lay.size||{}).map(([k,v])=>[k,[v,0]]))}},custom:lay.custom||[],presets:{},edit:!!lay.edit};lay.presets=lay.presets||{};lay.custom=lay.custom||[];
const mgT=t=>Object.values(t||{}).forEach(x=>Object.values(x.size||{}).forEach(z=>{z[0]=z[0]*2}));
if(!lay.v){mgT(lay.tabs);Object.values(lay.presets).forEach(p=>{if(!p.v){mgT(p.tabs);p.v=2}});lay.v=2}
const sl=()=>sv('lay',lay);
const HF=[['unit','Підрозділ'],['group','Загін'],['dept','Відділ'],['type','Тип ПК'],['model','Модель'],['cpu','Процесор'],['rel','Рік випуску'],['mol','Матеріально відповідальна особа'],['win','Версія Windows'],['ubu','Версія Ubuntu'],['os','ОС'],['ag','Агент захисту']];
const hfv=f=>r=>f=='os'?osOf(r):f=='ag'?(agOf(r)?(verOf(r)||'Встановлено'):'Немає'):f=='rel'?(parseInt(r.rel)?String(parseInt(r.rel)):''):r[f];
const cntBy=(L,f)=>{const m={};L.forEach(r=>{const k=f(r);if(k)m[k]=(m[k]||0)+1});return Object.entries(m).sort((x,y)=>y[1]-x[1])};
const histH=(a,c)=>{const m=Math.max(1,...a.map(x=>x[1]));return a.slice(0,15).map(([k,v])=>`<div class="row"><span class="n">${esc(k)}</span><div class="bar"><i style="width:${v/m*100}%;background:${c}"></i></div><span class="c">${v}</span></div>`).join('')||'<span class="mu">—</span>'};
function allMods(L,fl){const s=stat(L),ag=s.t-s.a,iss=[...fl.values()].filter(f=>f.length).length,a=pc(s.l,s.t),b=a+pc(s.w,s.t);
const M=[
{id:'k_total',t:'Всього ПК',w:3,h:kpi('Всього ПК',s.t,cfg.units.length+' підрозділів')},
{id:'k_linux',t:'Linux',w:3,h:kpi('Linux',s.l,pc(s.l,s.t)+'%','g')},
{id:'k_win',t:'Windows',w:3,h:kpi('Windows',s.w,pc(s.w,s.t)+'%','bl')},
{id:'k_unk',t:'ОС не вказана',w:3,h:kpi('ОС не вказана',s.u,pc(s.u,s.t)+'%','o')},
{id:'k_ag',t:'Агент встановлено',w:3,h:kpi('Агент встановлено',s.a,pc(s.a,s.t)+'% покриття','g')},
{id:'k_noag',t:'Без агента',w:3,h:kpi('Без агента',ag,'потребує уваги',ag?'r':'g')},
{id:'k_iss',t:'ПК із зауваженнями',w:3,h:kpi('ПК з зауваженнями',iss,'див. «Проблеми»','o')},
{id:'m_os',t:'Операційні системи',w:4,h:`<div class="card"><h2>Операційні системи</h2><div class="dc"><div class="donut" style="background:conic-gradient(var(--g) 0 ${a}%,var(--bl) ${a}% ${b}%,var(--o) ${b}% 100%)"></div><div class="lg"><div><b style="background:var(--g)"></b>Linux — ${s.l}</div><div><b style="background:var(--bl)"></b>Windows — ${s.w}</div><div><b style="background:var(--o)"></b>Невідомо — ${s.u}</div></div></div></div>`},
{id:'m_grp',t:'За загонами',w:4,h:`<div class="card"><h2>За загонами</h2>${Object.keys(groups()).map(g=>{const x=stat(L.filter(r=>r.group==g));return`<div class="row"><span class="n">${esc(g)}</span>${sbar(x)}<span class="c">${x.t} ПК · ${pc(x.a,x.t)}%🛡</span></div>`}).join('')}</div>`},
{id:'m_osv',t:'Версії ОС',w:4,h:`<div class="card"><h2>Версії ОС</h2>${histH(cntBy(L,r=>osOf(r)=='Linux'?r.ubu:osOf(r)=='Windows'?r.win:''),'var(--g)')}</div>`},
{id:'m_agv',t:'Агент захисту (версії)',w:4,h:`<div class="card"><h2>Агент захисту (версії)</h2>${histH(cntBy(L,hfv('ag')),'var(--o)')}</div>`},
{id:'m_year',t:'Рік випуску пристроїв',w:4,h:`<div class="card"><h2>Рік випуску пристроїв</h2>${histH(cntBy(L,hfv('rel')).sort((x,y)=>x[0]-y[0]),'var(--bl)')}</div>`},
{id:'m_type',t:'Типи ПК',w:4,h:`<div class="card"><h2>Типи ПК</h2>${histH(cntBy(L,r=>r.type||'—'),'var(--g)')}</div>`}];
lay.custom.forEach(c=>{if(c.kind=='hist')M.push({id:c.id,t:c.title,w:4,h:`<div class="card"><h2>${esc(c.title)}</h2>${histH(cntBy(L,hfv(c.field)),'var(--g)')}</div>`});
else{const x=L.filter(r=>(!c.unit||r.unit==c.unit)&&(!c.os||osOf(r)==c.os)&&(!c.ag||(c.ag=='y')==agOf(r)));M.push({id:c.id,t:c.title,w:3,h:kpi(c.title,x.length,c.unit||'усі підрозділи')})}});
return M}
const IC={ov:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',un:'<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',rg:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',is:'<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',st:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',lay:'<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z"/>'};
const ic=k=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const LT=()=>lay.tabs[tab]||(lay.tabs[tab]={order:[],hidden:[],size:{}});
function flip(fn,ex){const els=[...document.querySelectorAll('.mod')].filter(e=>e!==ex),o=new Map(els.map(e=>[e,e.getBoundingClientRect()]));fn();els.forEach(e=>{if(!e.animate)return;const a=o.get(e),b=e.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'})})}
function layout(M){const T=LT(),ids=M.map(m=>m.id),by=Object.fromEntries(M.map(m=>[m.id,m])),ed=lay.edit,ord=[...T.order.filter(i=>ids.includes(i)),...ids.filter(i=>!T.order.includes(i))];window._ord=ord;window._M=M;const ps=Object.keys(lay.presets);
let h=`<div class="tools lt"><button class="btn ${ed?'pr':''}" onclick="lay.edit=!lay.edit;sl();render()">${ic('lay')} ${ed?'Готово':'Макет'}</button>`+(ed?`<button class="btn" onclick="addMod()">＋ Модуль</button><button class="btn" onclick="savePre()">💾 Зберегти макет</button>${ps.length?`<select onchange="loadPre(this.value)"><option value="">Завантажити…</option>${ps.map(p=>`<option>${esc(p)}</option>`).join('')}</select>`:''}<button class="btn" onclick="expLay()">⇩ Файл</button><label class="btn">⇧ Файл<input type="file" accept=".json" hidden onchange="impLay(this.files[0])"></label><button class="btn dg" onclick="resetLay()">Скинути</button><span class="mu hint">Тягніть картки · тягніть краї й кут — розмір; двічі клацніть нижній край — висота за вмістом</span>`:'<span class="mu hint">Затисніть блок мишею й перетягніть куди завгодно</span>')+`</div><div class="mg">`;
h+=ord.filter(i=>!T.hidden.includes(i)).map(i=>{const m=by[i],z=T.size[i]||[],w=z[0]||m.w*2,hh=z[1]?(z[1]>30?z[1]:z[1]*74-14):0;return`<div class="mod${ed?' ed':''}" data-id="${esc(i)}" style="grid-column:span ${w};${hh?'height:'+hh+'px':''}">${ed?'<button class="btn dg mx" onclick="hm(this)">✕</button><i class="rz rx" data-d="x"></i><i class="rz ry" data-d="y"></i><i class="rz rc" data-d="xy"></i>':''}${m.h}</div>`}).join('');return h+'</div>'}
function vOv(L,fl){const d=window._hd=heroData(L,fl);return heroHTML(d)+'<section class="modsec">'+layout(allMods(L,fl).filter(m=>!(H('agent')&&['k_ag','k_noag','m_agv'].includes(m.id))))+'</section>'}
function hm(b){const i=b.closest('.mod').dataset.id,k=lay.custom.findIndex(c=>c.id==i);if(k>=0)lay.custom.splice(k,1);else LT().hidden.push(i);sl();render()}
function sm(i){const T=LT();T.hidden=T.hidden.filter(x=>x!=i);sl();$('#dlg').close();render()}
function savePre(){const n=prompt('Назва макета:');if(!n)return;lay.presets[n]=JSON.parse(JSON.stringify({tabs:lay.tabs,custom:lay.custom,v:2}));sl();render()}
function loadPre(n){const p=lay.presets[n];if(!p)return;lay.tabs=JSON.parse(JSON.stringify(p.tabs));lay.custom=JSON.parse(JSON.stringify(p.custom));if(!p.v)mgT(lay.tabs);sl();render()}
function expLay(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({v:2,tabs:lay.tabs,custom:lay.custom,presets:lay.presets})],{type:'application/json'}));a.download='layout.json';a.click()}
function impLay(f){f.text().then(t=>{const j=JSON.parse(t);if(!j.tabs)throw 0;if(!j.v){mgT(j.tabs);Object.values(j.presets||{}).forEach(p=>{if(!p.v){mgT(p.tabs);p.v=2}})}lay.tabs=j.tabs;lay.custom=j.custom||[];lay.presets={...lay.presets,...(j.presets||{})};sl();render()}).catch(()=>alert('Некоректний файл макета'))}
function resetLay(){if(confirm('Скинути макет цієї вкладки?')){lay.tabs[tab]={order:[],hidden:[],size:{}};if(tab=='ov')lay.custom=[];sl();render()}}
function addMod(){const hid=(window._M||[]).filter(m=>LT().hidden.includes(m.id)),d=$('#dlg'),so=a=>a.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
d.innerHTML=`<h2>Додати модуль</h2>${hid.length?`<div class="tools">${hid.map(m=>`<button class="btn" onclick="sm('${esc(m.id).replace(/'/g,"\\'")}')">＋ ${esc(m.t)}</button>`).join('')}</div>`:'<p class="mu">Прихованих модулів немає.</p>'}`+(tab!='ov'?'':`
<h2 style="margin-top:18px">Створити свій</h2><div class="fm"><label>Тип<select id="ck" onchange="cf1.style.display=this.value=='hist'?'':'none';cf2.style.display=this.value=='kpi'?'':'none'"><option value="hist">Гістограма</option><option value="kpi">Лічильник</option></select></label><label>Назва<input id="ct"></label>
<label id="cf1">Розподіл за<select id="cfl">${so(HF)}</select></label>
<div id="cf2" class="fm w" style="display:none"><label>Підрозділ<select id="cu"><option value="">Усі</option>${so(cfg.units.map(u=>[col(u.name),col(u.name)]))}</select></label><label>ОС<select id="co"><option value="">Будь-яка</option><option>Linux</option><option>Windows</option><option>Невідомо</option></select></label><label>Агент<select id="ca"><option value="">Будь-який</option><option value="y">Є</option><option value="n">Немає</option></select></label></div></div>`)+`
<div class="tools" style="margin-top:16px;justify-content:flex-end"><button class="btn" onclick="$('#dlg').close()">Закрити</button>${tab=='ov'?'<button class="btn pr" onclick="mkMod()">Створити</button>':''}</div>`;d.showModal()}
function mkMod(){const k=$('#ck').value,c={id:'c'+Date.now(),kind:k,title:$('#ct').value.trim()||'Новий модуль'};if(k=='hist')c.field=$('#cfl').value;else{c.unit=$('#cu').value;c.os=$('#co').value;c.ag=$('#ca').value}lay.custom.push(c);sl();$('#dlg').close();render()}
/* resize / drag / effects */
document.addEventListener('pointerdown',e=>{const h=e.target.closest?.('.rz');if(!h)return;e.preventDefault();
const m=h.closest('.mod'),g=m.parentElement,id=m.dataset.id,d=h.dataset.d,gap=14,cw=(g.getBoundingClientRect().width-gap*23)/24,sx=e.clientX,sy=e.clientY,r0=m.getBoundingClientRect(),T=LT();
let w=Math.round((r0.width+gap)/(cw+gap)),px=r0.height,raf=0,ev=e;m.draggable=false;document.body.classList.add('rsz');
if(d.includes('x')){m.style.justifySelf='start';m.style.width=r0.width+'px'}
const apply=()=>{raf=0;if(d.includes('x')){const nw=Math.max(cw*3+gap*2,Math.min(g.getBoundingClientRect().width,r0.width+ev.clientX-sx));m.style.width=nw+'px';const k=Math.max(3,Math.min(24,Math.round((nw+gap)/(cw+gap))));if(k!=w){w=k;flip(()=>{m.style.gridColumn='span '+w},m)}}
if(d.includes('y')){px=Math.max(40,Math.min(1600,r0.height+ev.clientY-sy));m.style.height=px+'px'}};
const mv=x=>{ev=x;if(!raf)raf=requestAnimationFrame(apply)};
const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);cancelAnimationFrame(raf);apply();document.body.classList.remove('rsz');m.draggable=true;
T.size[id]=[w,d.includes('y')?Math.round(px):(T.size[id]?.[1]||0)];sl();
if(d.includes('x')){const fw=w*cw+(w-1)*gap;m.style.transition='width .2s cubic-bezier(.2,.8,.2,1)';m.style.width=fw+'px';setTimeout(()=>{m.style.transition='';m.style.width='';m.style.justifySelf=''},220)}};
addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('pointerdown',e=>{
if(e.button||e.pointerType=='touch'||e.target.closest('.rz,button,input,select,textarea,label,a'))return;
const m=e.target.closest?.('.mod');if(!m||m.parentElement?.className!='mg')return;
const g=m.parentElement,r0=m.getBoundingClientRect(),ox=e.clientX-r0.left,oy=e.clientY-r0.top,sx=e.clientX,sy=e.clientY;let on=0,last=0,ev=e,raf=0;
const place=()=>{m.style.transform='none';const b=m.getBoundingClientRect();m.style.transform=`translate(${ev.clientX-ox-b.left}px,${ev.clientY-oy-b.top}px)`};
const step=()=>{raf=0;place();const now=performance.now();
if(now-last>220){const t=[...g.children].find(x=>{if(x===m)return false;const r=x.getBoundingClientRect();return ev.clientX>r.left&&ev.clientX<r.right&&ev.clientY>r.top&&ev.clientY<r.bottom});
if(t){last=now;flip(()=>{g.insertBefore(m,(m.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING)?t.nextSibling:t);place()},m)}}
if(ev.clientY<70)scrollBy(0,-14);else if(innerHeight-ev.clientY<70)scrollBy(0,14)};
const mv=x=>{ev=x;if(!on){if(Math.hypot(x.clientX-sx,x.clientY-sy)<6)return;on=1;m.classList.add('dragging');document.body.classList.add('mvg');getSelection()?.removeAllRanges()}if(!raf)raf=requestAnimationFrame(step)};
const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(!on)return;cancelAnimationFrame(raf);place();
const a=m.getBoundingClientRect();m.classList.remove('dragging');document.body.classList.remove('mvg');m.style.transform='none';const b=m.getBoundingClientRect();
if(m.animate)m.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(1.02)`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});m.style.transform='';
const ids=[...g.children].filter(x=>x.dataset.id).map(x=>x.dataset.id);LT().order=[...ids,...(window._ord||[]).filter(i=>!ids.includes(i))];window._ord=LT().order;sl();window._nc=1;setTimeout(()=>window._nc=0,60)};
addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('dblclick',e=>{const h=e.target.closest?.('.ry,.rc');if(!h)return;const m=h.closest('.mod'),T=LT(),w=+(m.style.gridColumn.match(/\d+/)||[0])[0];flip(()=>{m.style.height=''},m);T.size[m.dataset.id]=[w,0];sl()});
document.addEventListener('click',e=>{if(window._nc){e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('pointermove',e=>{if(document.body.classList.contains('rsz')||document.body.classList.contains('mvg'))return;const c=e.target.closest?.('.card');if(c){const r=c.getBoundingClientRect();c.style.setProperty('--mx',e.clientX-r.left+'px');c.style.setProperty('--my',e.clientY-r.top+'px')}});
function cnt(){window._kv=window._kv||{};document.querySelectorAll('.kpi .v[data-v]').forEach(e=>{const k=e.closest('.mod')?.dataset.id||e.dataset.v,to=+e.dataset.v,from=window._kv[k];window._kv[k]=to;if(isNaN(to)||from===to)return;const f0=from??0,t0=performance.now();(function s(t){const p=Math.min(1,(t-t0)/600),q=1-Math.pow(1-p,3);e.textContent=Math.round(f0+(to-f0)*q);if(p<1)requestAnimationFrame(s)})(t0)})}
function groups(){const g={};groupOrder().forEach(x=>g[x]=[]);unitList().forEach(u=>{const k=u.group||'Інше';(g[k]=g[k]||[]).push(col(u.name))});data().forEach(r=>{const k=r.group||'Інше';g[k]=g[k]||[];if(!g[k].includes(r.unit))g[k].push(r.unit)});Object.keys(g).forEach(k=>{if(!g[k].length)delete g[k]});return g}
function vUn(L,fl){const gs=groups();return layout(Object.keys(gs).map(g=>{const x=stat(L.filter(r=>r.group==g));
return{id:'g:'+g,t:g,w:12,h:`<div class="card"><div class="gh"><b>${esc(g)}</b><span>${x.t} ПК · Linux ${pc(x.l,x.t)}% · Windows ${pc(x.w,x.t)}% · агент ${pc(x.a,x.t)}%</span></div><div class="ug">${gs[g].map(n=>{const ul=L.filter(r=>r.unit==n),s=stat(ul),bad=ul.filter(r=>fl.get(r.id)?.length).length,e=status[n];
return`<div class="uc ucard" onclick="F={...F,u:'${esc(n).replace(/'/g,"\\'")}',pg:0};tab='rg';render()"><div class="h"><span>${esc(n)}</span><span>${s.t}</span></div>${sbar(s)}<div class="mu" style="margin-top:8px">🐧 ${s.l} · 🪟 ${s.w} · ❔ ${s.u} · 🛡 ${pc(s.a,s.t)}%</div>${bad?`<div style="margin-top:6px"><span class="tag to">${bad} із зауваженнями</span></div>`:''}${typeof e=='string'?`<div style="margin-top:6px"><span class="tag tr">помилка: ${esc(e)}</span></div>`:''}</div>`}).join('')}</div></div>`}}))}
const SORT={unit:r=>r.unit,dept:r=>r.dept,person:r=>r.person||r.pos,model:r=>r.model,type:r=>r.type,inv:r=>r.inv,os:osOf,ag:r=>agOf(r)?1:0,ip:r=>r.ip,name:r=>r.name||r.model||'',mac:r=>r.mac,st:r=>r._st||''};
const si=(p,s=18)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const IC2={win:'<path fill="currentColor" stroke="none" d="M3 5.6 10.5 4.5v6.8H3zM11.5 4.4 21 3v8.3h-9.5zM3 12.3h7.5v6.8L3 18zM11.5 12.3H21V21l-9.5-1.4z"/>',
lin:'<circle cx="12" cy="12" r="6.3"/><circle cx="12" cy="3.8" r="1.5" fill="currentColor" stroke="none"/><circle cx="4.9" cy="16" r="1.5" fill="currentColor" stroke="none"/><circle cx="19.1" cy="16" r="1.5" fill="currentColor" stroke="none"/>',
unk:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>',
ok:'<path d="M12 3 4.5 6v5.5c0 4.4 3 7.9 7.5 9.5 4.5-1.6 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
no:'<path d="M12 3 4.5 6v5.5c0 4.4 3 7.9 7.5 9.5 4.5-1.6 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m9.7 9.7 4.6 4.6m0-4.6-4.6 4.6"/>',
warn:'<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5M12 17.3h.01"/>',
grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',exp:'<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/>',pc:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'};
const MON=t=>/ноут/i.test(t)?'<svg viewBox="0 0 64 56" width="60" height="52"><rect x="10" y="6" width="44" height="30" rx="4" fill="#2b2b30"/><rect x="13.5" y="9.5" width="37" height="23" rx="2.5" fill="#3d3d45"/><path d="M4 40h56l-3 7H7z" fill="#b9b9c2"/><rect x="25" y="40" width="14" height="2" rx="1" fill="#9a9aa3"/></svg>':'<svg viewBox="0 0 64 56" width="60" height="52"><rect x="5" y="3" width="54" height="34" rx="5" fill="#2b2b30"/><rect x="9" y="7" width="46" height="26" rx="3" fill="#3d3d45"/><rect x="27" y="38" width="10" height="9" fill="#9a9aa3"/><rect x="16" y="47" width="32" height="5" rx="2.5" fill="#b9b9c2"/></svg>';
function stOf(r,f){if(!H('agent')&&!agOf(r))return{k:'noag',t:'Без агента',c:'tr',i:'no'};if(f.length)return{k:'wn',t:'Увага',c:'to',i:'warn'};return{k:'ok',t:'Захищено',c:'tg',i:'ok'}}
const pcTitle=r=>(H('net')?(r.inv||r.model):(r.name||r.inv||r.model)||'ПК').slice(0,24),osTxt=r=>{const o=osOf(r);return o=='Linux'?(r.ubu||'Linux'):o=='Windows'?(r.win||'Windows'):'Невідомо'},osI=r=>{const o=osOf(r);return si(o=='Linux'?IC2.lin:o=='Windows'?IC2.win:IC2.unk,o=='Windows'?16:17)};
function pager(cur,total){const a=[];if(total<=7)for(let i=0;i<total;i++)a.push(i);else{a.push(0);if(cur>2)a.push('…');for(let i=Math.max(1,cur-1);i<=Math.min(total-2,cur+1);i++)a.push(i);if(cur<total-3)a.push('…');a.push(total-1)}
 return`<div class="pgn"><button ${cur?'':'disabled'} onclick="F.pg--;render()">‹</button>${a.map(n=>n==='…'?'<span>…</span>':`<button class="${n==cur?'on':''}" onclick="F.pg=${n};render()">${n+1}</button>`).join('')}<button ${cur+1<total?'':'disabled'} onclick="F.pg++;render()">›</button></div>`}
const setView=v=>{F.v=v;sv('view',v);F.pg=0;render()},fchip=(k,v)=>{F[k]=F[k]==v?'':v;F.pg=0;render()};
function vRg(L,fl){const HK=hk(),v=F.v||ld('view','grid');
let R=L.filter(r=>{const q=F.q.toLowerCase();return(!F.u||r.unit==F.u)&&(!F.o||osOf(r)==F.o)&&(!F.a||(F.a=='y')==agOf(r))&&(!F.i||(F.i=='*'?fl.get(r.id).length:fl.get(r.id).some(x=>x[0]==F.i)))&&(!q||FIELDS.some(([k])=>!HK.has(k)&&String(r[k]||'').toLowerCase().includes(q)))});
R.forEach(r=>r._st=stOf(r,fl.get(r.id)).k);
const rkm=unitRank();SORT.unit=r=>String(rkm[r.unit]??9999).padStart(5,'0');const sf=SORT[F.sk]||SORT.unit;R.sort((a,b)=>String(sf(a)).localeCompare(String(sf(b)),'uk',{numeric:true})*F.sd);
const P=v=='grid'?24:14,pages=Math.max(1,Math.ceil(R.length/P));if(F.pg>=pages)F.pg=0;const V=R.slice(F.pg*P,F.pg*P+P),s=stat(R),nf=R.filter(r=>fl.get(r.id).length).length;
const cnt={},gs=groups();L.forEach(r=>cnt[r.unit]=(cnt[r.unit]||0)+1);
const uitems=`<button type="button" class="${F.u?'':'on'}" data-u=""><span class="cd">ALL</span><span class="t">Усі підрозділи</span><span class="n">${L.length}</span></button>`+Object.keys(gs).map(g=>`<div class="dgh">${esc(g)}</div>`+gs[g].map(u=>`<button type="button" class="${u==F.u?'on':''}" data-u="${esc(u)}"><span class="cd">${esc(unitCode(u))}</span><span class="t">${esc(shortU(u))}<em>${esc(cityOf(u))}</em></span><span class="n">${cnt[u]||0}</span></button>`).join('')).join('');
const th=(k,n)=>`<th onclick="F.sd=F.sk=='${k}'?-F.sd:1;F.sk='${k}';render()">${n}${F.sk==k?(F.sd>0?' ▲':' ▼'):''}</th>`;
const sel=(k,o,all)=>`<select onchange="F.${k}=this.value;F.pg=0;render()"><option value="">${all}</option>${o.map(([x,t])=>`<option value="${esc(x)}" ${F[k]==x?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
const chip=(ico,n,l,on,act,cl='')=>`<button type="button" class="kc ${cl} ${on?'on':''}" onclick="${act}"><span class="ki">${si(ico,19)}</span><span class="kt"><b>${n}</b><em>${l}</em></span></button>`;
let h=`<div class="rgh"><div><h3 class="rgt">Реєстр ПК</h3><div class="rgs">${R.length===L.length?R.length+' ПК загалом':'Показано '+R.length+' із '+L.length+' ПК'}</div></div>
<div class="rgf">${ddown('u',ic('un'),F.u?shortU(F.u):'Усі підрозділи',uitems,true)}${sel('o',[['Linux','Linux'],['Windows','Windows'],['Невідомо','ОС не вказана']],'Усі ОС')}${H('agent')?'':sel('a',[['y','З агентом'],['n','Без агента']],'Усі статуси')}${sel('i',[['*','Є зауваження'],...ISS.filter(issOk).map(x=>[x,x])],'Усі зауваження')}
<div class="vt"><button class="${v=='grid'?'on':''}" onclick="setView('grid')" title="Картки">${si(IC2.grid,17)}</button><button class="${v=='table'?'on':''}" onclick="setView('table')" title="Таблиця">${si(IC2.list,17)}</button></div></div></div>
<div class="kp">${chip(IC2.pc,s.t,'Усього ПК',!F.o&&!F.a&&!F.i,"F={...F,o:'',a:'',i:'',pg:0};render()")}${chip(IC2.lin,s.l,'Linux',F.o=='Linux',"fchip('o','Linux')")}${chip(IC2.win,s.w,'Windows',F.o=='Windows',"fchip('o','Windows')")}${H('agent')?'':chip(IC2.ok,s.a,'З агентом',F.a=='y',"fchip('a','y')")+chip(IC2.no,s.t-s.a,'Без агента',F.a=='n',"fchip('a','n')",'cr')}${chip(IC2.warn,nf,'Із зауваженнями',F.i=='*',"fchip('i','*')",'cr')}</div>
<div class="rgb"><label class="srch">${si(IC2.search,16)}<input placeholder="Пошук за назвою, MAC, особою…" value="${esc(F.q)}" oninput="F.q=this.value;F.pg=0;clearTimeout(window._t);window._t=setTimeout(()=>{render();const i=document.querySelector('.srch input');i.focus();i.setSelectionRange(99,99)},250)"></label><div class="sp"></div>
<button class="btn" onclick="F={...F,q:'',u:'',o:'',a:'',i:'',sk:'unit',sd:1,pg:0};render()">Скинути</button><button class="btn" onclick="exp()">${si(IC2.exp,15)} Експорт</button><button class="btn pr ed-only" onclick="edit()">＋ Додати ПК</button></div>`;
if(v=='grid')h+=`<div class="dvg">${V.map(r=>{const f=fl.get(r.id),st=stOf(r,f),o=osOf(r);return`<div class="dv" data-id="${esc(r.id)}" onclick="showPC(this.dataset.id)"><div class="dvt"><span class="mon">${MON(r.type)}</span><span class="dvb"><i class="bg ${o=='Linux'?'lin':o=='Windows'?'win':'unk'}" title="${esc(osTxt(r))}">${osI(r)}</i><i class="bg ${st.k}" title="${st.t}">${si(IC2[st.i],17)}</i></span></div>
<b>${esc(pcTitle(r))}</b><span class="dvu">${esc(shortU(r.unit))}</span><span class="dvp">${esc(r.person||r.pos||'—')}</span><em class="dvn">${esc(r.mac||r.ip||'—')}</em></div>`}).join('')||'<div class="empty">Нічого не знайдено</div>'}</div>`;
else h+=`<div class="tw rg"><table><tr>${th('name','Назва')}${th('unit','Підрозділ')}${th('person','Користувач')}${th('os','ОС')}${th('mac','MAC-адреса')}${th('ag','Агент')}${th('st','Статус')}<th class="ed-only"></th></tr>`+(V.map(r=>{const f=fl.get(r.id),st=stOf(r,f);return`<tr data-id="${esc(r.id)}" onclick="showPC(this.dataset.id)"><td><b>${esc(pcTitle(r))}</b><div class="mu md">${esc((r.model||'').slice(0,34))}</div></td><td>${esc(shortU(r.unit))}<div class="mu">${esc(r.dept)}</div></td><td>${esc(r.person||'—')}<div class="mu">${esc(r.pos)}</div></td>
<td><span class="osc">${osI(r)} ${esc(osTxt(r))}</span></td><td class="mono">${esc(r.mac||'—')}<div class="mu">${esc(r.ip)}</div></td><td class="agc">${agOf(r)?'<span class="okc">✓</span>':'<span class="nc">✕</span>'}<div class="mu">${esc(verOf(r))}</div></td><td><span class="stt ${st.k}"><i></i>${st.t}</span>${f.length?`<div class="mu">${f.slice(0,2).map(x=>x[0]).join(', ')}${f.length>2?'…':''}</div>`:''}</td>
<td class="ed-only" style="white-space:nowrap"><button class="btn ib2" onclick="event.stopPropagation();edit('${esc(r.id)}')">✎</button> <button class="btn ib2 dg" onclick="event.stopPropagation();del('${esc(r.id)}')">✕</button></td></tr>`}).join('')||`<tr><td colspan="8" class="empty">Нічого не знайдено</td></tr>`)+`</table></div>`;
h+=`<div class="pgf"><span class="mu">Показано ${R.length?F.pg*P+1:0}–${Math.min(R.length,F.pg*P+P)} із ${R.length} ПК</span>${pager(F.pg,pages)}</div>`;return h}
function showPC(id){const all=data(),r=all.find(x=>x.id==id);if(!r)return;const f=analyze(all).get(id)||[],HK=hk(),d=$('#dlg'),st=stOf(r,f);
d.innerHTML=`<div class="pch"><span class="mon">${MON(r.type)}</span><div><h2 style="margin:0;color:var(--t);text-transform:none;letter-spacing:0;font-size:20px">${esc(pcTitle(r))}</h2><div class="mu">${esc(r.unit)}</div></div><span class="stt ${st.k}" style="margin-left:auto"><i></i>${st.t}</span></div>
<div class="pcd">${FIELDS.filter(([k])=>!HK.has(k)&&k!='unit'&&r[k]).map(([k,n])=>`<div><span>${n}</span><b>${esc(k=='note'&&/парол|pass|@#/i.test(r[k])?'🔒 приховано':r[k])}</b></div>`).join('')}</div>
${f.length?`<div style="margin-top:12px">${f.map(x=>`<span class="tag t${x[1]}">${x[0]}</span>`).join('')}</div>`:''}
<div class="tools" style="margin-top:18px;justify-content:flex-end"><button class="btn ed-only" onclick="$('#dlg').close();edit('${esc(id)}')">✎ Редагувати</button><button class="btn dg ed-only" onclick="$('#dlg').close();del('${esc(id)}')">Видалити</button><button class="btn pr" onclick="$('#dlg').close()">Закрити</button></div>`;d.showModal()}
const ISS=['Немає ОС','Немає агента','Немає IP','Немає MAC','Дубль MAC','Дубль IP','Дубль інв. №','Windows 10','На списання','Старе (≤2016)'];
function vIs(L,fl){const m={};fl.forEach(f=>f.forEach(x=>m[x[0]]=(m[x[0]]||0)+1));
return`<div class="chips">${ISS.filter(issOk).map(n=>`<div class="card chip" onclick="F={...F,i:'${n}',pg:0};tab='rg';render()"><span class="mu">${n}</span><b class="${m[n]?(/агента|Дубль M|Дубль IP|списання/.test(n)?'r':'o'):'g'}">${m[n]||0}</b></div>`).join('')}</div><p class="mu">Натисніть на картку, щоб побачити відповідні ПК у реєстрі.</p>`}
function vSt0(){const s=Object.entries(status).filter(([k,v])=>typeof v=='string');
return`<div class="grid two"><div class="card"><h2>Джерело даних</h2><label class="mu">Google-таблиця (посилання або ID)</label><br><input id="sid" style="width:100%;margin:6px 0 12px" value="${esc(cfg.id)}">
<label class="mu">Вхід через Google — OAuth Client ID (найнадійніше для непублічних таблиць)</label><br><input id="scid" style="width:100%;margin:6px 0 8px" placeholder="123456-abc.apps.googleusercontent.com" value="${esc(cfg.cid||'')}"><button class="btn pr" onclick="saveSrc();signIn()" style="margin-bottom:14px">🔑 Увійти через Google</button><br>
<label class="mu">Apps Script URL (рекомендовано, якщо таблиця не публічна)</label><br><input id="sapi" style="width:100%;margin:6px 0 12px" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.api||'')}">
<label class="mu">Автооновлення</label><br><select id="sev" style="margin:6px 0 12px">${[[0,'Вимкнено'],[30,'30 с'],[60,'1 хв'],[300,'5 хв']].map(([v,t])=>`<option value="${v}" ${cfg.every==v?'selected':''}>${t}</option>`).join('')}</select><br>
<div class="intro-set"><label class="ck"><input type="checkbox" id="sin" ${cfg.intro!==false?'checked':''}> Вступна анімація «рій стрілок»</label>
<div class="fm"><label>Швидкість: <b id="vsp">${cfg.introSpeed||2}×</b><input type="range" min="0.5" max="4" step="0.1" value="${cfg.introSpeed||2}" oninput="introSet('introSpeed',+this.value)"></label>
<label>Кількість стрілок: <b id="vct">${cfg.introCount||6}</b><input type="range" min="1" max="12" step="1" value="${cfg.introCount||6}" oninput="introSet('introCount',+this.value)"></label>
<label>Колір стрілок<input type="color" value="${cfg.introColor||'#e8552d'}" oninput="introSet('introColor',this.value)"></label>
<div style="align-self:end"><button type="button" class="btn" onclick="swarm()">▶ Показати</button></div></div></div><button class="btn pr" onclick="saveSrc()">Зберегти й оновити</button>
<p class="mu">Таблиця має бути відкрита «усім, хто має посилання → Читач». Дані читаються наживо, а ваші правки/додавання/видалення тут зберігаються в браузері поверх таблиці.</p>
${s.length?`<div class="warn">Не вдалося прочитати ${s.length} аркуш(ів): ${s.map(x=>esc(x[0])).join('; ')}</div>`:''}</div>
<div class="card"><h2>Резерв і імпорт</h2><p class="mu">Імпорт .xlsx (завантажений із Google Sheets: Файл → Завантажити) — запасний варіант без онлайн-доступу.</p><input type="file" accept=".xlsx,.xls" onchange="importFile(this.files[0])"><br><br>
<button class="btn" onclick="exp()">⇩ Експорт CSV</button> <button class="btn dg" onclick="if(confirm('Скасувати всі локальні зміни?')){ov={edit:{},del:[],add:[]};sv('ov',ov);render()}">Скинути локальні зміни</button>
<p class="mu">Локальних змін: правок ${Object.keys(ov.edit).length}, видалень ${ov.del.length}, додано ${ov.add.length}.</p></div>
<div class="card" style="grid-column:1/-1"><h2>Підрозділи (аркуші)</h2><div class="tw"><table><tr><th>Підрозділ (аркуш)</th><th>Загін</th><th></th></tr>${cfg.units.map((u,i)=>`<tr><td>${esc(col(u.name))}</td><td><input list="gl" value="${esc(u.group||'')}" onchange="setGroup(${i},this.value)"></td><td style="white-space:nowrap"><button class="btn ib2" onclick="moveUnit(${i},-1)">↑</button> <button class="btn ib2" onclick="moveUnit(${i},1)">↓</button> <button class="btn dg ib2" onclick="delUnit(${i})">✕</button></td></tr>`).join('')}</table></div><datalist id="gl">${groupOrder().map(g=>`<option value="${esc(g)}">`).join('')}</datalist>
<div class="tools" style="margin-top:10px"><input id="nun" placeholder="Точна назва нового аркуша"><input id="ngr" placeholder="Загін (наприклад, 3 ДПРЗ)" list="gl"><button class="btn pr" onclick="addUnit()">＋ Додати підрозділ</button></div></div></div>`}
/* ---------- actions ---------- */
function introSet(k,v){cfg[k]=v;sv('cfg',cfg);if(k=='introSpeed')$('#vsp').textContent=v+'×';if(k=='introCount')$('#vct').textContent=v}
function saveSrc(){const v=$('#sid').value,m=v.match(/\/d\/([\w-]+)/);cfg.id=m?m[1]:v.trim();cfg.every=+$('#sev').value;cfg.api=$('#sapi').value.trim();cfg.cid=$('#scid').value.trim();cfg.intro=$('#sin').checked;sv('cfg',cfg);auto();refresh()}
function edit(id){if(!canEdit())return;const r=id?data().find(x=>x.id==id):{unit:F.u};const d=$('#dlg');
d.innerHTML=`<h2>${id?'Редагування':'Новий ПК'}</h2><datalist id="ul">${cfg.units.map(u=>`<option value="${esc(col(u.name))}">`).join('')}</datalist><div class="fm">${FIELDS.filter(([k])=>!hk().has(k)).map(([k,n])=>`<label class="${k=='note'||k=='model'?'w':''}">${n}<input name="${k}" ${k=='unit'?'list="ul"':''} value="${esc(r[k])}"></label>`).join('')}</div>
<div class="tools" style="margin-top:16px;justify-content:flex-end"><button class="btn" onclick="$('#dlg').close()">Скасувати</button><button class="btn pr" onclick="save('${id||''}')">Зберегти</button></div>`;d.showModal()}
function save(id){const o={};document.querySelectorAll('#dlg input[name]').forEach(i=>o[i.name]=i.value.trim());
const u=cfg.units.find(x=>col(x.name)==o.unit);o.group=u?u.group:'Інше';
if(!id){o.id='n'+Date.now();ov.add.push(o)}else{const i=ov.add.findIndex(x=>x.id==id);if(i>=0)ov.add[i]={...ov.add[i],...o};else ov.edit[id]=o}
sv('ov',ov);$('#dlg').close();render()}
function del(id){if(!canEdit()||!confirm('Видалити запис?'))return;const i=ov.add.findIndex(x=>x.id==id);if(i>=0)ov.add.splice(i,1);else ov.del.push(id);sv('ov',ov);render()}
function exp(){const FF=FIELDS.filter(([k])=>!hk().has(k)),L=data(),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',hd=[...FF.map(f=>f[1]),'ОС'];
const t='\ufeff'+[hd.map(q).join(','),...L.map(r=>[...FF.map(([k])=>q(r[k])),q(osOf(r))].join(','))].join('\n');
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download='pc-inventory.csv';a.click()}
/* ---- Swarm intro: рій курсорів «збирає» дашборд ---- */
async function swarm(){
if(window._sw||!document.body.animate)return document.body.classList.remove('sw-pre');
window._sw=1;let ab=false;const sp=Math.max(.3,+cfg.introSpeed||2),col=cfg.introColor||'#e8552d',D=ms=>Math.max(90,ms/sp),B=document.body,T=(x,y)=>`translate(${x}px,${y}px)`,E='cubic-bezier(.5,0,.2,1)',fin=a=>a.finished.catch(()=>{}),wait=ms=>new Promise(r=>setTimeout(r,ms));
const els=[...document.querySelectorAll('header h1,header nav,header .st,header .btn,.lt,.mod,.hero .pills,.hero .big,.hero .cap,.hc,#app>.grid>.card')];
els.forEach(e=>e.style.opacity=0);B.classList.remove('sw-pre');
const ov=document.createElement('div');ov.id='sw';ov.style.setProperty('--sc',col);B.appendChild(ov);
const n=Math.max(1,Math.min(+cfg.introCount||6,12,els.length)),cs=[...Array(n)].map((_,i)=>{const el=document.createElement('div');el.className='swc';
el.innerHTML=`<svg width="24" height="24" viewBox="0 0 24 24"><path d="M3 2l7 19 3-8 8-3z" fill="${col}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const side=Math.random()<.5,x=side?-60:innerWidth+40,y=Math.random()*innerHeight;el.style.transform=T(x,y);ov.appendChild(el);return{el,x,y}});
const mv=(c,x,y,d)=>{const mx=(c.x+x)/2+(Math.random()-.5)*160,my=(c.y+y)/2+(Math.random()-.5)*160;const a=c.el.animate([{transform:T(c.x,c.y)},{transform:T(mx,my),offset:.55},{transform:T(x,y)}],{duration:d,easing:'cubic-bezier(.45,.05,.2,1)',fill:'forwards'});c.x=x;c.y=y;return fin(a)};
const done=()=>{ab=true;els.forEach(e=>{e.style.opacity='';e.getAnimations?.().forEach(a=>a.cancel())});ov.remove();removeEventListener('keydown',kd);removeEventListener('pointerdown',ab2,true);B.classList.remove('sw-pre');window._sw=0};
const kd=e=>{if(e.key=='Escape')done()},ab2=()=>done();addEventListener('keydown',kd);setTimeout(()=>addEventListener('pointerdown',ab2,true),400);
const q=els.slice();
const build=async(c,el)=>{const r=el.getBoundingClientRect();
if(r.top>innerHeight-20||!r.width){el.style.opacity=1;el.animate([{opacity:0},{opacity:1}],{duration:D(450)});return}
await mv(c,r.left+4,r.top+4,D(420+Math.random()*420));if(ab)return;
const d=D(Math.min(1000,320+(r.width+r.height)*.55));el.style.opacity=1;
const a=el.animate([{clipPath:'inset(0 100% 100% 0)'},{clipPath:'inset(0 0% 0% 0)'}],{duration:d,easing:E});
const ca=c.el.animate([{transform:T(r.left+4,r.top+4)},{transform:T(r.right-8,r.bottom-8)}],{duration:d,easing:E,fill:'forwards'});c.x=r.right-8;c.y=r.bottom-8;
el.querySelectorAll('.kpi .v[data-v]').forEach(v=>{const to=+v.dataset.v;if(isNaN(to))return;const t0=performance.now();(function s(t){const p=Math.min(1,(t-t0)/(d+D(300))),k=1-Math.pow(1-p,3);v.textContent=Math.round(to*k);if(p<1&&!ab)requestAnimationFrame(s);else v.textContent=to})(t0)});
await Promise.all([fin(a),fin(ca)]);if(ab)return;
el.animate([{boxShadow:`0 0 0 2px ${col}aa, 0 0 28px ${col}55`},{boxShadow:`0 0 0 0 ${col}00`}],{duration:D(500)})};
const worker=async(c,i)=>{await wait(Math.round(i*130/sp));while(q.length&&!ab)await build(c,q.shift())};
try{await Promise.all(cs.map(worker));if(!ab){await Promise.all(cs.map(c=>{const x=Math.random()<.5?-80:innerWidth+60;return mv(c,x,Math.random()*innerHeight,D(800))}));await wait(D(100))}}finally{done()}}

/* ---- вхід, користувачі, доступ ---- */
const AUTH=CFG0.adminHash||'';
function hh(s){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)}
function dg(l,p){const s='pcinv|'+l.trim().toLowerCase()+':'+p;let h=s;for(let i=0;i<4000;i++)h=hh(h+'|'+s);return h}
const UT=[['ov','Огляд'],['un','Підрозділи'],['rg','Реєстр'],['is','Проблеми']];
const UH=[['person','Особи та посади'],['inv','Інвентарні номери'],['net','IP, MAC, назви ПК'],['model','Модель, процесор, рік'],['note','Примітки'],['agent','Агент захисту']];
const HG={person:['pos','person','mol'],inv:['inv'],net:['ip','mac','name'],model:['model','cpu','rel','type'],note:['note'],agent:['agent','ver']};
let users=ld('users',null)||[{u:'admin',h:AUTH,admin:true,perms:{tabs:['ov','un','rg','is'],hide:[],edit:true}}],me=null;
const saveU=()=>sv('users',users),canEdit=()=>me.admin||me.perms.edit,H=g=>!me.admin&&me.perms.hide.includes(g),hk=()=>new Set(UH.flatMap(([g])=>H(g)?HG[g]:[])),allowedTab=t=>tabVis(t[0])&&(t[0]=='st'||me.admin||me.perms.tabs.includes(t[0]));
const issOk=n=>!(H('agent')&&n=='Немає агента')&&!(H('net')&&/IP|MAC/.test(n))&&!(H('inv')&&/інв/.test(n));
function applyPerms(){UH.forEach(([g])=>document.body.classList.toggle('h-'+g,H(g)));document.body.classList.toggle('noedit',!canEdit())}
const tokStore=rem=>(rem?localStorage:sessionStorage).setItem('pcinv.auth',JSON.stringify({u:me.u,h:me.h}));
function authed(){try{const raw=sessionStorage.getItem('pcinv.auth')||localStorage.getItem('pcinv.auth');if(!raw)return false;let t;try{t=JSON.parse(raw)}catch(e){t=raw===AUTH?{u:'admin',h:AUTH}:null}const x=t&&users.find(y=>y.u==t.u&&y.h==t.h);if(x){me=x;return true}}catch(e){}return false}
function logout(){try{sessionStorage.removeItem('pcinv.auth');localStorage.removeItem('pcinv.auth')}catch(e){}location.reload()}
function login(ok){const o=document.createElement('div');o.id='lg';
o.innerHTML=`<i class="bl b1"></i><i class="bl b2"></i><i class="bl b3"></i>${[...Array(22)].map(()=>`<b class="pt" style="--x:${Math.random()*100}%;--s:${2+Math.random()*4}px;--d:${7+Math.random()*9}s;--dl:${-Math.random()*12}s"></b>`).join('')}
<form class="lgc"><div class="lgl" style="--i:0"></div><h2 class="lgt">${[...'Облік ПК'].map((c,k)=>`<span style="--k:${k}">${c==' '?'&nbsp;':c}</span>`).join('')}</h2><p style="--i:2">Вхід до системи</p><label style="--i:3">Логін<input id="lgu" autocomplete="username"></label><label style="--i:4">Пароль<span class="pw"><input id="lgp" type="password" autocomplete="current-password"><button type="button" id="lgt">показати</button></span></label><label class="rm" style="--i:5"><input type="checkbox" id="lgr"> Запам'ятати на цьому пристрої</label><div class="lge" id="lge" style="--i:5"></div><button class="btn pr" id="lgb" style="--i:6">Увійти</button></form>`;
document.body.appendChild(o);const f=o.querySelector('form'),u=$('#lgu'),p=$('#lgp'),e=$('#lge'),b=$('#lgb');let bad=0,lock=0,busy=0;setTimeout(()=>u.focus(),900);
$('#lgt').onclick=()=>{p.type=p.type=='password'?'text':'password';$('#lgt').textContent=p.type=='password'?'показати':'сховати'};
f.onsubmit=ev=>{ev.preventDefault();if(busy)return;if(Date.now()<lock){e.textContent='Зачекайте '+Math.ceil((lock-Date.now())/1000)+' с';return}
busy=1;b.classList.add('ld');b.textContent='Перевірка…';
setTimeout(()=>{busy=0;b.classList.remove('ld');b.textContent='Увійти';const x=users.find(y=>y.u==u.value.trim().toLowerCase());
if(x&&dg(u.value,p.value)===x.h){me=x;try{tokStore($('#lgr').checked)}catch(z){}f.classList.add('okk');o.classList.add('out');setTimeout(()=>o.remove(),800);document.body.classList.remove('lock');ok()}
else{bad++;e.textContent=bad>=5?'Забагато спроб. Зачекайте 30 с.':'Невірний логін або пароль';if(bad>=5){lock=Date.now()+30000;bad=0}f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');p.value='';p.focus()}},450)}}
/* вкладки: перейменування, приховування, порядок */
const DT=[['ov','Огляд'],['un','Підрозділи'],['rg','Реєстр'],['is','Проблеми'],['st','Налаштування']];
const TC=()=>cfg.tabcfg||(cfg.tabcfg={names:{},hidden:[],order:[]});
const tn=k=>TC().names[k]||DT.find(t=>t[0]==k)[1],tabVis=k=>k=='st'||!TC().hidden.includes(k);
const tabOrder=()=>{const o=TC().order.filter(k=>DT.some(t=>t[0]==k));DT.forEach(t=>{if(!o.includes(t[0]))o.push(t[0])});return o};
const tabList=()=>tabOrder().filter(tabVis).map(k=>[k,tn(k)]),UTn=()=>UT.map(([k])=>[k,tn(k)]);
function tabName(k,v){v=v.trim();if(v)TC().names[k]=v;else delete TC().names[k];sv('cfg',cfg);render()}
function tabShow(k,b){const h=TC().hidden.filter(x=>x!=k);if(!b)h.push(k);TC().hidden=h;sv('cfg',cfg);render()}
function tabMove(i,d){const o=tabOrder(),j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];TC().order=o;sv('cfg',cfg);render()}
function tabReset(){delete cfg.tabcfg;sv('cfg',cfg);render()}
function tabsCard(){const o=tabOrder();return`<div class="card" style="grid-column:1/-1"><h2>Вкладки</h2><div class="tw"><table><tr><th>Назва</th><th>Показувати</th><th>Порядок</th></tr>${o.map((k,i)=>`<tr><td><input value="${esc(tn(k))}" onchange="tabName('${k}',this.value)"></td><td>${k=='st'?'<span class="mu">завжди</span>':`<label class="ck"><input type="checkbox" ${tabVis(k)?'checked':''} onchange="tabShow('${k}',this.checked)"> показувати</label>`}</td><td style="white-space:nowrap"><button class="btn" ${i?'':'disabled'} onclick="tabMove(${i},-1)">↑</button> <button class="btn" ${i<o.length-1?'':'disabled'} onclick="tabMove(${i},1)">↓</button></td></tr>`).join('')}</table></div><div class="tools" style="margin-top:10px"><button class="btn dg" onclick="tabReset()">Скинути вкладки</button><span class="mu">Прихована вкладка зникає з меню; повернути її можна тут. Порожня назва повертає стандартну.</span></div></div>`}
/* settings: profile + users */
function profCard(){return`<div class="card"><h2>Мій профіль</h2><p>Користувач: <b>${esc(me.u)}</b> · ${me.admin?'адміністратор':'користувач'}</p><div class="fm"><label>Поточний пароль<input id="po" type="password" autocomplete="current-password"></label><label>Новий пароль<input id="pn" type="password" autocomplete="new-password"></label><label>Повторіть новий пароль<input id="pr" type="password" autocomplete="new-password"></label></div><p id="pwm" class="mu"></p><button class="btn pr" onclick="chPw()">Змінити пароль</button></div>`}
function usrCard(){const nm=(a,L)=>a.map(k=>L.find(t=>t[0]==k)?.[1]).filter(Boolean).join(', ')||'—';return`<div class="card" style="grid-column:1/-1"><h2>Користувачі та доступ</h2><div class="tw"><table><tr><th>Логін</th><th>Роль</th><th>Вкладки</th><th>Приховано</th><th>Редагування</th><th></th></tr>${users.map((x,i)=>`<tr><td>${esc(x.u)}</td><td>${x.admin?'<span class="tag tg">адмін</span>':'<span class="tag tm">користувач</span>'}</td><td class="mu">${x.admin?'усі':nm(x.perms.tabs,UTn())}</td><td class="mu">${x.admin?'—':nm(x.perms.hide,UH)}</td><td>${x.admin||x.perms.edit?'так':'ні'}</td><td style="white-space:nowrap"><button class="btn" onclick="userDlg(${i})">✎</button> ${x===me?'':`<button class="btn dg" onclick="delUser(${i})">✕</button>`}</td></tr>`).join('')}</table></div><div class="tools" style="margin-top:10px"><button class="btn pr" onclick="userDlg()">＋ Додати користувача</button></div></div>`}
function vSt(){if(!me.admin)return`<div class="grid two">${profCard()}</div>`;const h=vSt0(),i=h.lastIndexOf('</div>');return(h.slice(0,i)+tabsCard()+grpCard()+geoCard()+syncCard()+usrCard()+h.slice(i)).replace('<div class="grid two">','<div class="grid two">'+profCard())}
function chPw(){const m=$('#pwm'),o=$('#po').value,n=$('#pn').value,r=$('#pr').value,er=t=>{m.textContent=t;m.style.color='var(--r)'};
if(dg(me.u,o)!==me.h)return er('Невірний поточний пароль');if(n.length<6)return er('Новий пароль: щонайменше 6 символів');if(n!==r)return er('Паролі не збігаються');
me.h=dg(me.u,n);saveU();tokStore(localStorage.getItem('pcinv.auth')!=null);m.textContent='Пароль змінено ✓';m.style.color='var(--g)';['#po','#pn','#pr'].forEach(s=>$(s).value='')}
function userDlg(i){const x=i==null?{u:'',admin:false,perms:{tabs:['ov','un','rg'],hide:['net','note'],edit:false}}:users[i],d=$('#dlg');
d.innerHTML=`<h2>${i==null?'Новий користувач':'Користувач: '+esc(x.u)}</h2><div class="fm"><label>Логін<input id="uu" value="${esc(x.u)}" ${i==null?'':'disabled'}></label><label>${i==null?'Пароль':'Новий пароль (порожньо — без змін)'}<input id="up" type="password" autocomplete="new-password"></label>
<label class="ck w"><input type="checkbox" id="ua" ${x.admin?'checked':''}> Адміністратор (повний доступ, без обмежень)</label>
<div class="w"><div class="mu">Доступні вкладки</div>${UTn().map(([k,n])=>`<label class="ck"><input type="checkbox" class="ut" value="${k}" ${x.perms.tabs.includes(k)?'checked':''}> ${n}</label>`).join('')}</div>
<div class="w"><div class="mu">Приховати інформацію</div>${UH.map(([k,n])=>`<label class="ck"><input type="checkbox" class="uh" value="${k}" ${x.perms.hide.includes(k)?'checked':''}> ${n}</label>`).join('')}</div>
<label class="ck w"><input type="checkbox" id="ue" ${x.perms.edit?'checked':''}> Може додавати, редагувати й видаляти записи</label></div><div class="lge" id="ume"></div>
<div class="tools" style="margin-top:12px;justify-content:flex-end"><button class="btn" onclick="$('#dlg').close()">Скасувати</button><button class="btn pr" onclick="saveUser(${i==null?'null':i})">Зберегти</button></div>`;d.showModal()}
function saveUser(i){const lg=$('#uu').value.trim().toLowerCase(),pw=$('#up').value,adm=$('#ua').checked,e=$('#ume'),er=t=>{e.textContent=t},
perms={tabs:[...document.querySelectorAll('#dlg .ut:checked')].map(x=>x.value),hide:[...document.querySelectorAll('#dlg .uh:checked')].map(x=>x.value),edit:$('#ue').checked};
if(i==null){if(!/^[a-z0-9_.-]{3,}$/i.test(lg))return er('Логін: щонайменше 3 символи (літери, цифри, _ . -)');if(users.some(x=>x.u==lg))return er('Такий логін уже є');if(pw.length<6)return er('Пароль: щонайменше 6 символів');users.push({u:lg,h:dg(lg,pw),admin:adm,perms})}
else{const x=users[i];if(!adm&&x.admin&&users.filter(y=>y.admin).length<2)return er('Має лишитися хоча б один адміністратор');if(pw){if(pw.length<6)return er('Пароль: щонайменше 6 символів');x.h=dg(x.u,pw)}x.admin=adm;x.perms=perms;if(x===me)tokStore(localStorage.getItem('pcinv.auth')!=null)}
saveU();$('#dlg').close();applyPerms();render()}
function delUser(i){const x=users[i];if(x===me||(x.admin&&users.filter(y=>y.admin).length<2))return;if(confirm('Видалити користувача '+x.u+'?')){users.splice(i,1);saveU();render()}}
/* ---- hero: показники + 3D-сцена ---- */
/* Координати: GeoNames. Наближені (≈): Козин, Острожець, Рафалівка, Деражне, Моквин, Соснове, Степань — уточніть за потреби. */
const CITY={'Рівне':[50.623,26.227],'Дубно':[50.417,25.734],'Млинів':[50.509,25.617],'Радивилів':[50.13,25.256],'Острог':[50.329,26.514],'Здолбунів':[50.521,26.243],'Демидівка':[50.428,25.336],'Мізоч':[50.4,26.15],'Клевань':[50.743,25.976],'Козин':[50.3,25.85],'Острожець':[50.4,26.38],'Сарни':[51.338,26.602],'Березне':[51.001,26.751],'Рокитно':[51.28,27.214],'Володимирець':[51.421,26.145],'Вараш':[51.345,25.9],'Зарічне':[51.813,26.129],'Дубровиця':[51.574,26.565],'Корець':[50.617,27.161],'Гоща':[50.6,26.674],'Костопіль':[50.878,26.452],'Рафалівка':[51.17,26.08],'Деражне':[50.72,26.62],'Моквин':[50.92,26.33],'Соснове':[51.45,26.4],'Степань':[51.2,26.27]};
const MET={
cov:{n:'Покриття агентом',code:'AG',f:'%',cap:'ПК із встановленим агентом захисту',worst:'min',val:s=>pc(s.a,s.t),bad:r=>!agOf(r)},
lin:{n:'Частка Linux',code:'LX',f:'%',cap:'ПК під керуванням Linux',worst:'min',val:s=>pc(s.l,s.t),bad:r=>osOf(r)!='Linux'},
iss:{n:'ПК із зауваженнями',code:'!',f:'',cap:'ПК потребують уваги',worst:'max',val:(s,l,fl)=>l.filter(r=>fl.get(r.id)?.length).length,bad:(r,fl)=>!!fl.get(r.id)?.length}};
let HS={m:'cov',g:'',c:''};
/* ---- загони та підрозділи: єдиний порядок для всього сайту ---- */
const DEFG=['ГУ','3 ДПРЗ','5 ДПРЗ','АРЗ СП'];
function groupOrder(){const o=(cfg.groupOrder||DEFG).slice();cfg.units.forEach(u=>{const g=u.group||'Інше';if(!o.includes(g))o.push(g)});return o}
function unitList(){const go=groupOrder();return cfg.units.map((u,i)=>[u,i]).sort((a,b)=>go.indexOf(a[0].group||'Інше')-go.indexOf(b[0].group||'Інше')||a[1]-b[1]).map(x=>x[0])}
function normUnits(){cfg.units=unitList();cfg.groupOrder=groupOrder().filter(g=>cfg.units.some(u=>(u.group||'Інше')==g));sv('cfg',cfg)}
const unitRank=()=>{const m={};unitList().forEach((u,i)=>m[col(u.name)]=i);return m};
function setGroup(i,g){const u=cfg.units.splice(i,1)[0];u.group=g.trim()||'Інше';let j=-1;cfg.units.forEach((x,k)=>{if((x.group||'Інше')==u.group)j=k});j<0?cfg.units.push(u):cfg.units.splice(j+1,0,u);normUnits();render()}
function moveUnit(i,d){const j=i+d;if(j<0||j>=cfg.units.length||(cfg.units[j].group||'Інше')!=(cfg.units[i].group||'Інше'))return;[cfg.units[i],cfg.units[j]]=[cfg.units[j],cfg.units[i]];normUnits();render()}
function delUnit(i){cfg.units.splice(i,1);normUnits();refresh()}
function moveGroup(i,d){const o=groupOrder(),j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];cfg.groupOrder=o;normUnits();render()}
function addUnit(){const n=$('#nun').value.trim();if(!n)return;const g=$('#ngr').value.trim()||'Інше';let j=-1;cfg.units.forEach((x,k)=>{if((x.group||'Інше')==g)j=k});const u={name:n,group:g};j<0?cfg.units.push(u):cfg.units.splice(j+1,0,u);normUnits();refresh()}
/* ---- міста: координати з бази, ручні правки, умовне розміщення нових ---- */
const APPROX=['Козин','Острожець','Рафалівка','Деражне','Моквин','Соснове','Степань','Квасилів'];
CITY['Рокитне']=CITY['Рокитно'];Object.assign(CITY,{'Квасилів':[50.70,26.06],'Тинне':[50.601,26.185],'Тараканів':[50.380,25.708],'Великі Межирічі':[50.654,26.866],'Колоденка':[50.586,26.316],'Городище':[50.640,26.366],'Оржів':[50.800,26.120],'Здовбиця':[50.496,26.241]});
const hash2=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.charCodeAt(0),16777619);return h>>>0};
const cityCoord=c=>(cfg.cities&&cfg.cities[c])||CITY[c]||null,fallbackPos=c=>{const h=hash2(c),a=(h%360)*Math.PI/180,r=.12+((h>>>8)%100)/100*.2;return[50.98+Math.sin(a)*r*1.4,26.42+Math.cos(a)*r*2]};
function cityNames(){const rk=unitRank(),cr={};unitList().forEach(u=>{const c=cityOf(u.name);cr[c]=Math.min(cr[c]??9999,rk[col(u.name)])});data().forEach(r=>{const c=cityOf(r.unit);if(!(c in cr))cr[c]=9999});return Object.keys(cr).sort((a,b)=>cr[a]-cr[b]||a.localeCompare(b,'uk'))}
function setCity(el){const tr=el.closest('tr'),c=tr.cells[0].textContent,[a,b]=[...tr.querySelectorAll('input')].map(x=>parseFloat(String(x.value).replace(',','.')));if(isFinite(a)&&isFinite(b)){(cfg.cities=cfg.cities||{})[c]=[a,b];sv('cfg',cfg);render()}}
function resetCity(c){if(cfg.cities)delete cfg.cities[c];sv('cfg',cfg);render()}
function geoCard(){const rows=cityNames().map(c=>{const o=cfg.cities&&cfg.cities[c],d=CITY[c],q=o||d,st=o?'<span class="tag tg">задано вручну</span>':d?(APPROX.includes(c)?'<span class="tag to">≈ наближено</span>':'<span class="tag tg">з бази</span>'):'<span class="tag tr">не задано — розміщено умовно</span>';
 return`<tr><td>${esc(c)}</td><td><input type="number" step="0.001" value="${q?q[0]:''}" placeholder="широта" onchange="setCity(this)"></td><td><input type="number" step="0.001" value="${q?q[1]:''}" placeholder="довгота" onchange="setCity(this)"></td><td>${st}</td><td>${o?`<button class="btn ib2" title="Скинути" onclick='resetCity(${JSON.stringify(c).replace(/'/g,"&#39;")})'>↺</button>`:''}</td></tr>`}).join('');
 return`<div class="card" style="grid-column:1/-1"><h2>Міста на карті</h2><p class="mu">Місто береться з назви аркуша, наприклад «5 ДПРП (с-ще. Квасилів)». Для нового міста вкажіть координати (у Google Maps: права кнопка на місці → скопіювати координати); до того воно розміщується умовно.</p><div class="tw"><table><tr><th>Місто</th><th>Широта</th><th>Довгота</th><th>Статус</th><th></th></tr>${rows}</table></div></div>`}
function grpCard(){const o=groupOrder();return`<div class="card"><h2>Порядок загонів</h2><div class="tw"><table><tr><th>Загін</th><th>Підрозділів</th><th></th></tr>${o.map((g,i)=>`<tr><td>${esc(g)}</td><td>${cfg.units.filter(u=>(u.group||'Інше')==g).length}</td><td style="white-space:nowrap"><button class="btn ib2" ${i?'':'disabled'} onclick="moveGroup(${i},-1)">↑</button> <button class="btn ib2" ${i<o.length-1?'':'disabled'} onclick="moveGroup(${i},1)">↓</button></td></tr>`).join('')}</table></div><p class="mu">Підрозділи завжди йдуть за своїм загоном, а новий підрозділ стає в кінець свого загону.</p></div>`}
function syncCard(){return`<div class="card"><h2>Синхронізація налаштувань</h2><p class="mu">Підрозділи, загони, міста, вкладки й макети зберігаються в браузері та миттєво оновлюються в усіх відкритих вкладках. Щоб перенести їх на інший пристрій, скористайтеся файлом.</p><label class="ck"><input type="checkbox" id="ecu"> разом з користувачами (містить хеші паролів — не публікуйте файл)</label><div class="tools" style="margin-top:8px"><button class="btn" onclick="expCfg()">⇩ Експорт налаштувань</button><label class="btn">⇧ Імпорт<input type="file" accept=".json" hidden onchange="impCfg(this.files[0])"></label></div></div>`}
function expCfg(){const o={v:1,cfg,lay};if($('#ecu')?.checked)o.users=users;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download='pc-inventory-settings.json';a.click()}
function impCfg(f){if(!f)return;f.text().then(t=>{const j=JSON.parse(t);if(j.cfg){cfg={...DEF,...j.cfg};if(!cfg.cid)cfg.cid=DEF.cid;normUnits()}if(j.lay&&j.lay.tabs){lay=j.lay;sl()}if(Array.isArray(j.users)&&j.users.length){users=j.users;saveU();me=users.find(x=>x.u==me.u)||users[0]}applyPerms();refresh()}).catch(()=>alert('Некоректний файл налаштувань'))}
addEventListener('storage',e=>{if(!me||!e.key||!e.key.startsWith('pcinv.'))return;
 if(e.key=='pcinv.cfg'){const n=ld('cfg',null);if(n){const u0=JSON.stringify(cfg.units);cfg={...DEF,...n};if(!cfg.cid)cfg.cid=DEF.cid;if(JSON.stringify(cfg.units)!==u0)refresh()}}
 if(e.key=='pcinv.ov')ov=ld('ov',ov);if(e.key=='pcinv.lay'){const l=ld('lay',null);if(l&&l.tabs)lay=l}
 if(e.key=='pcinv.users'){users=ld('users',users);me=users.find(x=>x.u==me.u)||me}
 applyPerms();render()});
/* ---- hero: показники + 3D-сцена ---- */
const cityOf=u=>{u=col(u);if(u=='ГУ'||/^(АР|ЧЗ)/.test(u))return'Рівне';const m=u.match(/\((?:смт\.?|с-ще\.?|м\.?|с\.?)\s*([^)]+)\)/i);return m?m[1].trim():'Рівне'};
const shortU=u=>col(u).replace(/\s*\(.*\)/,''),unitCode=u=>{const m=shortU(u).match(/\d+/);return m?m[0]:shortU(u).slice(0,3)},CH='<svg class="ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
function ddown(id,ico,lab,items,search){return`<div class="dd" data-dd="${id}"><button class="pill" type="button">${ico}<span>${esc(lab)}</span>${CH}</button><div class="ddm">${search?'<input class="ddq" placeholder="Пошук…" oninput="ddf(this)">':''}${items}</div></div>`}
function ddf(el){const q=el.value.trim().toLowerCase(),m=el.closest('.ddm');m.querySelectorAll('button').forEach(b=>{b.style.display=!q||b.textContent.toLowerCase().includes(q)?'':'none'});m.querySelectorAll('.dgh').forEach(h=>h.style.display=q?'none':'')}
function heroData(L0,fl){if(H('agent')&&HS.m=='cov')HS.m='lin';const M=MET[HS.m],rk=unitRank();if(HS.g&&!groupOrder().includes(HS.g))HS.g='';
const L=HS.g?L0.filter(r=>r.group==HS.g):L0,by={},cr={};
unitList().filter(u=>!HS.g||(u.group||'Інше')==HS.g).forEach(u=>{const c=cityOf(u.name);by[c]=by[c]||[];cr[c]=Math.min(cr[c]??9999,rk[col(u.name)]??9999)});
L.forEach(r=>{const c=cityOf(r.unit);if(!by[c]){by[c]=[];cr[c]=rk[r.unit]??9999}by[c].push(r)});if(HS.c&&!by[HS.c])HS.c='';
const cities=Object.keys(by).sort((a,b)=>cr[a]-cr[b]||a.localeCompare(b,'uk')),scope=HS.c?by[HS.c]:L,V=l=>M.val(stat(l),l,fl),pcs={},
tip=r=>[H('person')?'':(r.person||r.pos),H('model')?'':r.model].filter(Boolean).join(' · ').slice(0,60)||'ПК';
cities.forEach(c=>pcs[c]=by[c].map(r=>({bad:!!M.bad(r,fl),tip:tip(r)})));
return{M,by,cities,scope,V,L0,L,fl,pcs,pins:cities.map(c=>{const q=cityCoord(c)||fallbackPos(c);return{name:c,lat:q[0],lon:q[1],label:by[c].length?V(by[c])+M.f:'—'}})}}
function heroHTML(d){const{M,by,cities,scope,V,L0,L,fl}=d,s=stat(scope),val=V(scope),diff=val-V(L0),um={},rk=unitRank();
scope.forEach(r=>(um[r.unit]=um[r.unit]||[]).push(r));
const us=Object.keys(um).sort((a,b)=>(rk[a]??9999)-(rk[b]??9999)),items=(!HS.c&&!HS.g)?groupOrder().map(g=>({l:g,r:scope.filter(r=>r.group==g)})).filter(x=>x.r.length):us.map(u=>({l:shortU(u),r:um[u]})),
it14=items.slice(0,14),vals=it14.map(x=>V(x.r)),mx=Math.max(1,...vals),wi=vals.length?vals.indexOf(M.worst=='min'?Math.min(...vals):Math.max(...vals)):-1,
bu=us.map(u=>um[u].filter(r=>M.bad(r,fl)).length),k=bu.filter(x=>x>0).length,top=items.slice(0,7),tm=Math.max(1,...top.map(x=>x.r.length)),
hi=bu.length?us[bu.indexOf(Math.max(...bu))]:'',lo=bu.length?us[bu.indexOf(Math.min(...bu))]:'',avg=bu.length?(bu.reduce((a,b)=>a+b,0)/bu.length).toFixed(1):0,
gcnt={};L0.forEach(r=>gcnt[r.group]=(gcnt[r.group]||0)+1),
mi=Object.entries(MET).filter(([q])=>!(q=='cov'&&H('agent'))).map(([q,m])=>`<button type="button" class="${q==HS.m?'on':''}" data-m="${q}"><span class="cd">${m.code}</span><span class="t">${m.n}</span></button>`).join(''),
gi=`<button type="button" class="${HS.g?'':'on'}" data-g=""><span class="cd">ALL</span><span class="t">Усі загони</span><span class="n">${L0.length}</span></button>`+groupOrder().filter(g=>gcnt[g]||cfg.units.some(u=>(u.group||'Інше')==g)).map(g=>`<button type="button" class="${g==HS.g?'on':''}" data-g="${esc(g)}"><span class="cd">${esc(g.split(' ')[0].slice(0,3))}</span><span class="t">${esc(g)}</span><span class="n">${gcnt[g]||0}</span></button>`).join(''),
ci=`<button type="button" class="${HS.c?'':'on'}" data-c=""><span class="cd">ALL</span><span class="t">Усі міста</span><span class="n">${L.length}</span></button>`+cities.map(c=>`<button type="button" class="${c==HS.c?'on':''}" data-c="${esc(c)}"><span class="cd">${esc(c.slice(0,2).toUpperCase())}</span><span class="t">${esc(c)}</span><span class="n">${by[c].length}</span></button>`).join('');
const c1=`<div class="hc"><div class="hh"><span>${M.n}</span><span class="bd">${M.f&&(HS.c||HS.g)?(diff>0?'+':'')+diff+' pts':scope.length+' ПК'}</span></div><div class="hv">${val}${M.f}</div><div class="hs">${HS.c||HS.g?(M.f?'відносно всієї області':'у вибраній вибірці'):'по всіх підрозділах'}</div>
<div class="bars">${vals.map((v,i)=>`<i class="${i==wi?'c':''}" style="--h:${M.f?Math.max(12,v):Math.max(12,v/mx*100)}%;--i:${i}" title="${esc(it14[i].l)}: ${v}${M.f}"></i>`).join('')}</div>
<div class="s3"><div><span>ПК</span><b>${s.t}</b></div><div><span>Linux</span><b>${s.l}</b></div><div><span>Windows</span><b>${s.w}</b></div></div></div>`,
c2=`<div class="hc"><div class="hh"><span>Потребують уваги</span><span class="bd">${us.length} підрозділів</span></div><div class="hv">${k} із ${us.length}</div><div class="hs">підрозділів мають проблемні ПК</div>
<div class="pbs">${top.map((x,i)=>`<div><i class="${x.r.some(r=>M.bad(r,fl))?'c':''}" style="--h:${Math.max(22,x.r.length/tm*100)}%;--i:${i}"></i><em>${esc(x.l.slice(0,8))}</em></div>`).join('')}</div>
<div class="s3"><div><span>Найбільше</span><b>${esc(hi?shortU(hi).slice(0,10)+' '+Math.max(...bu):'—')}</b></div><div><span>Найменше</span><b>${esc(lo?shortU(lo).slice(0,10)+' '+Math.min(...bu):'—')}</b></div><div><span>Середнє</span><b>${avg}</b></div></div></div>`,
c3=`<div class="hc"><div class="hh"><span>Операційні системи</span><span class="bd">${s.t} ПК</span></div><div class="hv">${pc(s.l,s.t)}%</div><div class="hs">працюють під Linux</div>
<div class="seg"><i style="width:${pc(s.l,s.t)}%;background:#2a2a30"></i><i style="width:${pc(s.w,s.t)}%;background:#c3c3cb"></i><i style="width:${Math.max(0,100-pc(s.l,s.t)-pc(s.w,s.t))}%;background:var(--ac)"></i></div>
<div class="s3"><div><span>Linux</span><b>${s.l}</b></div><div><span>Windows</span><b>${s.w}</b></div><div><span>Невідомо</span><b>${s.u}</b></div></div></div>`;
return`<section class="hero"><div class="hl"><div class="pills">${ddown('m',ic('ov'),M.n,mi)}${ddown('g',ic('lay'),HS.g||'Усі загони',gi)}${ddown('c',ic('un'),HS.c||'Усі міста',ci,cities.length>8)}</div><div class="big" id="bigv" data-v="${val}" data-f="${M.f}">${val}${M.f}</div><div class="cap">${M.cap} · ${scope.length} ПК${HS.g?' · '+esc(HS.g):''}${HS.c?' · '+esc(HS.c):''}</div></div><div class="hcards">${c1}${c2}${c3}</div></section>`}
document.addEventListener('click',e=>{const p=e.target.closest?.('.pill'),m=e.target.closest?.('.ddm');
document.querySelectorAll('.dd.open').forEach(x=>{if(!(p&&x===p.parentElement)&&!(m&&x===m.parentElement))x.classList.remove('open')});
if(p){p.parentElement.classList.toggle('open');return}const it=e.target.closest?.('.ddm button');if(!it)return;
if(it.dataset.m)HS.m=it.dataset.m;if('g' in it.dataset){HS.g=it.dataset.g;HS.c=''}if('c' in it.dataset)HS.c=it.dataset.c;if('u' in it.dataset){F.u=it.dataset.u;F.pg=0}render()});
function reveal(){window._seen=window._seen||new Set();const io='IntersectionObserver'in window?new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('in');window._seen.add(en.target.dataset.id);io.unobserve(en.target)}}),{threshold:.06}):null;
document.querySelectorAll('.modsec .mod').forEach((e,i)=>{e.classList.add('rv');if(!io||window._seen.has(e.dataset.id)){e.classList.add('in');return}e.style.transitionDelay=Math.min(i,8)*45+'ms';io.observe(e)})}
function animBig(){const e=document.getElementById('bigv');if(!e)return;const to=+e.dataset.v,f=e.dataset.f,from=window._bv??0;window._bv=to;if(from===to)return;const t0=performance.now();
(function s(t){const p=Math.min(1,(t-t0)/900),k=1-Math.pow(1-p,3);e.textContent=Math.round(from+(to-from)*k)+f;if(p<1&&e.isConnected)requestAnimationFrame(s)})(t0)}
function afterRender(){document.body.classList.toggle('ov',tab=='ov');const st=window.Stage;
if(st&&document.body.classList.contains('has3d')){if(tab=='ov'&&window._hd){st.setData({pins:_hd.pins,pcs:_hd.pcs});st.focus(HS.c||null);st.show(true)}else st.show(false)}
if(tab=='ov'){reveal();animBig()}}
function start(){normUnits();applyPerms();if(window.Stage&&Stage.init(document.getElementById('stage'))){document.body.classList.add('has3d');Stage.onPick=n=>{HS.c=n;render()}}const lb=document.querySelector('header button[onclick="logout()"]');lb.textContent='⎋';lb.title='Вийти ('+me.u+')';if(cfg.intro!==false&&document.body.animate){document.body.classList.add('sw-pre');render();refresh().finally(()=>swarm());setTimeout(()=>{if(!window._sw)document.body.classList.remove('sw-pre')},8000)}else{render();refresh()}auto();}
if(authed()){document.body.classList.remove('lock');start()}else login(start);
