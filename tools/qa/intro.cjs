const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for(const [c,dd] of [['bj','d1'],['ys','d2'],['sh','d1']]) for(const lang of ['he','en']) for(const [w,h,n] of [[390,844,'m'],[1280,900,'pc']]) for(const scheme of ['light','dark']){
 if(lang==='en'&&scheme==='dark')continue;
 const p=await b.newPage({viewport:{width:w,height:h},colorScheme:scheme});
 await p.addInitScript(()=>localStorage.setItem('dc-trip',JSON.stringify({route:'C',start:'2027-08-15'})));
 await p.goto(`http://localhost:4321/${lang}/trip/${c}/`);await p.click(`.dtab[data-day="${dd}"]`);await p.waitForTimeout(300);
 const el=p.locator(`.dpanel[data-day="${dd}"]`);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 await el.screenshot({path:`/tmp/shots/intro_${c}_${lang}_${n}_${scheme}.png`,clip:undefined}).catch(e=>console.log(e.message));
 console.log(c,lang,n,scheme,'overflow',ov);await p.close();}
await b.close();})();
