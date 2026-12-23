const cache='sakina-v13',assets=['./','index.html','app.webmanifest','icon.png','app.js','profiles.js','profiles.css','style.css','studio.css','discover.js','discover.css','studio.js','moon.jpg','icons.js','zip.js','tags.js',...[500,700,800].map(n=>n+'.woff2'),...[0,1,2,3].map(i=>i+'.jpg')]
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('sakina-v12'),caches.delete('sakina-v11'),caches.delete('sakina-v10'),caches.delete('sakina-v9'),caches.delete('sakina-v8'),caches.delete('sakina-v7'),caches.delete('sakina-v6'),caches.delete('sakina-v5'),caches.delete('sakina-v4'),caches.delete('sakina-v2'),caches.delete('sakina-v3')]))
self.onfetch=e=>{let r=e.request;if(r.method!='GET'||!assets.some(a=>new URL(a,self.registration.scope).href===r.url))return
e.respondWith(caches.open(cache).then(async c=>{let res=await c.match(r.url);if(!res)return fetch(r)
let m=/bytes=(\d+)-(\d*)/.exec(r.headers.get('Range'));if(!m)return res
let b=await res.blob(),start=+m[1],end=Math.min(b.size-1,m[2]?+m[2]:b.size-1)
return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':b.type,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Accept-Ranges':'bytes'}})}))}
