const C='masterelo-v2',SHELL=['./','./index.html','./app.js','./dsp.js','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!=='shared').map(x=>caches.delete(x)))).then(()=>clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method==='POST'&&u.pathname.endsWith('/share-target')){
  e.respondWith((async()=>{const fd=await e.request.formData(),f=fd.get('audio');
   if(f){const c=await caches.open('shared');await c.put('shared-file',new Response(f,{headers:{'x-name':encodeURIComponent(f.name||'dal')}}))}
   return Response.redirect('./?shared=1',303)})());return}
 if(e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
