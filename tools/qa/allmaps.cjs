const {chromium}=require('playwright');const m=require('/home/claude/discover-china/src/data/day-maps.json');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for(const [w,mob] of [[390,true],[1280,false]]) for(const c of Object.keys(m).filter(k=>k!=='_about')){
 const p=await b.newPage({viewport:{width:w,height:900},isMobile:mob});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>localStorage.setItem('dc-trip',JSON.stringify({route:'A',start:'2027-08-15'})));
 await p.goto(`http://localhost:4321/he/trip/${c}/`,{waitUntil:'networkidle'});
 for(const d of Object.keys(m[c])){const tab=p.locator(`.dtab[data-day="${d}"]`);if(!(await tab.count())){console.log(w,c,d,'NO TAB');continue}
  await tab.evaluate(e=>{e.hidden=false;e.click()});await p.waitForTimeout(150);const pn=p.locator(`.dpanel[data-day="${d}"]`);const btn=pn.locator('.dmbtn');
  if(!(await btn.count())){console.log(w,c,d,'NO BTN');continue}
  const lbl=await btn.innerText();await btn.click();await p.waitForTimeout(1200);
  const pins=await pn.locator('.dm-pin').allInnerTexts();
  const nums=await pn.locator('.stop:not([hidden]) .sn').allInnerTexts();
  const names=await pn.locator('.stop:not([hidden])').evaluateAll(els=>els.map(e=>e.querySelector('h4,.sname,b')?.textContent?.trim()||''));
  const ok=pins.every(x=>nums.includes(x));
  if(w===390||!ok) console.log(w,c,d,lbl.replace(/\s+/g,' '),'pins',pins.join(','),ok?'':'MISMATCH '+nums.join(','));
  await btn.click();}
 if(errs.length)console.log(c,'ERR',errs);console.log(c,'ov',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await p.close();}
await b.close();})();
