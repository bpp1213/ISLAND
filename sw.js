const C='island-v19',SC='island-stories';const F=['./','index.html','manifest.json','icon-512.png'];
// install: always download fresh copies (cache:'reload' skips the browser's HTTP cache)
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(f=>fetch(new Request(f,{cache:'reload'})).then(r=>{if(r.ok)return c.put(f,r)}))))) ;self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SC).map(x=>caches.delete(x)))));self.clients.claim()});
// the page itself: try the network first (so a new version shows up on the next open), fall back to the cache after 3 s or offline
function page(req){const fromCache=()=>caches.match('index.html');
 const net=fetch(req,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put('index.html',c))}return r});
 return Promise.race([net,new Promise(res=>setTimeout(()=>fromCache().then(r=>r&&res(r)),3000))]).catch(()=>fromCache())}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(e.request.mode==='navigate'||/\/(index\.html)?$/.test(u.pathname)){e.respondWith(page(e.request));return}
 if(/story-\d+\.json$/.test(u.pathname)){e.respondWith(fetch(e.request).then(res=>{if(res.ok){const c=res.clone();caches.open(SC).then(x=>x.put(e.request,c))}return res}).catch(()=>caches.match(e.request).then(r=>r||new Response('',{status:503,statusText:'offline'}))));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
