const CACHE='wanwan-v2';
const SHELL=['./','index.html','manifest.webmanifest','assets/cover-pig.jpg','assets/cover-stay.jpg','assets/icon-192.png','assets/icon-512.png','assets/app-icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);if(url.origin!==location.origin)return;
  // 音频：缓存优先，支持 Range 切片，离线可听
  if(/\.mp3$/i.test(url.pathname)){
    e.respondWith((async()=>{
      const cache=await caches.open(CACHE);let res=await cache.match(url.pathname);
      if(!res){res=await fetch(url.pathname);if(res.ok)cache.put(url.pathname,res.clone());}
      const range=req.headers.get('range');if(!range)return res;
      const buf=await res.clone().arrayBuffer();const m=/bytes=(\d*)-(\d*)/.exec(range);
      let start=m&&m[1]?parseInt(m[1]):0;let end=m&&m[2]?parseInt(m[2]):buf.byteLength-1;
      end=Math.min(end,buf.byteLength-1);if(start>end)start=0;
      return new Response(buf.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':`bytes ${start}-${end}/${buf.byteLength}`,'Accept-Ranges':'bytes','Content-Length':String(end-start+1)}});
    })());return;
  }
  // 页面：网络优先，离线回退缓存
  if(req.mode==='navigate'){e.respondWith(fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put('index.html',c));return r;}).catch(()=>caches.match('index.html')));return;}
  // 静态资源：缓存优先，后台更新
  e.respondWith(caches.match(req).then(hit=>{const net=fetch(req).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));}return r;}).catch(()=>hit);return hit||net;}));
});
