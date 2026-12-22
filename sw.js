const CACHE="oyv-trening-v2",BILDER="oyv-bilder-v1";
const SHELL=["./","index.html","manifest.json","icon.svg"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("oyv-")&&k!==CACHE&&k!==BILDER).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const lagre=(navn,req,res)=>{if(res.ok){const c=res.clone();caches.open(navn).then(x=>x.put(req,c))}return res};
self.addEventListener("fetch",e=>{
const u=new URL(e.request.url);
if(e.request.method!=="GET")return;
/* Versjonssjekken i Innstillinger skal alltid gå på nett og ikke fylle lageret */
if(u.searchParams.has("nc"))return;
/* Øvelsesbildene: lagres på telefonen første gang */
if(u.host==="raw.githubusercontent.com"){
e.respondWith(caches.open(BILDER).then(c=>c.match(u.href)).then(r=>r||fetch(u.href,{mode:"cors",credentials:"omit"}).then(res=>lagre(BILDER,u.href,res))));return;
}
/* Siden og øktene: nett først, men lagret versjon etter 4 sekunder på dårlig dekning */
if(u.origin===location.origin&&(u.pathname.endsWith("workouts.json")||u.pathname.endsWith("/")||u.pathname.endsWith("index.html"))){
const nett=fetch(e.request).then(r=>lagre(CACHE,e.request,r));
const treg=new Promise(ok=>setTimeout(ok,4000)).then(()=>caches.match(e.request)).then(r=>r||nett);
e.respondWith(Promise.race([nett,treg]).catch(()=>caches.match(e.request)));return;
}
e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>u.origin===location.origin||u.host.includes("fonts.")?lagre(CACHE,e.request,res):res)));
});
