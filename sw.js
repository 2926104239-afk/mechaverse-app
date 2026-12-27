/* অফলাইনে অ্যাপ খোলার জন্য: পাতা, ফন্ট ও স্টাইল ফোনে জমা রাখে */
const C="mv-offline-1";
const CDN=["cdn.jsdelivr.net","fonts.googleapis.com","fonts.gstatic.com"];
const PAGES=["./","index.html","app.html"];
const LIBS=["https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap",
"https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css",
"https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js",
"https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css"];

async function addLib(c,u){
  try{
    const r=await fetch(u,{mode:"cors"});if(!r.ok)return;
    await c.put(u,r.clone());
    if(!/\.css|css2/.test(u))return;
    /* স্টাইলের ভেতরের ফন্ট ফাইলগুলোও (শুধু woff2) */
    const fonts=[...(await r.text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m=>new URL(m[1],u).href)
      .filter(f=>f.includes("woff2")||f.includes("gstatic"));
    await Promise.all(fonts.map(async f=>{try{const x=await fetch(f,{mode:"cors"});if(x.ok)await c.put(f,x)}catch(e){}}));
  }catch(e){}
}
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(
  PAGES.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})).concat(LIBS.map(u=>addLib(c,u))))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("mv-offline-")&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));

self.addEventListener("fetch",e=>{
  const q=e.request;if(q.method!=="GET")return;
  const u=new URL(q.url);
  if(CDN.includes(u.hostname)){   /* লাইব্রেরি: আগে ফোন থেকে */
    e.respondWith(caches.match(q.url).then(hit=>hit||fetch(q).then(r=>{
      if(r.ok||r.type==="opaque"){const copy=r.clone();caches.open(C).then(c=>c.put(q.url,copy))}return r})));
    return;
  }
  if(u.origin!==location.origin||u.pathname.endsWith(".apk"))return;
  const key=u.origin+u.pathname,fresh=u.searchParams.has("_");   /* ?_= মানে আপডেট দেখা: শুধু সার্ভার থেকে */
  const net=fetch(q).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(key,copy))}return r});
  if(fresh){e.respondWith(net);return}
  e.respondWith((async()=>{
    const hit=await caches.match(key);
    if(!hit)return net.catch(async()=>(q.mode==="navigate"&&await caches.match(new URL("index.html",location.href).href))||Response.error());
    /* দুর্বল নেটে ৪ সেকেন্ডের বেশি অপেক্ষা নয় */
    return Promise.race([net.catch(()=>hit),new Promise(res=>setTimeout(()=>res(hit.clone()),4000))]);
  })());
});
