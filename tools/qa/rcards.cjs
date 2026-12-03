const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for(const [w,dark,lang] of [[1280,0,'he'],[390,0,'he'],[1280,1,'en'],[390,1,'he']]){
const p=await b.newPage({viewport:{width:w,height:900},colorScheme:dark?'dark':'light'});
await p.goto(`http://localhost:4321/${lang}/routes/`);await p.waitForTimeout(500);
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
const el=await p.$('.rtabs');await el.screenshot({path:`/tmp/shots/rc_${w}_${dark}_${lang}.png`});
console.log(w,dark,lang,'overflow',ov);await p.close();}
await b.close();})();
