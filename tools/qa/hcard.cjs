const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const res={};
for(const city of ['bj','gz','gl','ys','ckg','zjj','sh']) for(const [w,start] of [[390,'2026-12-20'],[1280,null]]){
 const p=await b.newPage({viewport:{width:w,height:900}});
 await p.addInitScript((s)=>{localStorage.setItem('dc-trip',JSON.stringify({route:'C',start:s}));},start);
 await p.route('**/api.open-meteo.com/**',r=>r.abort());
 await p.goto(`http://localhost:4321/he/trip/${city}/`,{waitUntil:'networkidle'});
 const sig=await p.$$eval('article.hotel',as=>as.map(a=>[...a.querySelectorAll('.acts > *')].filter(e=>!e.hidden&&e.offsetParent!==null).map(e=>e.className.split(' ')[0]+':'+(e.querySelector('summary')||e).textContent.trim().slice(0,12)).join('|')));
 const uniq=[...new Set(sig)];
 const links=await p.$$eval('a.bko',as=>as.slice(0,2).map(a=>a.href.slice(0,140)));
 const bad=await p.$$eval('a.bko',as=>as.filter(a=>/hotels-c\d|toplist|\/t\//.test(a.href)).length);
 console.log(city,w,start?'dated':'nodate','cards',sig.length,'variants',JSON.stringify(uniq),'badlinks',bad,'ov',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
 if(city==='sh'&&w===390){ const a=p.locator('article.hotel:visible').first(); await a.scrollIntoViewIfNeeded(); await a.locator('summary.btn').click(); await p.waitForTimeout(200); await a.screenshot({path:'/tmp/hc_ph.png'}); console.log(links);}
 if(city==='gz'&&w===1280){ const a=p.locator('article.hotel:visible').first(); await a.scrollIntoViewIfNeeded(); await a.locator('summary.btn').click(); await p.waitForTimeout(200); await p.locator('.hlist:not([hidden])').first().screenshot({path:'/tmp/hc_pc.png'}); console.log(links);}
 await p.close();}
await b.close();})();
