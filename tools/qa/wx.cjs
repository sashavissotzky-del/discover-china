const {chromium}=require('playwright');
const today=new Date();const iso=d=>d.toISOString().slice(0,10);
const days=[...Array(16)].map((_,i)=>iso(new Date(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()+i))));
const fake={current:{temperature_2m:11.6,weather_code:3},daily:{time:days,temperature_2m_max:days.map((_,i)=>14+i%3),temperature_2m_min:days.map((_,i)=>6+i%2),precipitation_sum:days.map((_,i)=>i%4==0?3:0),weather_code:days.map(()=>3)}};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for(const [name,trip,mock] of [['notrip',null,false],['notrip-live',null,true],['far',{route:'A',start:'2027-08-15'},false],['soon',{route:'A',start:iso(new Date(Date.now()+2*864e5))},true]]){
 for(const [w,n] of [[390,'m'],[1280,'pc']]) for(const lang of ['he','en']){
 const p=await b.newPage({viewport:{width:w,height:900}});
 if(mock) await p.route('https://api.open-meteo.com/**',r=>r.fulfill({json:fake,headers:{'access-control-allow-origin':'*'}}));
 await p.addInitScript(t=>{if(t)localStorage.setItem('dc-trip',JSON.stringify(t));else localStorage.removeItem('dc-trip');},trip);
 await p.goto(`http://localhost:4321/${lang}/destinations/`,{waitUntil:'networkidle'});await p.waitForTimeout(800);
 const l=await p.$$eval('[data-wx]',a=>a.slice(0,2).map(x=>x.textContent.trim()));
 await p.goto(`http://localhost:4321/${lang}/destinations/gz/`,{waitUntil:'networkidle'});await p.waitForTimeout(800);
 const c=await p.$eval('[data-wx]',x=>x.textContent.trim());
 await p.goto(`http://localhost:4321/${lang}/trip/gz/`,{waitUntil:'networkidle'});await p.waitForTimeout(800);
 const t=await p.$eval('[data-wx]',x=>x.textContent.trim());
 if(n=='m'&&name!='x'){ const bx=await p.locator('.cb, .cbanner, header').first().boundingBox().catch(()=>null); await p.screenshot({path:`/tmp/shots/wx_${name}_${lang}.png`,clip:{x:0,y:0,width:w,height:420}});}
 if(n=='m')console.log(name,lang,'| list:',l.join(' / '),'| city:',c,'| trip:',t,'| ov',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
 await p.close();}}
await b.close();})();
