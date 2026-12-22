/* Pluss (fra v19): trygg lagring av økta, tapte økter, føring uten tidtaker, Framgang, vektforslag, pulstest og henting av logg.
   Hvert avsnitt står for seg. Kjernen (index.html) kaller topCards() på startsiden; resten kobles på her. */
"use strict";
const PL={aktiv:"oyv.aktiv.v1",venter:"oyv.venter.v1",plan:"oyv.plan.v1",kjent:"oyv.ghkjent.v1"};
const rm=k=>{try{localStorage.removeItem(k)}catch(e){}};
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const addD=(s,n)=>{const d=dParse(s);d.setDate(d.getDate()+n);return iso(d)};
const diffD=(a,b)=>Math.round((dParse(b)-dParse(a))/864e5);
const nf=n=>Math.round(n).toLocaleString("nb-NO");
const kl=t=>{const d=new Date(t);return `${pad(d.getHours())}.${pad(d.getMinutes())}`};
const dag=s=>{const l=dateLabel(s);return s===todayStr()?"i dag":s===addD(todayStr(),1)?"i morgen":`${l.wd.toLowerCase()} ${l.dm}`};
const logDay=l=>iso(new Date(l.completedAt));
const utenO=w=>{const c=Object.assign({},w);delete c._o;return c};

/* ---------- 1. Økta lagres mens den pågår ---------- */
let sistLagret=0;
function lagreAktiv(){const p=player;if(!p)return;sistLagret=Date.now();
  const o={tid:sistLagret,w:utenO(p.w),i:p.i,hr:S.hrSamples,strength:!!p.strength};
  if(p.strength)Object.assign(o,{ex:p.ex,warm:!!p.warm,brukt:Date.now()-p.started});
  else Object.assign(o,{es:p.elapsedStep,et:p.elapsedTotal,dist:p.dist,climb:p.climb||0,speed:p.speed,inc:p.inc,test:p.test||null});
  store.set(PL.aktiv,o)}
const lagreVenter=()=>{if(S.pending)store.set(PL.venter,S.pending)};
const _tickP=tickTread;tickTread=function(){_tickP.apply(this,arguments);testTikk();if(player&&Date.now()-sistLagret>5000)lagreAktiv()};
const _sTickP=sTick;sTick=function(){_sTickP.apply(this,arguments);if(player&&Date.now()-sistLagret>5000)lagreAktiv()};
const lagreNaa=()=>{if(player)lagreAktiv();lagreVenter()};
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")lagreNaa()});
window.addEventListener("pagehide",lagreNaa);
document.addEventListener("input",e=>{if(e.target&&e.target.id==="cmt"&&S.pending){S.pending.comment=e.target.value;lagreVenter()}});
document.addEventListener("click",e=>{if(S.pending&&e.target.closest&&e.target.closest("[data-rpe]"))setTimeout(lagreVenter,0)});
function gjenoppta(){const a=store.get(PL.aktiv,null);if(!a)return false;
  if(a.strength){startStrength(a.w,a.i);const p=player;p.i=a.i;p.warm=a.warm;p.ex=a.ex;p.started=Date.now()-a.brukt;S.hrSamples=a.hr||[];drawStrength()}
  else{startTread(a.w);const p=player;if(!p)return false;Object.assign(p,{i:a.i,step:p.steps[a.i],elapsedStep:a.es,elapsedTotal:a.et,dist:a.dist,climb:a.climb,speed:a.speed,inc:a.inc,test:a.test,last:performance.now()});S.hrSamples=a.hr||[];drawTread()}
  return true}
function avsluttAktiv(){const a=store.get(PL.aktiv,null);if(!a)return;const tale=S.settings.speech;S.settings.speech=false;
  try{if(gjenoppta()){if(player.strength)finishStrength();else finishTread();S.pending.completedAt=new Date(a.tid).toISOString();lagreVenter()}}finally{S.settings.speech=tale}}

/* Etter økta: puls per sone og pulskurve (maks 120 punkter) følger med i loggen */
function berik(){const l=S.pending;if(!l)return;const h=S.hrSamples||[];
  if(h.length>30){const z=[0,0,0,0,0];h.forEach(x=>z[zoneOf(x).n-1]++);l.hrZ=z.map(n=>Math.round(n/h.length*(l.durationSec||0)));
    const n=Math.min(120,Math.ceil(h.length/15)),k=h.length/n;l.hrS=Array.from({length:n},(_,i)=>{const s=h.slice(Math.floor(i*k),Math.max(Math.floor(i*k)+1,Math.floor((i+1)*k)));return Math.round(s.reduce((a,b)=>a+b,0)/s.length)})}
  rm(PL.aktiv);lagreVenter()}
const _ftP=finishTread;finishTread=function(){const t=player&&player.test;_ftP.apply(this,arguments);if(t&&t.hr.length>=600&&S.pending)S.pending.terskel=Math.round(t.hr.reduce((a,b)=>a+b,0)/t.hr.length);berik();if(S.view==="summary")render()};
const _fsP=finishStrength;finishStrength=function(){_fsP.apply(this,arguments);berik();if(S.view==="summary")render()};

/* ---------- 2. Planen: flytt, kort ned eller dropp ---------- */
const plan=()=>Object.assign({flytt:{},dropp:{},kort:{}},store.get(PL.plan,{}));
const lagrePlan=p=>{store.set(PL.plan,p);S.workouts=S.workouts.map(w=>w._o||w);setWorkouts(S.workouts,S.wVersion)};
const alleSteg=w=>totalDur(w)/60;
function kortNed(w,f){if(!w.steps)return w;w.steps=w.steps.map(s=>s.kind==="warmup"||s.kind==="cooldown"?s:Object.assign({},s,{dur:s.dur>=2700?Math.round(s.dur*f/300)*300:Math.max(60,Math.round(s.dur*f/60)*60)}));
  w.title=w.title.replace(/\d+ min/,Math.round(alleSteg(w))+" min")+" (kortet)";return w}
function medPlan(list){const p=plan();return (list||[]).map(o=>{o=o._o||o;const w=Object.assign({},o,{_o:o});
  const m=p.flytt[w.id];if(m&&m.fra===o.date){w.date=m.til;w.flyttet=o.date}
  if(p.kort[w.id]&&p.kort[w.id].fra===o.date)kortNed(w,p.kort[w.id].f);
  if(p.dropp[w.id]===o.date)w.droppet=true;
  return pulsSteg(w)})}
const _swP=setWorkouts;setWorkouts=function(l,v){_swP.call(this,medPlan(l),v)};
const _impP=importWorkouts;importWorkouts=function(){S.workouts=S.workouts.map(w=>w._o||w);const ok=_impP.apply(this,arguments);if(!ok)setWorkouts(S.workouts,S.wVersion);return ok};
const par=w=>[w,...(w.alt?S.workouts.filter(o=>o.id===w.alt):[])];
const gjort=w=>!!(S.logs[w.id]||(w.alt&&S.logs[w.alt]));
const forst=w=>!(w.alt&&S.workouts.some(o=>o.id===w.alt&&S.workouts.indexOf(o)<S.workouts.indexOf(w)));
const ekstra=w=>/-E$/.test(w.id);
function flyttTil(w,til){const p=plan();par(w).forEach(o=>{p.flytt[o.id]={fra:(o._o||o).date,til};delete p.dropp[o.id]});lagrePlan(p)}
function dropp(w){const p=plan();par(w).forEach(o=>{p.dropp[o.id]=(o._o||o).date});lagrePlan(p)}
function angre(w){const p=plan();par(w).forEach(o=>{delete p.dropp[o.id];delete p.flytt[o.id];delete p.kort[o.id]});lagrePlan(p)}
const tapte=()=>{const t=todayStr(),lo=addD(t,-7);return S.workouts.filter(w=>w.date>=lo&&w.date<t&&forst(w)&&!gjort(w)&&!w.droppet)};
/* Regler: ta igjen høyst én økt, viktigste først (langtur, motbakke, styrke, rolig løp), bare på en ledig dag, og aldri rett ved en annen hard eller lang økt. */
function forslag(ms){const t=todayStr(),rest=S.workouts.filter(w=>w.date>=t&&forst(w)&&!gjort(w)&&!w.droppet&&!ekstra(w));
  const hard=w=>w.type==="C"||w.type==="D",pri={C:3,D:2,B:1,A:0},ut={};let brukt=false;
  const loggHard=Object.values(S.logs).filter(l=>l.type==="C"||l.type==="D").map(logDay);
  const siste7=Object.values(S.logs).filter(l=>diffD(logDay(l),t)<7).length;
  ms.slice().sort((a,b)=>(pri[b.type]||0)-(pri[a.type]||0)||b.date.localeCompare(a.date)).forEach(w=>{
    if(ekstra(w)){ut[w.id]={dropp:1,hvorfor:"Ekstraøkt, kan trygt droppes"};return}
    if(brukt){ut[w.id]={dropp:1,hvorfor:"Ta igjen bare én økt, ellers blir det for tett"};return}
    const nesteSamme=rest.find(o=>o.type===w.type);
    for(let n=0;n<=3;n++){const d=addD(t,n);
      if(rest.some(o=>o.date===d)||(n===0&&Object.values(S.logs).some(l=>logDay(l)===t)))continue;
      if(hard(w)&&(rest.some(o=>hard(o)&&Math.abs(diffD(d,o.date))<=1)||loggHard.some(x=>Math.abs(diffD(x,d))<=1)))continue;
      if(nesteSamme&&diffD(d,nesteSamme.date)<3)continue;
      if(w.type==="A"&&diffD(w.date,d)>2)continue;
      const k=w.type==="C"&&!w.title.includes("(kortet)")&&(siste7<2||(nesteSamme&&diffD(d,nesteSamme.date)<7));
      ut[w.id]={til:d,kort:k?.75:0,hvorfor:k?`Kortes til ca. ${Math.round(alleSteg(kortNed(Object.assign({},w),.75)))} min, siden neste langtur er nær`:"Ledig dag med luft til neste harde økt"};brukt=true;return}
    ut[w.id]={dropp:1,hvorfor:w.type==="A"?"Rolig mengde trenger du ikke ta igjen":"Ingen ledig dag med nok luft rundt"}});
  return ut}
function brukForslag(ms){const f=forslag(ms),p=plan();ms.forEach(w=>{const x=f[w.id];par(w).forEach(o=>{const fra=(o._o||o).date;if(x.dropp)p.dropp[o.id]=fra;else{p.flytt[o.id]={fra,til:x.til};if(x.kort)p.kort[o.id]={fra,f:x.kort}}})});lagrePlan(p);toast("Planen er oppdatert. Du kan angre inne på hver økt.")}

/* Kortene øverst på startsiden */
window.topCards=function(){let h="";const a=store.get(PL.aktiv,null);
  if(S.pending)h+=`<div class="card next"><strong style="font-size:20px">Ferdig økt er ikke lagret</strong><div class="muted">${esc(S.pending.title)}</div><button class="btn primary wide" id="plpend">Se og lagre økta</button></div>`;
  if(a&&!player){const min=Math.round((a.strength?a.brukt/1000:a.et)/60);
    h+=`<div class="card next"><strong style="font-size:20px">Økta ble avbrutt</strong><div class="muted">${esc(a.w.title)} · ${min} min gjort · sist lagret ${dag(iso(new Date(a.tid)))} kl. ${kl(a.tid)}</div>
    <button class="btn primary wide" id="plgo">Fortsett der du slapp</button><button class="btn wide" id="plend">Avslutt og lagre det som er gjort</button><button class="btn wide" id="pldel">Forkast</button></div>`}
  const ms=tapte();if(ms.length){const f=forslag(ms);
    h+=`<div class="card"><strong style="font-size:20px">${ms.length===1?"Én økt er":ms.length+" økter er"} ikke gjort</strong><div class="list">`+ms.map(w=>{const x=f[w.id];
      return `<button class="step" data-open="${esc(w.id)}"><span class="bar" style="background:${x.dropp?"var(--rest)":"var(--accent)"}"></span><div><strong>${esc(w.title)}</strong><div class="muted" style="font-size:14px">${dateLabel(w.date).wd} ${dateLabel(w.date).dm} → <b style="color:var(--text)">${x.dropp?"dropp":"ta den "+dag(x.til)}</b>. ${esc(x.hvorfor)}</div></div><span class="muted" style="font-size:22px">›</span></button>`}).join("")+
    `</div><button class="btn primary wide" id="plplan">Bruk forslaget</button><div class="muted" style="font-size:14px">Har du gjort en av dem, eller vil du velge selv? Trykk på økta.</div></div>`}
  return h};
const _rhP=renderHome;renderHome=function(){_rhP.apply(this,arguments);const on=(id,f)=>{const b=$("#"+id);if(b)b.onclick=f};
  on("plpend",()=>{S.view="summary";render()});on("plgo",()=>{audio();gjenoppta()});on("plend",avsluttAktiv);
  on("pldel",()=>showConfirm("Forkaste økta?","Det som er gjort, blir borte.",()=>{rm(PL.aktiv);render()}));
  on("plplan",()=>{brukForslag(tapte());render();window.scrollTo(0,0)});
  on("progbtn",()=>{S.view="progress";render();window.scrollTo(0,0)});on("manbtn",()=>forManuelt(null))};
const _rP=render;render=function(){if(S.view==="progress")return renderProgress();const r=_rP.apply(this,arguments);if(!S.pending)rm(PL.venter);return r};

/* ---------- 3. Føre en økt uten tidtaker, og valg på hver økt ---------- */
function forManuelt(w){const d=document.createElement("div");d.className="rest";d.style.cssText="justify-content:flex-start;overflow-y:auto;z-index:30;background:var(--bg)";
  const t=todayStr(),dt=w&&w.date<t?w.date:t,felt=(id,l,v,m)=>`<div class="field"><label for="${id}">${l}</label><input id="${id}" inputmode="${m||"decimal"}" value="${v??""}"></div>`;
  const kj=["Løp","Gange","Terrengtur","Langrenn","Sykkel","Annet"],std=w&&w.type==="C"?"Terrengtur":"Løp";
  d.innerHTML=`<div class="wrap" style="width:100%;padding:0"><h1>${w?"Marker som gjort":"Logg en annen økt"}</h1><div class="muted">${w?esc(w.title):"For økter ute, på ski eller uten appen."}</div>
  <div class="field"><label for="md">Dato</label><input id="md" type="date" max="${t}" value="${dt}"></div>
  ${w&&w.type==="B"?"":`<div class="field"><label for="mk">Aktivitet</label><select id="mk" class="btn" style="width:100%">${kj.map(k=>`<option ${k===std?"selected":""}>${k}</option>`).join("")}</select></div>`}
  <div class="tiles">${felt("mm","Minutter",w?(w.type==="B"?60:Math.round(alleSteg(w))):"","numeric")}${w&&w.type==="B"?"":felt("mx","Km")+felt("mh","Høydemeter","","numeric")}${felt("mp","Snittpuls","","numeric")}</div>
  <div class="muted" style="font-size:14px">Bare minutter må fylles ut.</div>
  <button class="btn primary big wide" id="mok">Videre</button><button class="btn wide" id="mno">Avbryt</button></div>`;
  document.body.appendChild(d);const n=id=>{const e=d.querySelector("#"+id);const v=e?parseFloat(e.value.replace(",",".")):NaN;return isNaN(v)?null:v};
  d.querySelector("#mno").onclick=()=>d.remove();
  d.querySelector("#mok").onclick=()=>{const min=n("mm"),dato=d.querySelector("#md").value||t;if(!min||min<1||min>1440){toast("Fyll inn hvor mange minutter økta varte.");return}if(dato>t){toast("Datoen kan ikke være fram i tid.");return}
    const k=d.querySelector("#mk"),når=dato===t?new Date():new Date(dParse(dato).getTime()+12*36e5);
    S.pending={id:w?w.id:"X-"+Date.now(),type:w?w.type:"X",title:w?w.title:k.value,date:dato,completedAt:når.toISOString(),durationSec:Math.round(min*60),distanceKm:n("mx"),climbM:n("mh"),hrAvg:n("mp"),hrMax:null,completed:true,manual:true};
    if(k)S.pending.aktivitet=k.value;lagreVenter();d.remove();S.view="summary";render();window.scrollTo(0,0)}}
const _rdP=renderDetail;renderDetail=function(){_rdP.apply(this,arguments);const w=S.cur,st=$("#start");if(w&&w.test)app.querySelectorAll(".banner").forEach(b=>{if(/Garmin-økta/.test(b.textContent))b.textContent="Start gjerne en løpeøkt på klokka samtidig."});
  if(!w||w.free||w.test||S.view!=="detail"||!st)return;
  const p=w.alt?S.workouts.find(o=>o.id===w.alt):null,endret=w.flyttet||w.droppet||/\(kortet\)$/.test(w.title);
  st.insertAdjacentHTML("afterend",`${gjort(w)?"":`<button class="btn wide" id="pldone">Marker som gjort uten tidtaker</button>`}${p?`<button class="btn wide" data-alt="1">Alternativ: ${esc(p.title)}</button>`:""}
  ${gjort(w)?"":`<div class="card"><strong>Passer ikke dagen?</strong>${w.flyttet?`<div class="muted" style="font-size:14px">Flyttet fra ${dag(w.flyttet)}.</div>`:""}${w.droppet?`<div class="muted" style="font-size:14px">Økta er droppet.</div>`:""}
  <div class="field"><label for="pldato">Flytt til</label><input id="pldato" type="date" min="${todayStr()}" value="${w.date>=todayStr()?w.date:todayStr()}"></div>
  <div class="row"><button class="btn" style="flex:1" id="plmove">Flytt</button>${w.droppet?"":`<button class="btn" style="flex:1" id="pldrop">Dropp</button>`}</div>${endret?`<button class="btn wide" id="plangre">Angre endringen</button>`:""}</div>`}`);
  const on=(id,f)=>{const b=$("#"+id);if(b)b.onclick=f},hjem=m=>{toast(m);S.view="home";render();window.scrollTo(0,0)};
  on("pldone",()=>forManuelt(w));on("plmove",()=>{const v=$("#pldato").value;if(!v||v<todayStr()){toast("Velg en dato fra og med i dag.");return}flyttTil(w,v);hjem("Økta er flyttet til "+dag(v)+".")});
  on("pldrop",()=>{dropp(w);hjem("Økta er droppet.")});on("plangre",()=>{angre(w);hjem("Endringen er angret.")});
  const al=app.querySelector("[data-alt]");if(al)al.onclick=()=>{S.cur=p;render();window.scrollTo(0,0)}};

/* ---------- 4. Vektforslag ut fra Lett/Passe/Tungt ---------- */
const HJELP=["chin","dip"],TRINN={legpress:10,mrow:7,legcurl:7,legext:7,chin:7,dip:7};if(EX.stepup)EX.stepup.maksKg=10;
function vektHist(k){return Object.values(S.logs).filter(l=>l.strength).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt))).map(l=>{const e=l.strength.find(x=>x.ex===k);if(!e)return null;
  const s=e.sets.filter(q=>q.done&&q.kg);if(!s.length||((EX[k]||{}).db&&e.plan==null))return null;const v=s.map(q=>+q.kg);return {t:l.completedAt,kg:HJELP.includes(k)?Math.min(...v):Math.max(...v),feel:e.feel,alle:e.sets.every(q=>q.done),reps:Math.min(...s.map(q=>q.reps||0))}}).filter(Boolean)}
lastKg=k=>{const h=vektHist(k)[0];return h?h.kg:""};
function vektForslag(k){const h=vektHist(k),a=h[0],b=h[1];if(!a)return null;const x=EX[k]||{},opp=HJELP.includes(k)?-1:1,tr=TRINN[k]||(x.db?2:5);const nb1=nb(a.kg);
  if(a.feel==="lett"||(a.feel==="passe"&&b&&b.feel==="passe"&&b.kg===a.kg)){const hv=a.feel==="lett"?`Lett sist på ${nb1} kg`:`Passe to ganger på ${nb1} kg`;
    if(x.maksKg&&a.kg>=x.maksKg)return {kg:a.kg,hvorfor:`${hv}. Tyngre manualer finnes ikke, så ta 2 reps mer`,merReps:true};
    return {kg:Math.max(0,a.kg+opp*tr),hvorfor:hv}}
  if(a.feel==="tungt"&&(!a.alle||(b&&b.feel==="tungt"&&b.kg===a.kg)))return {kg:Math.max(0,a.kg-opp*tr),hvorfor:a.alle?`Tungt to ganger på ${nb1} kg`:`Tungt sist, og ikke alle sett på ${nb1} kg`};
  return {kg:a.kg,hvorfor:a.feel?`${a.feel[0].toUpperCase()+a.feel.slice(1)} sist på ${nb1} kg`:`Sist brukt`}}
const _ssP=startStrength;startStrength=function(){_ssP.apply(this,arguments);const p=player;if(!p||!p.strength)return;p.ex.forEach(e=>{if(e.plan!=null||(EX[e.ex]||{}).bw)return;const f=vektForslag(e.ex);if(f)e.sets.forEach(s=>{if(!s.done)s.kg=f.kg})});drawStrength()};
const _dsP=drawStrength;drawStrength=function(){_dsP.apply(this,arguments);const p=player;if(!p||!p.strength||p.i<0)return;const e=p.ex[p.i],x=EX[e.ex]||{},sets=app.querySelector(".sets");if(!sets||x.bw)return;const f=vektForslag(e.ex);if(!f)return;
  const ny=e.plan==null||f.kg!==e.plan||f.merReps;if(!ny)return;
  sets.insertAdjacentHTML("beforebegin",`<div class="restinfo"><div><b>Appen foreslår ${nb(f.kg)} kg${x.db?" per hånd":HJELP.includes(e.ex)?" hjelp":""}.</b> ${esc(f.hvorfor)}.${e.plan!=null&&f.kg!==e.plan?` Planen sier ${nb(e.plan)} kg.`:""}</div>${e.sets.some(s=>!s.done&&+s.kg!==f.kg)?`<button class="btn" id="plkg" style="min-height:44px">Bruk ${nb(f.kg)} kg</button>`:""}</div>`);
  const b=$("#plkg");if(b)b.onclick=()=>{e.sets.forEach(s=>{if(!s.done)s.kg=f.kg});drawStrength()}};

/* ---------- 5. Pulssoner og pulstest ---------- */
const STDSONE=[118,147,162,177];
const soner=()=>Array.isArray(S.settings.soner)&&S.settings.soner.length===4?S.settings.soner:STDSONE;
function brukSoner(){const g=soner();ZONES.forEach((z,i)=>{z.min=i?g[i-1]+1:0;z.max=i<4?g[i]:250})}
/* Pulsmålene i øktene er skrevet for standardsonene og følger med når sonene endres */
function mapPuls(v){const g=soner();if(v==null||g===STDSONE)return v;const a=[0,...STDSONE],b=[0,...g];for(let i=1;i<5;i++)if(v<=a[i])return Math.round(b[i-1]+(v-a[i-1])*(b[i]-b[i-1])/(a[i]-a[i-1]));return v-177+g[3]}
function pulsSteg(w){if(soner()===STDSONE||!w.steps)return w;const tx=s=>s&&s.replace(/(puls\D{0,25})(1\d\d)/gi,(m,a,n)=>a+mapPuls(+n));w.steps=w.steps.map(s=>Object.assign({},s,{hrMin:mapPuls(s.hrMin),hrMax:mapPuls(s.hrMax),note:tx(s.note)}));w.note=tx(w.note);return w}
/* Samme inndeling som i planen, bare skalert: terskelpulsen legges midt i sone 4 (170 i standardsonene) */
const fraTerskel=t=>STDSONE.map(v=>Math.round(v*t/170));
const soneTekst=g=>`Sone 1 til ${g[0]} · sone 2 ${g[0]+1}–${g[1]} · sone 3 ${g[1]+1}–${g[2]} · sone 4 ${g[2]+1}–${g[3]} · sone 5 fra ${g[3]+1}`;
const settSoner=g=>{if(g)S.settings.soner=g;else delete S.settings.soner;saveSettings();brukSoner();lagrePlan(plan())};
const testOkt=()=>({id:"X-"+Date.now(),date:todayStr(),type:"X",title:"Pulstest 50 min",test:true,free:false,note:"Løp så hardt du klarer å holde jevnt i 30 minutter. Snittpulsen de siste 20 minuttene er terskelpulsen din. Ha pulsbeltet på. Ta testen uthvilt og frisk, og minst to dager etter forrige harde økt. Stopp ved brystsmerter, svimmelhet eller uvanlig tung pust.",
  steps:[{kind:"warmup",label:"Oppvarming",dur:900,incline:1,speed:6.5,note:"Gange, så rolig jogg."},{kind:"hard",label:"Test",dur:1800,incline:1,speed:9,note:"Hardt og jevnt. Juster farten med + og −, så du akkurat holder i 30 minutter."},{kind:"cooldown",label:"Nedvarming",dur:300,incline:1,speed:4.5}]});
function testTikk(){const p=player;if(!p||!p.w||!p.w.test||p.paused||p.i!==1||p.elapsedStep<600||S.hr==null)return;p.test=p.test||{hr:[],sek:-1};const s=Math.floor(p.elapsedStep);if(s!==p.test.sek){p.test.sek=s;p.test.hr.push(S.hr)}}
const _rsP=renderSettings;renderSettings=function(){_rsP.apply(this,arguments);const w=app.querySelector(".wrap"),g=soner();if(!w)return;
  w.insertAdjacentHTML("beforeend",`<div class="card"><h2>Pulssoner</h2><div class="muted">${soneTekst(g)}${g===STDSONE?". Dette er sonene planen er laget med.":""}</div>
  <div class="field"><label for="plt">Terskelpuls, hvis du vet den</label><input id="plt" inputmode="numeric" placeholder="f.eks. 165"></div>
  <button class="btn" id="pltb">Regn ut soner</button><button class="btn" id="pltest">Se pulstesten (50 min)</button>${g===STDSONE?"":`<button class="btn" id="pltstd">Tilbake til standardsonene</button>`}</div>`);
  $("#pltb").onclick=()=>{const t=parseInt($("#plt").value,10);if(!(t>=120&&t<=205)){toast("Skriv inn en terskelpuls mellom 120 og 205.");return}settSoner(fraTerskel(t));toast("Nye soner er tatt i bruk.");render()};
  $("#pltest").onclick=()=>{S.cur=testOkt();S.view="detail";render();window.scrollTo(0,0)};
  const s=$("#pltstd");if(s)s.onclick=()=>{settSoner(null);render()};
  const c=typeof ghCfg==="function"?ghCfg():{},gc=$("#ghst");if(c.token&&gc){gc.insertAdjacentHTML("beforebegin",`<button class="btn" id="plhent">Hent økter fra Strava og logg</button>`);$("#plhent").onclick=async()=>{const n=await hentLogg();toast(n==null?"Fikk ikke hentet nå. Sjekk nettet.":n?`${n} ${n===1?"økt":"økter"} hentet.`:"Ingen nye økter.")}}};
const _rsumP=renderSummary;renderSummary=function(){_rsumP.apply(this,arguments);const l=S.pending,sv=$("#save");if(!l||!sv)return;
  if(l.terskel){const g=fraTerskel(l.terskel);sv.insertAdjacentHTML("beforebegin",`<div class="card next"><strong>Terskelpuls ca. ${l.terskel}</strong><div class="muted">${soneTekst(g)}</div><button class="btn" id="plsone">Bruk disse sonene</button></div>`);$("#plsone").onclick=()=>{settSoner(g);toast("Nye soner er tatt i bruk.");$("#plsone").disabled=true}}
  const f=sv.onclick;sv.onclick=()=>{const id=l.id;f();if(S.logs[id]&&!S.pending)rm(PL.venter)}};

/* ---------- 6. Framgang ---------- */
const mandag=s=>addD(s,-((dParse(s).getDay()+6)%7));
function stolper(d,navn){const W=340,H=130,b=22,mx=Math.max(...d.map(x=>x.v),1),bw=W/d.length,yy=v=>H-(H-24)*v/mx,topp=d.reduce((m,x,i)=>x.v>d[m].v?i:m,0);
  return `<svg class="plg" viewBox="0 0 ${W} ${H+22}" role="img" aria-label="${esc(navn)}">${d.map((x,i)=>{const cx=bw*i+bw/2,y=yy(x.v),h=H-y,w=Math.min(b,bw-6),r=Math.min(4,h);
    return `<g data-tip="${esc(x.tip)}"><rect x="${bw*i}" y="0" width="${bw}" height="${H+22}" fill="transparent"/>${x.v?`<path d="M${cx-w/2} ${H}V${y+r}q0 ${-r} ${r} ${-r}H${cx+w/2-r}q${r} 0 ${r} ${r}V${H}Z" fill="var(--z2)"/>`:""}${x.v&&(i===topp||i===d.length-1)?`<text x="${cx}" y="${y-6}" text-anchor="middle" fill="var(--text)" font-size="13">${nf(x.v)}</text>`:""}<text x="${cx}" y="${H+16}" text-anchor="middle" fill="var(--muted)" font-size="12">${esc(x.l)}</text></g>`}).join("")}<line x1="0" y1="${H}" x2="${W}" y2="${H}" stroke="var(--line)"/></svg>`}
function linje(d,navn,vis){const W=340,H=120,v=d.map(x=>x.v),lo=Math.min(...v),hi=Math.max(...v),sp=(hi-lo)||.1,x=i=>d.length<2?W/2:24+(W-48)*i/(d.length-1),y=q=>H-14-(H-44)*(q-lo)/sp;
  return `<svg class="plg" viewBox="0 0 ${W} ${H+22}" role="img" aria-label="${esc(navn)}"><polyline points="${d.map((q,i)=>x(i)+","+y(q.v)).join(" ")}" fill="none" stroke="var(--z2)" stroke-width="2"/>${d.map((q,i)=>`<g data-tip="${esc(q.tip)}"><circle cx="${x(i)}" cy="${y(q.v)}" r="20" fill="transparent"/><circle cx="${x(i)}" cy="${y(q.v)}" r="5" fill="var(--z2)" stroke="var(--surface)" stroke-width="2"/>${i===0||i===d.length-1?`<text x="${x(i)}" y="${y(q.v)-12}" text-anchor="middle" fill="var(--text)" font-size="13">${vis(q.v)}</text>`:""}${i===0||i===d.length-1?`<text x="${x(i)}" y="${H+16}" text-anchor="middle" fill="var(--muted)" font-size="12">${esc(q.l)}</text>`:""}</g>`).join("")}</svg>`}
const tabell=(h,r)=>`<details><summary class="muted">Vis tallene</summary><table class="plt"><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr>${r.map(q=>`<tr>${q.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</table></details>`;
function renderProgress(){const logs=Object.values(S.logs).filter(l=>l.completedAt).sort((a,b)=>a.completedAt.localeCompare(b.completedAt)),t=todayStr(),k=[];
  const dm=l=>dateLabel(logDay(l)).dm;
  /* Rolig løp */
  const A=logs.filter(l=>l.type==="A"&&l.hrAvg&&l.distanceKm&&l.durationSec),fart=l=>l.distanceKm/l.durationSec*3600,mps=l=>l.distanceKm*1000/(l.hrAvg*l.durationSec/60);
  if(A.length){const s=A[A.length-1],f=A.slice(0,-1).find(l=>Math.abs(l.durationSec/s.durationSec-1)<.05&&Math.abs(fart(l)/fart(s)-1)<.03);let tx="Når du har løpt samme rolige økt to ganger, sammenlignes pulsen her.";
    if(f){const d=s.hrAvg-f.hrAvg;tx=`Samme økt, ${km(s.distanceKm)} km på ${fmtMin(s.durationSec)}: snittpuls <b>${f.hrAvg}</b> den ${dm(f)} og <b>${s.hrAvg}</b> den ${dm(s)}. ${d<=-2?`${-d} slag lavere, et godt tegn.`:d>=2?`${d} slag høyere. Dagsform og varme kan forklare det.`:"Omtrent likt."}`}
    k.push(`<div class="card"><h2>Rolig løp</h2><div>${tx}</div>${A.length>1?`<div class="muted" style="font-size:14px">Meter per hjerteslag. Høyere er bedre.</div>${linje(A.slice(-12).map(l=>({v:mps(l),l:dm(l),tip:`${dm(l)}: ${nb(mps(l).toFixed(2))} m per slag · puls ${l.hrAvg} · ${nb(fart(l).toFixed(1))} km/t`})),"Meter per hjerteslag på rolig løp",v=>nb(v.toFixed(2)))}<div class="muted plcap">Trykk på et punkt for detaljer.</div>${tabell(["Dato","Puls","Km/t","M/slag"],A.map(l=>[dm(l),l.hrAvg,nb(fart(l).toFixed(1)),nb(mps(l).toFixed(2))]))}`:""}</div>`)}
  /* Høydemeter */
  const uker=Array.from({length:8},(_,i)=>addD(mandag(t),-7*(7-i))),hm=uker.map(u=>logs.filter(l=>mandag(logDay(l))===u).reduce((a,l)=>a+(l.climbM||0),0)),tot=logs.reduce((a,l)=>a+(l.climbM||0),0);
  if(tot)k.push(`<div class="card"><h2>Høydemeter</h2><div><b>${nf(tot)} m</b> logget til sammen. Hornindal Rundt har ca. 5 600 på én dag. Beste uke er ${nf(Math.max(...hm))} m.</div>${stolper(uker.map((u,i)=>({v:hm[i],l:dateLabel(u).dm.replace(". ","."),tip:`Uka fra ${dateLabel(u).dm}: ${nf(hm[i])} m`})),"Høydemeter per uke")}<div class="muted plcap">Per uke, fra mandag. Trykk på en stolpe for tallet.</div>${tabell(["Uke fra","Høydemeter"],uker.map((u,i)=>[dateLabel(u).dm,nf(hm[i])]))}</div>`);
  /* Gjennomføring */
  const fra=addD(t,-28),pl=S.workouts.filter(w=>(w._o||w).date>=fra&&(w._o||w).date<t&&forst(w)&&!ekstra(w)),gj=pl.filter(gjort).length;
  if(logs.length&&pl.length){const mål=[["C","Langtur"],["D","Motbakke"],["B","Styrke"],["A","Rolig løp"]].map(([q,n])=>{const x=pl.filter(w=>w.type===q);return x.length?`${n} ${x.filter(gjort).length} av ${x.length}`:""}).filter(Boolean);
    k.push(`<div class="card"><h2>Gjennomføring</h2><div><b>${gj} av ${pl.length}</b> planlagte økter siste fire uker.</div><div class="plm"><i style="width:${gj/pl.length*100}%"></i></div><div class="muted" style="font-size:14px">${mål.join(" · ")}</div></div>`)}
  /* Styrke */
  const øv=[...new Set(logs.flatMap(l=>(l.strength||[]).map(e=>e.ex)))].map(q=>[q,vektHist(q)]).filter(q=>q[1].length&&!(EX[q[0]]||{}).bw);
  if(øv.length)k.push(`<div class="card"><h2>Styrke</h2><table class="plt"><tr><th>Øvelse</th><th>Først</th><th>Sist</th><th>Neste</th></tr>${øv.map(([q,h])=>{const f=h[h.length-1],s=h[0],n=vektForslag(q),d=(s.kg-f.kg)*(HJELP.includes(q)?-1:1);return `<tr><td>${esc(((EX[q]||{}).name||q).replace(/ \(.*/,""))}</td><td>${nb(f.kg)}</td><td>${nb(s.kg)}${d>0?' <span style="color:var(--ok)">▲</span>':d<0?' <span class="muted">▼</span>':""}</td><td>${n?nb(n.kg)+(n.merReps?" +2 reps":""):"–"}</td></tr>`}).join("")}</table><div class="muted" style="font-size:14px">Kilo. For assisted chin og dip er tallet hjelpevekt, så lavere er bedre. ▲ betyr framgang.</div></div>`);
  /* Soner */
  const Z=logs.filter(l=>l.hrZ&&diffD(logDay(l),t)<28);if(Z.length){const s=[0,1,2,3,4].map(i=>Z.reduce((a,l)=>a+l.hrZ[i],0)),su=s.reduce((a,b)=>a+b,0)||1;k.push(`<div class="card"><h2>Tid i pulssoner</h2><table class="plt">${s.map((v,i)=>`<tr><td><span class="dot" style="display:inline-block;color:var(${ZONES[i].c})"></span> ${ZONES[i].l}</td><td>${fmtMin(v)}</td><td>${Math.round(v/su*100)} %</td></tr>`).join("")}</table><div class="muted" style="font-size:14px">Siste fire uker, ${Z.length} ${Z.length===1?"økt":"økter"} med puls.</div></div>`)}
  app.innerHTML=`<div class="wrap"><button class="btn" id="back" style="align-self:flex-start">‹ Tilbake</button><h1>Framgang</h1>${k.join("")||`<div class="banner">Framgangen vises når du har logget noen økter.</div>`}</div>`;bindCommon();
  app.querySelectorAll("[data-tip]").forEach(g=>g.addEventListener("click",()=>{const c=g.closest(".card").querySelector(".plcap");if(c){c.textContent=g.dataset.tip;c.style.color="var(--text)"}}))}
(()=>{const s=document.createElement("style");s.textContent=`.plg{width:100%;height:auto;display:block;font-family:var(--font-body)}.plg [data-tip]{cursor:pointer}.plt{width:100%;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums}.plt th{color:var(--muted);font-weight:600;font-size:13px}.plt th,.plt td{padding:7px 4px;border-bottom:1px solid var(--line);text-align:right}.plt th:first-child,.plt td:first-child{text-align:left}.plcap{font-size:14px;min-height:20px}.plm{height:10px;border-radius:5px;background:var(--surface-2);overflow:hidden}.plm i{display:block;height:100%;background:var(--z2);border-radius:5px}details summary{font-size:14px;padding:8px 0;cursor:pointer}.item.dropped{opacity:.5}.item.dropped strong{text-decoration:line-through}`;document.head.appendChild(s)})();

/* ---------- 7. Hent økter fra den private loggen (Strava-økter legges dit av Claude) ---------- */
let henter=false;
async function hentLogg(){const c=typeof ghCfg==="function"?ghCfg():{};if(!c.token||!c.repo||henter)return null;henter=true;
  const u=`https://api.github.com/repos/${c.repo}/contents/logs`,H=a=>({headers:{"Authorization":"Bearer "+c.token,"Accept":a},cache:"no-store"});
  try{const r=await fetch(u,H("application/vnd.github+json"));if(!r.ok)return null;const kjent=new Set(store.get(PL.kjent,[])),fil=(await r.json()).filter(f=>/\.json$/.test(f.name)&&!kjent.has(f.name));let n=0;
    for(const f of fil){const id=f.name.replace(/^[^_]*_/,"").replace(/\.json$/,"");if(!S.logs[id]){const q=await fetch(`${u}/${encodeURIComponent(f.name)}`,H("application/vnd.github.raw+json"));if(!q.ok)continue;let l;try{l=await q.json()}catch(e){continue}
        if(l&&l.completedAt&&l.type){const nid=l.id||id;delete l.id;if(!S.logs[nid]){S.logs[nid]=l;n++}}}kjent.add(f.name)}
    if(n)store.set(LS.logs,S.logs);store.set(PL.kjent,[...kjent]);if(n&&!player&&!S.pending&&S.view!=="settings")render();return n}
  catch(e){return null}finally{henter=false}}
const autoHent=async()=>{if(player)return;const n=await hentLogg();if(n)toast(`${n} ${n===1?"økt":"økter"} hentet fra loggen.`)};
setTimeout(autoHent,4000);let sistHentet=Date.now();
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-sistHentet>15*60e3){sistHentet=Date.now();autoHent()}});

/* ---------- 8. Øvelsesbilder uten nett ---------- */
setTimeout(()=>{if(player||!navigator.serviceWorker||!navigator.serviceWorker.controller)return;const t=todayStr(),k=new Set();S.workouts.filter(w=>w.date>=t).forEach(w=>[...(w.exercises||[]),...(w.steps||[])].forEach(e=>{if(e.ex&&EX[e.ex]&&EX[e.ex].img)k.add(EX[e.ex].img)}));
  (async()=>{for(const i of k)for(const n of [0,1])try{await fetch(`${IMG_BASE+i}/${n}.jpg`)}catch(e){return}})()},8000);

/* ---------- Oppstart ---------- */
brukSoner();S.workouts=S.workouts.map(w=>w._o||w);setWorkouts(S.workouts,S.wVersion);
if(!S.pending){const v=store.get(PL.venter,null);if(v&&v.id&&!player){S.pending=v;S.view="summary"}}
if(!player)render();

/* ---------- Flytting til den nye appen (privat, egen APK) ---------- */
(()=>{
const PRE=LS.logs.split(".")[0]+".",REN=PRE==="ren.";
const alt=()=>{const d={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(PRE))d[k]=localStorage.getItem(k)}return "TRENINGSFLYTTING\n"+JSON.stringify(d)};
const _h=renderHome;renderHome=function(){_h.apply(this,arguments);const w=app.querySelector(".wrap");if(!w)return;const f=w.querySelector(".card,.banner");
  const h=`<div class="card"><strong style="font-size:20px">Appen flytter</strong><div class="muted">Installer den nye appen${REN?". Øyvind har fila":" fra det private repoet"}. Trykk så «Kopier alt» her og lim inn i den nye appen.${REN?"":" Teksten inneholder nøkkelen din, så ikke lim den inn andre steder."}</div>${REN?"":`<a class="btn wide" href="https://github.com/isfjording/trening-logg/releases/tag/app-latest" target="_blank" rel="noopener">Hent den nye appen</a>`}<button class="btn primary wide" id="flkop">Kopier alt</button><textarea id="fltxt" class="hidden" rows="3" style="width:100%" readonly></textarea></div>`;
  if(f)f.insertAdjacentHTML("beforebegin",h);else w.insertAdjacentHTML("beforeend",h);
  $("#flkop").onclick=async()=>{const t=alt();if(await copy(t))toast("Kopiert. Lim det inn i den nye appen.");else{const a=$("#fltxt");a.value=t;a.classList.remove("hidden");a.select();toast("Merk teksten og kopier den selv.")}}};
if(!player)render();
})();
