const C='island-v63',SC='island-stories',FC='island-fonts';const F=['./','index.html','manifest.json','icon-512.png','fonts/huninn.css','art/16-family.webp','art/farm-field.webp','art/farm-ranch.webp','art/crop-carrot.webp','art/crop-strawberry.webp','art/crop-corn.webp','art/crop-tomato.webp','art/crop-pumpkin.webp','art/crop-sunflower.webp','art/an-egg.webp','art/an-egg2.webp','art/an-chick.webp','art/an-hen.webp','art/an-cow.webp','art/an-sheep.webp','art/an-sheep2.webp','art/an-hive.webp','art/pr-egg.webp','art/pr-milk.webp','art/pr-wool.webp','art/pr-honey.webp','art/lt-bee.webp','art/lt-poop.webp','art/lt-fly.webp','art/lt-weed.webp','art/lt-bug.webp','art/lt-snail.webp','art/pet-wide.webp','art/pet-tall.webp','art/tl-seed.webp','art/tl-water.webp','art/tl-weed.webp','art/tl-net.webp','art/tl-feed.webp','art/tl-pet.webp','art/tl-broom.webp','art/tl-buy.webp','art/pig-0.webp','art/pig-1.webp','art/pig-2.webp'];
// install: always download fresh copies (cache:'reload' skips the browser's HTTP cache)
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(r.ok)return c.put(f,r)}))))) ;self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SC&&x!==FC).map(x=>caches.delete(x)))));self.clients.claim()});
// the page itself: try the network first (so a new version shows up on the next open), fall back to the cache after 3 s or offline
function page(req){const fromCache=()=>caches.match('index.html');
 const net=fetch(req,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put('index.html',c))}return r});
 return Promise.race([net,new Promise(res=>setTimeout(()=>fromCache().then(r=>r&&res(r)),3000))]).catch(()=>fromCache())}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate'||/\/(index\.html)?$/.test(u.pathname)){e.respondWith(page(e.request));return}
 if(/story-\d+\.json$/.test(u.pathname)){e.respondWith(fetch(e.request).then(res=>{if(res.ok){const c=res.clone();caches.open(SC).then(x=>x.put(e.request,c))}return res}).catch(()=>caches.match(e.request).then(r=>r||new Response('',{status:503,statusText:'offline'}))));return}
 if(/\/fonts\/huninn\/[^/]+\.woff2$/.test(u.pathname)){e.respondWith(caches.open(FC).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(res=>{if(res.ok)c.put(e.request,res.clone());return res}))));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
