const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for(const [w,lang,start,shot] of [[390,'he','2027-01-10',1],[1280,'en','2027-01-10',1],[390,'he','2027-08-20',0],[390,'he',null,0]]){
const p=await b.newPage({viewport:{width:w,height:900}});
await p.addInitScript((s)=>localStorage.setItem('dc-trip',JSON.stringify({route:'C',start:s})),start);
await p.route('**/api.open-meteo.com/**',r=>r.abort());
await p.goto(`http://localhost:4321/${lang}/trip/bj/`,{waitUntil:'networkidle'});
const vis=await p.evaluate(()=>[...document.querySelectorAll('[data-wint]')].filter(e=>!e.hidden).length);
const tot=await p.evaluate(()=>document.querySelectorAll('[data-wint]').length);
console.log(w,lang,start,'visible',vis,'of',tot,'ov',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
if(shot){ // open day 3 (Summer Palace) and its stop
 await p.evaluate(()=>{const b=[...document.querySelectorAll('.dtab')].find(x=>x.dataset.day==='d3'); b&&b.click();});
 await p.waitForTimeout(300);
 const st=p.locator('.dpanel:not([hidden]) li.stop:not([hidden])').filter({has:p.locator('.ctag[data-wint]:not([hidden])')}).first();
 await st.locator(':scope > details').evaluate(e=>e.open=true); await st.scrollIntoViewIfNeeded(); await st.screenshot({path:`/tmp/wint_${w}.png`});}
await p.close();}
await b.close();})();
