/* Utvidelser: egen mølleøkt med startside, flytting av logg, Android-appen (Netflix-modus, pulsfelt, puls, tale) */
(()=>{
const AB=window.AndroidBridge||null;
window.NATIVE=!!AB;
const APK="https://github.com/isfjording/trening/releases/download/app-latest/trening.apk";
const APPS=[["com.netflix.mediaclient","Netflix"],["no.nrk.tv","NRK TV"],["no.tv2.sumo","TV 2 Play"],["com.google.android.youtube","YouTube"],["com.disney.disneyplus","Disney+"],["com.wbd.stream","Max"],["com.viaplay.android","Viaplay"]];
const info=()=>{try{return JSON.parse(AB.info())}catch(e){return {}}};
const appName=p=>(APPS.find(a=>a[0]===p)||[0,"strømmeappen"])[1];

/* ---------- Egen mølleøkt: åpnes med startside ---------- */
const freeW=()=>({id:"X-"+Date.now(),date:todayStr(),type:"X",title:"Egen økt på mølla",free:true,steps:[{kind:"run",label:"Egen økt",dur:4*3600,incline:1,speed:8}]});
const _rh=renderHome;
renderHome=function(){_rh.apply(this,arguments);const fb=$("#freebtn");if(fb)fb.onclick=()=>{S.cur=freeW();S.view="detail";render();window.scrollTo(0,0)}};

function relabelTv(){
  const l=app.querySelector('label[for="t-tv"]');if(!l)return;
  if(AB){l.querySelector("strong").textContent="Netflix-modus";l.querySelector(".muted").textContent="Netflix eller en annen strømmeapp spiller når skjermen dempes, med puls og tid i et lite felt. Den pauses og appen vises 10 sek før hvert stegbytte"}
  const i=$("#t-tv");if(i)i.addEventListener("change",()=>{if(S.view==="detail"&&!player)render()});
}
const _rd=renderDetail;
renderDetail=function(){
  _rd.apply(this,arguments);
  const w=S.cur;if(!w||S.view!=="detail")return;
  if(w.free){
    const st=app.querySelector(".steps");if(st)st.outerHTML=`<div class="banner">Tida teller oppover til du avslutter. Juster farten med + og − underveis. Økta logges som «Egen økt».</div>`;
    app.querySelectorAll(".wrap>.muted").forEach(m=>{if(/Totalt/.test(m.textContent))m.remove()});
    app.querySelectorAll(".wrap>.banner").forEach(b=>{if(/Trykk start på klokka/.test(b.textContent))b.textContent="Trykk start på klokka samtidig («Tredemølle»)."});
    const s=$("#start");if(s)s.textContent="Start økta";
  }
  relabelTv();
  if(AB&&w.type!=="B"&&S.settings.tvMode)tvCard();
};
function tvCard(){
  const card=app.querySelector(".wrap>.card");if(!card)return;
  const I=info();const apps=APPS.filter(a=>I.apps&&I.apps[a[0]]);
  if(!apps.some(a=>a[0]===S.settings.tvApp)&&apps.length){S.settings.tvApp=apps[0][0];saveSettings()}
  const nm=appName(S.settings.tvApp);
  let h=`<div class="card" id="tvcard"><strong>Netflix-modus</strong>`;
  if(!I.overlay)h+=`<div class="banner" style="color:var(--z4)">Gi appen lov til å vises over andre apper, ellers vises ikke pulsfeltet over ${esc(nm)}.</div><button class="btn primary" id="permov">Tillat visning over andre apper</button>`;
  if(!I.media)h+=`<div class="muted" style="font-size:14px">Anbefalt: gi appen varseltilgang, så pauser og starter den ${esc(nm)} mer pålitelig.</div><button class="btn" id="permmd">Gi tilgang til avspillingsstyring</button>`;
  if(apps.length){
    h+=(apps.length>1?`<label class="muted" for="tvapp" style="font-size:14px">Strømmeapp</label><select id="tvapp" class="btn">${apps.map(a=>`<option value="${a[0]}" ${a[0]===S.settings.tvApp?"selected":""}>${a[1]}</option>`).join("")}</select>`:"")
      +`<button class="btn wide" id="tvopen">Åpne ${esc(nm)} og velg hva du vil se</button><div class="muted" style="font-size:14px">Start filmen eller episoden. Når den har spilt i noen sekunder, pauses den og du kommer tilbake hit av deg selv. Forhåndsvisninger i menyen teller ikke, så du kan bla i ro. Kommer du ikke tilbake, trykk «Tilbake til økta». Start så økta – når skjermen dempes etter 15 sek, fortsetter ${esc(nm)} med pulsstripen til høyre.</div>`;
  }else h+=`<div class="banner">Fant ingen strømmeapp (Netflix, NRK TV, YouTube …) på telefonen.</div>`;
  card.insertAdjacentHTML("afterend",h+`</div>`);
  const b1=$("#permov");if(b1)b1.onclick=()=>AB.requestOverlay();
  const b2=$("#permmd");if(b2)b2.onclick=()=>AB.requestMedia();
  const sel=$("#tvapp");if(sel)sel.onchange=()=>{S.settings.tvApp=sel.value;saveSettings();render()};
  const op=$("#tvopen");if(op)op.onclick=()=>AB.openApp(S.settings.tvApp);
}

/* ---------- Innstillinger: flytte loggen, lenke til Android-appen ---------- */
function importLogs(t){
  try{const arr=JSON.parse(t.slice(t.indexOf("\n")+1));let n=0;
    arr.forEach(o=>{if(o&&o.id&&!S.logs[o.id]){const l=Object.assign({},o);delete l.id;S.logs[o.id]=l;n++}});
    store.set(LS.logs,S.logs);toast(n+" økter er lagt inn i loggen.");return true}
  catch(e){toast("Fant ingen logg i teksten.");return false}
}
const _rs=renderSettings;
renderSettings=function(){
  _rs.apply(this,arguments);relabelTv();
  const imp=$("#imp");if(imp)imp.insertAdjacentHTML("beforebegin",`<div class="muted" style="font-size:14px">Du kan også lime inn en TRENINGSLOGG (fra «Kopier loggen») for å flytte loggen mellom nettleseren og appen.</div>`);
  const b=$("#impbtn");if(b)b.onclick=()=>{const v=$("#imp").value.trim();if(/^TRENINGSLOGG/.test(v)){if(importLogs(v)){S.view="home";render()}}else if(importWorkouts(v)){S.view="home";render()}};
  const c=[...app.querySelectorAll(".card")].find(x=>/Bluetooth og skjerm/.test(x.textContent));
  if(c){if(AB){const I=info();c.querySelector(".muted").textContent=`Android-appen ${I.v||""} · Pulsbelte, tale og «hold skjermen på» styres av appen.`}
    else c.insertAdjacentHTML("afterend",`<div class="card"><h2>Android-app</h2><div class="muted">Appen kan pause og starte Netflix automatisk og vise puls og tid i et lite felt over filmen. Last ned og installer filen på telefonen (tillat installasjon fra Chrome når telefonen spør).</div><a class="btn primary" href="${APK}">Last ned Android-appen</a></div>`)}
};

/* ---------- Apparatene på senteret (Life Fitness og Hammer Strength) ---------- */
Object.assign(EX,{
legext:{name:"Leg extension (Life Fitness)",en:"Leg Extension (Machine)",unit:"reps",rest:75,img:"Leg_Extensions",cues:["Kneleddet på linje med apparatets dreiepunkt","Rull opp til nesten strake bein, kort stopp","Senk sakte på 3 sek – det trener lårene for nedoverbakker","Hold rumpa i setet hele tiden"]},
legcurl:{name:"Leg curl (Life Fitness)",en:"Seated Leg Curl (Machine)",unit:"reps",rest:75,img:"Seated_Leg_Curl",cues:["Puten rett over hælene, lårputen godt ned","Bøy knærne så langt du kommer","Kort stopp, så rolig tilbake","Ikke løft hofta fra setet"]},
chin:{name:"Assisted chin (Life Fitness)",en:"Assisted Pull Up",unit:"reps",rest:90,img:"Chin-Up",cues:["Vekta du velger hjelper deg: mer vekt = lettere","Knærne på plattformen, grep litt bredere enn skuldrene","Trekk brystet opp mot håndtakene, skuldrene ned og bak","Senk kontrollert helt ned. Reduser hjelpen etter hvert"]},
mrow:{name:"Row (Hammer Strength)",en:"Iso-Lateral Row (Machine)",unit:"reps",rest:90,img:"Leverage_Iso_Row",cues:["Brystet mot puten, rak rygg","Trekk albuene bakover langs kroppen","Klem skulderbladene sammen et sekund","Strekk armene rolig ut igjen"]},
dip:{name:"Assisted dip (Life Fitness)",en:"Assisted Dip",unit:"reps",rest:90,img:"Parallel_Bar_Dip",cues:["Vekta du velger hjelper deg: mer vekt = lettere","Lett foroverlent, albuene bakover","Senk til ca. 90° i albuene – ikke dypere hvis skuldrene murrer","Press opp til nesten strake armer"]},
sideplank:{name:"Sideplanke",en:"Side Plank",unit:"sec",perSide:true,rest:45,img:"Side_Bridge",cues:["Albuen rett under skulderen","Rett linje fra hode til føtter","Løft hofta – ikke la den synke","Pust rolig. Lettere: knærne i gulvet"]}});
EX.legpress.name="Seated leg press (Life Fitness)";EX.stepup.name="Step-up på kasse (manualer)";
Object.assign(TEMPO,{legext:"1 sek opp, kort stopp, 3 sek ned",legcurl:"1 sek inn, kort stopp, 2 sek tilbake",chin:"1 sek opp, 2–3 sek ned",mrow:"1 sek inn, 1 sek stopp, 2 sek ut",dip:"2 sek ned, 1 sek opp",sideplank:"Hold hele tiden, bytt side"});
Object.assign(VQ,{legext:"leg extension machine proper form slow eccentric",legcurl:"seated leg curl machine form",chin:"assisted pull up machine form",mrow:"hammer strength iso lateral row form",dip:"assisted dip machine form",sideplank:"side plank proper form"});

/* ---------- Styrke: kg per hånd, ingen vekt på kroppsvekt, nedtelling på holdøvelser ---------- */
["plank","sideplank","deadbug","kneeraise"].forEach(k=>{if(EX[k])EX[k].bw=true});
["stepup","rdl","lunge","farmers","dbbench"].forEach(k=>{if(EX[k])EX[k].db=true});
const _ds=drawStrength;drawStrength=function(){_ds.apply(this,arguments);const p=player;if(!p||!p.strength||p.i<0)return;const e=p.ex[p.i],x=EX[e.ex]||{};
app.querySelectorAll("[data-k]").forEach(inp=>{const f=inp.closest(".field");if(!f)return;if(x.bw)f.style.display="none";else if(x.db){const l=f.querySelector("label");if(l)l.textContent="Kg per hånd"}});
if(x.unit==="sec")e.sets.forEach((st,j)=>{const t=app.querySelector(`[data-t="${j}"]`);if(!t)return;t.insertAdjacentHTML("beforebegin",`<button class="btn" data-tm="${j}" style="min-height:44px;padding:0 12px">▶ Start</button>`);app.querySelector(`[data-tm="${j}"]`).onclick=()=>holdTimer(e,j,x)})};
function holdTimer(e,j,x){audio();const secs=Math.max(5,parseInt(e.sets[j].reps,10)||30);const sides=x.perSide?2:1;
const d=document.createElement("div");d.className="rest";d.innerHTML=`<div class="muted" id="htlbl" style="font-size:20px"></div><div class="tnum" id="htv" style="font-family:var(--font-display);font-weight:700;font-size:min(45vmin,220px);line-height:1"></div><div class="muted" id="htsub" style="font-size:18px">${esc(x.name)} – sett ${j+1}</div><button class="btn wide" id="htx">Avbryt</button>`;document.body.appendChild(d);
let phase=0,side=1,end=0,last=-1,stop=false;const ph=[];ph.push({lbl:"Gjør deg klar",dur:3,kind:"ready"});for(let s=1;s<=sides;s++){ph.push({lbl:sides>1?(s===1?"Første side":"Andre side"):"Hold",dur:secs,kind:"hold"});if(s<sides)ph.push({lbl:"Bytt side",dur:5,kind:"switch"})}
const go=i=>{phase=i;end=Date.now()+ph[i].dur*1000;last=-1;$("#htlbl").textContent=ph[i].lbl;$("#htv").style.color=ph[i].kind==="hold"?"":"var(--accent)";if(ph[i].kind==="hold"){beep(990,300);vib(200);say(ph[i].lbl==="Hold"?"Start":ph[i].lbl)}else if(ph[i].kind==="switch"){beep(660,200);say("Bytt side")}};
const tk=setInterval(()=>{if(stop)return;const left=Math.max(0,Math.ceil((end-Date.now())/1000));if(left!==last){last=left;$("#htv").textContent=left;if(left<=3&&left>=1)beep(ph[phase].kind==="hold"?880:660,120)}
if(Date.now()>=end){if(phase<ph.length-1)go(phase+1);else{stop=true;clearInterval(tk);beep(990,500);vib([300,100,300]);say("Ferdig");d.remove();const t=app.querySelector(`[data-t="${j}"]`);if(t&&!e.sets[j].done)t.click()}}},150);
$("#htx").onclick=()=>{stop=true;clearInterval(tk);d.remove()};go(0)}

/* ---------- Styrke: foreslått vekt fra planen og vurdering per øvelse ---------- */
const FEEL=[["lett","Lett"],["passe","Passe"],["tungt","Tungt"]];
const _sst=startStrength;startStrength=function(w){_sst.apply(this,arguments);const p=player;if(!p||!p.strength)return;(w.exercises||[]).forEach((we,i)=>{const e=p.ex[i];if(!e)return;e.plan=we.kg!=null?we.kg:null;if(we.kg!=null)e.sets.forEach(s=>{if(!s.done)s.kg=we.kg})});drawStrength()};
const _ds2=drawStrength;drawStrength=function(){_ds2.apply(this,arguments);const p=player;if(!p||!p.strength||p.i<0)return;const e=p.ex[p.i],x=EX[e.ex]||{};const sets=app.querySelector(".sets");if(!sets)return;
let h="";if(e.plan!=null&&!x.bw)h+=`<div class="muted" style="font-size:14px">Foreslått: ${nb(e.plan)} kg${x.db?" per hånd":(e.ex==="chin"||e.ex==="dip"?" hjelp (mer = lettere)":"")}</div>`;
h+=`<div class="muted" style="font-size:14px;margin-top:6px">Hvordan gikk øvelsen?</div><div class="row" style="flex-wrap:wrap">${FEEL.map(f=>`<button class="chip ${e.feel===f[0]?"on":""}" data-feel="${f[0]}">${f[1]}</button>`).join("")}</div><div class="muted" style="font-size:12px">Lett = 3 eller flere reps igjen i siste sett · Passe = 1–2 igjen · Tungt = ingen igjen, eller klarte ikke alle</div>`;
sets.insertAdjacentHTML("afterend",h);app.querySelectorAll("[data-feel]").forEach(b=>b.onclick=()=>{e.feel=e.feel===b.dataset.feel?null:b.dataset.feel;app.querySelectorAll("[data-feel]").forEach(o=>o.classList.toggle("on",o.dataset.feel===e.feel))})};
const _fs=finishStrength;finishStrength=function(){const p=player;_fs.apply(this,arguments);if(p&&p.ex&&S.pending&&S.pending.strength)S.pending.strength.forEach((st,i)=>{const e=p.ex[i];if(!e)return;if(e.feel)st.feel=e.feel;if(e.plan!=null)st.plan=e.plan})};

/* ---------- Vurdering i pausen etter siste sett ---------- */
const _sr=startRest;startRest=function(sec,exDone){_sr.apply(this,arguments);const p=player;if(!exDone||!p||!p.strength||p.i<0)return;const e=p.ex[p.i];if(!e)return;const d=[...document.querySelectorAll(".rest")].pop();if(!d)return;const nm=(EX[e.ex]||{}).name||e.ex;
const box=document.createElement("div");box.style.cssText="display:flex;flex-direction:column;align-items:center;gap:8px;margin:6px 0";
box.innerHTML=`<div style="font-size:17px">Hvordan gikk <b>${esc(nm)}</b>?</div><div class="row" style="justify-content:center;flex-wrap:wrap">${FEEL.map(f=>`<button class="btn ${e.feel===f[0]?"primary":""}" data-rfeel="${f[0]}" style="min-width:90px">${f[1]}</button>`).join("")}</div><div class="muted" style="font-size:12px;text-align:center">Lett = 3+ reps igjen · Passe = 1–2 igjen · Tungt = ingen igjen / klarte ikke alle</div>`;
const sk=d.querySelector("#rskip");d.insertBefore(box,sk);
box.querySelectorAll("[data-rfeel]").forEach(b=>b.onclick=()=>{e.feel=e.feel===b.dataset.rfeel?null:b.dataset.rfeel;box.querySelectorAll("[data-rfeel]").forEach(o=>o.classList.toggle("primary",o.dataset.rfeel===e.feel))})};

/* ---------- Foreslått vekt for neste øvelse i pausen ---------- */
const _sr2=startRest;startRest=function(sec,exDone){_sr2.apply(this,arguments);const p=player;if(!exDone||!p||!p.strength||p.i<0)return;const n=p.ex[p.i+1];if(!n)return;const d=[...document.querySelectorAll(".rest")].pop();if(!d)return;const x=EX[n.ex]||{};const s0=n.sets[0]||{};const kg=n.plan!=null?n.plan:s0.kg;
let t="";if(!x.bw&&kg!==""&&kg!=null)t=`${nb(kg)} kg${x.db?" per hånd":(n.ex==="chin"||n.ex==="dip"?" hjelp":"")} × ${s0.reps}${x.perSide?" per side":""}`;else t=`${s0.reps}${x.unit==="sec"?" sek":" reps"}${x.perSide?" per side":""}`;
const el=document.createElement("div");el.style.cssText="font-size:22px;font-weight:600";el.textContent="Første sett: "+t;
const nxt=[...d.children].find(c=>/Neste:/.test(c.textContent));if(nxt)nxt.after(el);else d.insertBefore(el,d.querySelector("#rskip"))};

/* ---------- Egendefinerte øvelser fra workouts.json ---------- */
function regEx(){try{(S.workouts||[]).forEach(w=>[...(w.exercises||[]),...(w.steps||[])].forEach(e=>{const k=e.ex;if(!k||!e.name||(EX[k]&&!EX[k].custom))return;EX[k]={custom:true,name:e.name,en:e.en||"",unit:e.unit||"reps",rest:e.rest||60,perSide:!!e.perSide,bw:!!e.bw,db:!!e.db,img:e.img||"",cues:e.cues||[]};if(e.tempo)TEMPO[k]=e.tempo;if(e.video)VQ[k]=e.video}))}catch(err){}}
const _rnd=render;render=function(){regEx();return _rnd.apply(this,arguments)};
const _sst2=startStrength;startStrength=function(){regEx();return _sst2.apply(this,arguments)};
regEx();

/* ---------- Høydemeter på mølla: distanse × stigning ---------- */
const _tt=tickTread;tickTread=function(){const p=player,d0=p&&p.steps?p.dist:0;_tt.apply(this,arguments);if(p&&p.steps&&p.dist>d0)p.climb=(p.climb||0)+(p.dist-d0)*10*(p.inc!=null?p.inc:((p.step&&p.step.incline)||0))};
const _ut0=updTread;updTread=function(){_ut0.apply(this,arguments);const p=player;if(!p||!p.steps||!p.steps.some(s=>s.incline>0))return;const v=Math.round(p.climb||0)+"";
if(!$("#hm")){const t=app.querySelector(".player .tiles");if(t)t.insertAdjacentHTML("beforeend",`<div class="tile"><div class="k">Høydemeter ca.</div><div class="v tnum"><span id="hm">0</span><small>m</small></div></div>`)}
const h=$("#hm");if(h)h.textContent=v;
if(p.dim){if(!$("#dimhm")){const r=app.querySelector(".dimrow");if(r)r.insertAdjacentHTML("beforeend",`<div><div class="dimv tnum" id="dimhm"></div><div class="dimlbl">høydemeter</div></div>`)}const d=$("#dimhm");if(d)d.textContent=v}};
const _ft0=finishTread;finishTread=function(){const p=player;_ft0.apply(this,arguments);if(p&&p.steps&&S.pending&&p.climb>=1){S.pending.climbM=Math.round(p.climb);if(S.view==="summary")render()}};
const _rsum=renderSummary;renderSummary=function(){_rsum.apply(this,arguments);const l=S.pending;const t=app.querySelector(".tiles");if(l&&l.climbM&&t)t.insertAdjacentHTML("beforeend",`<div class="tile"><div class="k">Høydemeter ca.</div><div class="v" style="font-size:38px">${l.climbM}</div></div>`)};

/* ---------- Justerbar stigning og varsel 10 sek før slutt ---------- */
const _ss=setStep;setStep=function(i){const p=player;if(p&&p.steps&&p.steps[i])p.inc=p.steps[i].incline;_ss.apply(this,arguments)};
const _ut1=updTread;updTread=function(){_ut1.apply(this,arguments);const p=player;if(!p||!p.steps)return;
if(p.step.kind!=="hike"&&p.step.incline!=null){if(p.inc==null)p.inc=p.step.incline;let el=$("#inc");
if(!el){const tile=[...app.querySelectorAll(".player .tiles .tile")].find(t=>/Stigning/i.test((t.querySelector(".k")||{}).textContent||""));
if(tile){tile.querySelector(".v").innerHTML=`<span id="inc"></span><small>%</small>`;tile.insertAdjacentHTML("beforeend",`<div class="adj"><button id="im" aria-label="Senk stigningen 1 %">−</button><button id="ip" aria-label="Øk stigningen 1 %">+</button></div>`);
$("#im").onclick=()=>{p.inc=Math.max(0,Math.round(p.inc)-1);updTread()};$("#ip").onclick=()=>{p.inc=Math.min(15,Math.round(p.inc)+1);updTread()};el=$("#inc")}}
if(el)el.textContent=nb(p.inc)}
const left=p.step.dur-p.elapsedStep;
if(!p.w.free&&p.i===p.steps.length-1&&p.step.dur>=20&&!p.endWarn&&left<=10&&left>0){p.endWarn=1;beep(880,250);setTimeout(()=>beep(880,250),350);vib([150,80,150]);say("Ti sekunder igjen av økta");p.wakeUntil=Date.now()+60000;blinkEl($("#dim"));blinkEl($("#pl"),"flash");if(p.dim)setDim(false);setTimeout(()=>blinkEl($("#pl"),"flash"),700);setTimeout(()=>blinkEl($("#pl"),"flash"),1800)}};

/* ---------- Android-appen ---------- */
if(AB){
  say=function(t){if(!S.settings.speech)return;try{AB.speak(String(t))}catch(e){}};
  keepAwake=async function(on){try{AB.keepAwake(!!(on&&S.settings.awake))}catch(e){}};
  fsOn=function(){};fsOff=function(){};
  connectHR=function(){try{AB.hrConnect()}catch(e){toast("Fikk ikke startet Bluetooth.")}};
  copy=async function(t){try{AB.copy(String(t));toast("Kopiert. Lim det inn i chatten med Claude.");return true}catch(e){return false}};
  window.__hr=bpm=>{S.hr=bpm;if(!S.hrDev)S.hrDev={native:true};if(player&&!player.paused&&player.steps)S.hrSamples.push(bpm);updateHR()};
  window.__hrState=s=>{
    if(s==="connected"){S.hrDev={native:true};refreshChips();toast("HRM600 er koblet til.")}
    else if(s==="disconnected"){S.hrDev=null;S.hr=null;updateHR();refreshChips();toast("Pulsbeltet ble koblet fra. Appen prøver å koble til igjen.")}
    else if(s==="scanning")toast("Leter etter pulsbeltet … Fukt beltet og ta det på.");
    else if(s==="notfound")toast("Fant ikke pulsbeltet. Fukt beltet, ta det på og prøv igjen.");
    else if(s==="noperm")toast("Appen trenger tilgang til enheter i nærheten for å koble til pulsbeltet.");
    else if(s==="btoff")toast("Slå på Bluetooth og prøv igjen.");
  };
  const _st=startTread;startTread=function(){_st.apply(this,arguments);if(player){try{AB.sessionStart()}catch(e){}}};
  const _ft=finishTread;finishTread=function(){try{AB.tvEnd();AB.sessionEnd()}catch(e){}_ft.apply(this,arguments)};
  const _sd=setDim;
  setDim=function(on){
    const p=player,was=!!(p&&p.dim);_sd.apply(this,arguments);
    if(!p||!p.steps||!S.settings.tvMode)return;
    if(on&&!was){lastOv="";pushOv();try{AB.tvDim(S.settings.tvApp||"com.netflix.mediaclient")}catch(e){}}
    else if(!on&&was){try{AB.tvWake()}catch(e){}if(p.step.dur-p.elapsedStep<=11){setTimeout(()=>{blinkEl($("#pl"),"flash")},700);setTimeout(()=>{blinkEl($("#pl"),"flash")},1800)}}
  };
  let lastOv="";
  const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function pushOv(){
    const p=player;if(!p||!p.steps||!p.dim||!S.settings.tvMode)return;
    const s=p.step,k=KIND[s.kind]||KIND.walk,nx=p.steps[p.i+1],left=s.dur-p.elapsedStep,z=S.hr!=null?zoneOf(S.hr):null;
    const o={s:s.label||k.l,hr:S.hr==null?"--":String(S.hr),hc:z?css(z.c):"#9aa4b2",l:fmt(p.w.free?p.elapsedStep:left),ll:p.w.free?"tid":"igjen",t:fmt(p.elapsedTotal),k:s.kind!=="hike"?km(p.dist):"",
      n:(nx&&left<=10)?"Neste: "+(nx.label||(KIND[nx.kind]||KIND.walk).l):""};
    const j=JSON.stringify(o);if(j!==lastOv){lastOv=j;try{AB.overlay(j)}catch(e){}}
  }
  const _ut=updTread;updTread=function(){_ut.apply(this,arguments);const p=player;if(p&&p.steps&&p.dim&&S.settings.tvMode&&p.i<p.steps.length-1&&p.step.dur>=20&&p.step.dur-p.elapsedStep<=10){p.wakeUntil=Date.now()+20000;setDim(false);return}pushOv()};
  const _uh=updateHR;updateHR=function(){_uh.apply(this,arguments);pushOv()};
  window.__nt=()=>{if(player&&player.t&&player.steps)tickTread()};
  window.__tvTap=()=>{if(player&&player.steps){player.lastTouch=Date.now();setDim(false)}};
  window.__resume=()=>{if(!player&&S.view==="detail")render()};
  window.__back=()=>{if(player||document.querySelector(".rest"))return "1";if(S.view!=="home"){S.view="home";render();return "1"}return ""};
}
if(!player)render();
})();

/* ---------- Riktig pulsbelte (Android: husk valgt belte) ---------- */
const ABH=window.AndroidBridge||null;
if(ABH&&typeof ABH.hrSaved==="function"){
  const _hs=window.__hrState;
  window.__hrState=s=>{
    if(s==="connected"){S.hrDev={native:true};refreshChips();return}
    if(s==="searching"){toast("Leter etter pulsbelter i nærheten …");return}
    if(s==="notfound"){const n=ABH.hrSaved();if(n){toast(`Fant ikke ${n}. Fukt beltet, ta det på og prøv igjen – eller velg «Bytt pulsbelte» i Innstillinger.`);return}}
    if(_hs)_hs(s)};
  window.__hrName=n=>toast(`Koblet til ${n||"pulsbeltet"}.`);
  const sig=r=>r>=-60?"sterkt signal":r>=-75?"middels signal":"svakt signal";
  window.__hrList=json=>{let l=[];try{l=JSON.parse(json)}catch(e){}if(!l.length)return;
    const d=document.createElement("div");d.className="rest";d.style.zIndex=9999;
    d.innerHTML=`<div style="font-size:22px;font-weight:700;text-align:center">Flere pulsbelter i nærheten</div><div class="muted" style="text-align:center;max-width:340px">Velg ditt. Har du beltet på deg, er det som regel det med sterkest signal (øverst). Appen husker valget.</div>${l.map((x,i)=>`<button class="btn ${i===0?"primary":""} wide" data-hra="${esc(x.a)}" data-hrn="${esc(x.n)}" style="max-width:340px">${esc(x.n)} · ${sig(x.r)}</button>`).join("")}<button class="btn" id="hrcancel">Avbryt</button>`;
    document.body.appendChild(d);
    d.querySelectorAll("[data-hra]").forEach(b=>b.onclick=()=>{d.remove();toast("Kobler til …");try{ABH.hrConnectTo(b.dataset.hra,b.dataset.hrn)}catch(e){}});
    d.querySelector("#hrcancel").onclick=()=>d.remove()};
  const _rs3=renderSettings;renderSettings=function(){_rs3.apply(this,arguments);
    const c=[...app.querySelectorAll(".card")].find(x=>/Bluetooth og skjerm/.test(x.textContent));if(!c)return;
    const n=ABH.hrSaved();
    c.insertAdjacentHTML("afterend",`<div class="card"><h2>Pulsbelte</h2><div class="muted">${n?`Appen kobler bare til <b>${esc(n)}</b>.`:"Ikke valgt ennå. Neste gang du kobler til, velger du beltet ditt."}</div><button class="btn" id="hrswap">Bytt pulsbelte</button></div>`);
    $("#hrswap").onclick=()=>{try{ABH.hrForget()}catch(e){}S.hrDev=null;S.hr=null;refreshChips();toast("Valget er nullstilt. Ta på beltet – appen leter etter belter i nærheten.");setTimeout(()=>connectHR(),600);render()}};
}

/* ---------- Netflix-modus av på intervalløkter ---------- */
const isHardW=w=>!!(w&&(w.steps||[]).some(s=>s.kind==="hard"));
const _rdH=renderDetail;renderDetail=function(){const w=S.cur;if(!isHardW(w))return _rdH.apply(this,arguments);
  const tv=S.settings.tvMode;S.settings.tvMode=false;try{_rdH.apply(this,arguments)}finally{S.settings.tvMode=tv}
  const t=$("#t-tv");if(t){const row=t.closest(".toggle")||t.closest("label")||t.parentElement;if(row)row.outerHTML=`<div class="muted" style="font-size:14px">Netflix-modus er av på intervalløkter – full visning hele økta.</div>`}};
const _stH=startTread;startTread=function(w){if(isHardW(w)&&S.settings.tvMode){S._tvSaved=true;S.settings.tvMode=false}return _stH.apply(this,arguments)};
const _ftH=finishTread;finishTread=function(){try{return _ftH.apply(this,arguments)}finally{if(S._tvSaved){S.settings.tvMode=true;S._tvSaved=false}}};

/* ---------- Automatisk logg til privat GitHub-repo ---------- */
const GHK="oyv.gh.v1",GHQ="oyv.ghq.v1";
const ghCfg=()=>{try{return JSON.parse(localStorage.getItem(GHK)||"{}")}catch(e){return{}}};
const ghQ=()=>{try{return JSON.parse(localStorage.getItem(GHQ)||"[]")}catch(e){return[]}};
const ghSetQ=q=>{try{localStorage.setItem(GHQ,JSON.stringify(q))}catch(e){}};
const b64u=s=>btoa(unescape(encodeURIComponent(s)));
async function ghPut(id,data){const c=ghCfg();if(!c.token||!c.repo)return false;
  const path=`logs/${(data.date||"ukjent")}_${id}.json`.replace(/[^A-Za-z0-9_.\/-]/g,"_");
  const url=`https://api.github.com/repos/${c.repo}/contents/${path}`;
  const H={"Authorization":"Bearer "+c.token,"Accept":"application/vnd.github+json"};
  let sha;try{const r=await fetch(url,{headers:H,cache:"no-store"});if(r.ok)sha=(await r.json()).sha}catch(e){return false}
  const body={message:`Logg ${data.date||""} ${data.title||id}`,content:b64u(JSON.stringify(Object.assign({id},data),null,1))};if(sha)body.sha=sha;
  try{const r=await fetch(url,{method:"PUT",headers:H,body:JSON.stringify(body)});return r.ok}catch(e){return false}}
async function ghFlush(quiet){const q=ghQ();if(!q.length||!ghCfg().token)return;const left=[];let n=0;
  for(const id of q){const l=S.logs[id];if(!l)continue;if(await ghPut(id,l))n++;else left.push(id)}
  ghSetQ(left);if(!quiet){if(n&&!left.length)toast("Loggen er sendt til Claude (GitHub).");else if(left.length)toast("Fikk ikke sendt loggen nå – prøver igjen neste gang appen åpnes.")}}
const _slG=saveLog;saveLog=function(id,data){const ok=_slG.apply(this,arguments);if(ok&&ghCfg().token){const q=ghQ();if(!q.includes(id))q.push(id);ghSetQ(q);ghFlush(S._ghQuiet)}return ok};
setTimeout(()=>ghFlush(true),3000);
const _rsG=renderSettings;renderSettings=function(){_rsG.apply(this,arguments);const c=ghCfg();const w=app.querySelector(".wrap");if(!w)return;
  w.insertAdjacentHTML("beforeend",`<div class="card"><h2>Automatisk logg til Claude</h2><div class="muted">Hver lagrede økt sendes til det private repoet ditt på GitHub, så Claude kan lese den. Nøkkelen lagres bare på denne telefonen.</div>
  <label class="muted" for="ghrepo" style="font-size:14px">Repo</label><input id="ghrepo" value="${esc(c.repo||"isfjording/trening-logg")}">
  <label class="muted" for="ghtok" style="font-size:14px">Nøkkel (fine-grained token)</label><input id="ghtok" type="password" placeholder="${c.token?"Lagret – lim inn ny for å bytte":"github_pat_…"}">
  <div class="row" style="flex-wrap:wrap"><button class="btn primary" id="ghsave">Lagre og test</button><button class="btn" id="ghall">Send hele loggen</button>${c.token?'<button class="btn" id="ghdel">Fjern nøkkel</button>':""}</div>
  <div class="muted" id="ghst" style="font-size:14px">${c.token?"Status: på"+(ghQ().length?` · ${ghQ().length} venter`:""):"Status: av"}</div></div>`);
  $("#ghsave").onclick=async()=>{const repo=$("#ghrepo").value.trim(),tok=$("#ghtok").value.trim()||c.token;if(!repo||!tok){toast("Fyll inn repo og nøkkel.");return}
    $("#ghst").textContent="Tester …";try{const r=await fetch(`https://api.github.com/repos/${repo}`,{headers:{"Authorization":"Bearer "+tok,"Accept":"application/vnd.github+json"},cache:"no-store"});
      if(!r.ok){$("#ghst").textContent=`Fikk ikke kontakt (${r.status}). Sjekk nøkkel og repo.`;return}const j=await r.json();
      localStorage.setItem(GHK,JSON.stringify({repo,token:tok}));$("#ghst").textContent=`OK – koblet til ${j.full_name}${j.private?" (privat)":" (ADVARSEL: repoet er offentlig)"}.`;$("#ghtok").value=""}catch(e){$("#ghst").textContent="Ingen nettforbindelse."}};
  $("#ghall").onclick=async()=>{if(!ghCfg().token){toast("Lagre nøkkelen først.");return}ghSetQ(Object.keys(S.logs));$("#ghst").textContent=`Sender ${Object.keys(S.logs).length} økter …`;await ghFlush(true);$("#ghst").textContent=ghQ().length?`${ghQ().length} feilet – prøv igjen`:"Hele loggen er sendt."};
  const d=$("#ghdel");if(d)d.onclick=()=>{localStorage.removeItem(GHK);render()}};

/* ---------- Versjon: vis hva som kjører, og sjekk mot det som ligger ute (fra v16) ---------- */
(()=>{
const EXT_V=18; /* MÅ være lik ext.js?v=N i index.html */
window.EXT_V=EXT_V;
const AB=window.AndroidBridge||null;
const apkV=()=>{try{return JSON.parse(AB.info()).v||"?"}catch(e){return "?"}};
const ok=t=>`<span style="color:#2e9d5b">✓ ${t}</span>`;
const bad=t=>`<span style="color:#d9822b">⚠ ${t}</span>`;
const unk=t=>`<span class="muted">${t}</span>`;
async function check(){
  const el=id=>document.getElementById(id);
  if(!el("vchk"))return;
  el("vchk").textContent="Sjekker …";
  const nc={cache:"no-store"};
  /* Appkode: les ext.js?v=N fra index.html på GitHub Pages */
  try{const h=await (await fetch("index.html?nc="+Date.now(),nc)).text();const m=h.match(/ext\.js\?v=(\d+)/);const latest=m?+m[1]:null;
    el("vext").innerHTML=latest==null?unk("kunne ikke lese"):latest<=EXT_V?ok("siste versjon"):bad(`v${latest} finnes – lukk appen helt (sveip den bort) og åpne igjen`)}
  catch(e){el("vext").innerHTML=unk("kunne ikke sjekke (nett?)")}
  /* Økter */
  try{const j=await (await fetch("workouts.json?nc="+Date.now(),nc)).json();const lv=String(S.wVersion||"");const rv=String(j.version||"");
    el("vwo").innerHTML=lv>=rv?ok("siste versjon"):bad(`${rv} finnes – lukk og åpne appen`)}
  catch(e){el("vwo").innerHTML=unk("kunne ikke sjekke (nett?)")}
  /* Android-appen: nyeste vellykkede bygg av workflow android.yml */
  if(AB&&el("vapk")){try{const r=await (await fetch("https://api.github.com/repos/isfjording/trening/actions/workflows/android.yml/runs?status=success&per_page=1",nc)).json();
      const n=r.workflow_runs&&r.workflow_runs[0]?r.workflow_runs[0].run_number:null;const mine=+(String(apkV()).split(".")[1]||0);
      el("vapk").innerHTML=n==null?unk("kunne ikke lese"):mine>=n?ok("siste versjon"):bad(`1.${n} finnes – <a href="https://github.com/isfjording/trening/releases/download/app-latest/trening.apk">last ned ny APK</a>`)}
    catch(e){el("vapk").innerHTML=unk("kunne ikke sjekke (nett?)")}}
  el("vchk").textContent="Sjekk på nytt";
}
const _rsV=renderSettings;renderSettings=function(){_rsV.apply(this,arguments);const h=app.querySelector(".wrap h1");if(!h)return;
  h.insertAdjacentHTML("afterend",`<div class="card"><h2>Versjon</h2>
  <div>Appkode: <strong>v${EXT_V}</strong> · <span id="vext"></span></div>
  ${AB?`<div>Android-app: <strong>${esc(String(apkV()))}</strong> · <span id="vapk"></span></div>`:`<div class="muted">Nettleserversjon (ikke Android-appen)</div>`}
  <div>Økter: <strong>${esc(S.wVersion||"–")}</strong> · <span id="vwo"></span></div>
  <button class="btn" id="vchk">Sjekk på nytt</button></div>`);
  $("#vchk").onclick=check;check()};
})();

/* ---------- Slå Netflix-modus av/på underveis i økta (fra v17) ---------- */
(()=>{
const AB=window.AndroidBridge||null;
const hard=w=>!!(w&&(w.steps||[]).some(s=>s.kind==="hard"));
/* Knappen vises når økta startet med Netflix-modus på (ikke på intervalløkter, der den alltid er av) */
const avail=()=>!!(player&&player.steps&&!hard(player.w)&&(S.settings.tvMode||player._tvOff));
const label=()=>S.settings.tvMode?"📺 Netflix: på":"📺 Netflix: av";
function setTv(on){
  const p=player;if(!p)return;
  if(on){S.settings.tvMode=true;p._tvOff=false;S._tvSaved=false}
  else{S.settings.tvMode=false;p._tvOff=true;S._tvSaved=true;try{AB&&AB.tvEnd()}catch(e){}}
  p.lastTouch=Date.now();
  const b=$("#tvbtn");if(b)b.textContent=label();
  toast(on?"Netflix-modus er på igjen – strømmeappen åpnes neste gang skjermen dempes.":(S.settings.autoDim?"Netflix-modus er av for resten av økta – vanlig dempet visning etter 30 sek.":"Netflix-modus er av for resten av økta. Trykk «Dempet visning» for dempet skjerm."));
}
const _dt=drawTread;drawTread=function(){_dt.apply(this,arguments);if(!avail())return;
  const d=$("#dimbtn");if(!d)return;
  d.insertAdjacentHTML("beforebegin",`<span id="tvgrp" style="display:flex;gap:8px;flex-wrap:wrap"><button class="chip" id="tvbtn">${label()}</button></span>`);
  $("#tvgrp").appendChild(d);
  $("#tvbtn").onclick=e=>{e.stopPropagation();setTv(!S.settings.tvMode)}};
})();
