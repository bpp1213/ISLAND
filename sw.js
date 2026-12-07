const C='island-v10',SC='island-stories';const F=['./','index.html','manifest.json','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SC).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(/story-\d+\.json$/.test(u.pathname)){e.respondWith(fetch(e.request).then(res=>{if(res.ok){const c=res.clone();caches.open(SC).then(x=>x.put(e.request,c))}return res}).catch(()=>caches.match(e.request)));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
