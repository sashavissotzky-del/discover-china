const { chromium } = require('playwright');
(async()=>{
 const b = await chromium.launch({executablePath:'/usr/bin/google-chrome'});
 for (const [lang,w,dark] of [['he',390,false],['en',1280,true]]) {
 const ctx = await b.newContext({viewport:{width:w,height:1000},colorScheme:dark?'dark':'light'});
 const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`http://localhost:4321/${lang}/trip/zjj/`);
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem('dc-trip',JSON.stringify({route:'B',start:'2027-08-20'}));});
 await p.reload(); await p.waitForTimeout(500);
 const vis = await p.$$eval('.hbk', bs=>bs.filter(b=>!b.hidden).length);
 // click budget tier JI Hotel then recommended first
 await p.click('.sleep .seg button[data-tier="recommended"]');
 const first = p.locator('.hlist:not([hidden]) .hbk').first(); await first.click();
 const st = await p.evaluate(()=>localStorage.getItem('dc-book'));
 await p.locator('.sleep').scrollIntoViewIfNeeded();
 await p.screenshot({path:`/tmp/hb_${lang}_${w}.png`});
 const ov = await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 // reload: tier kept, mark kept
 await p.reload(); await p.waitForTimeout(400);
 const on = await p.$$eval('.hbk.on', x=>x.map(b=>b.dataset.hb));
 await p.goto(`http://localhost:4321/${lang}/trip/#book`); await p.reload(); await p.waitForTimeout(600); await p.click('[data-f="all"]').catch(e=>console.log('nofilter')); await p.waitForTimeout(200); await p.screenshot({path:`/tmp/hbk_${lang}.png`});
 const bhn = await p.$$eval('.bhn', x=>x.map(e=>e.textContent));
 console.log(lang,w,'errs',errs,'visible',vis,'store',st,'ov',ov,'on after reload',on,'bk names',bhn);
 // route not containing city -> hidden
 await p.evaluate(()=>localStorage.setItem('dc-trip',JSON.stringify({route:'B',start:'2027-08-20'})));
 await p.goto(`http://localhost:4321/${lang}/trip/gl/`); 
 const vis2 = await p.$$eval('.hbk', bs=>bs.filter(b=>!b.hidden).length).catch(()=>'na');
 console.log('city outside the route: Booked here on every card (expect 9)',vis2);
 await ctx.close();}
 await b.close();
})();
