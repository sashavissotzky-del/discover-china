const { chromium } = require('playwright'); const glob=require('fs');
const path=require('path');
function pages(dir,base=''){let out=[];for(const f of glob.readdirSync(dir)){const p=path.join(dir,f);if(glob.statSync(p).isDirectory())out=out.concat(pages(p,base+f+'/'));else if(f==='index.html')out.push(base);}return out;}
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const list=pages('/home/claude/discover-china/dist/en').map(p=>'/en/'+p);
const ctx=await b.newContext({viewport:{width:1280,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:4321/en/');
await p.evaluate(()=>{localStorage.setItem('dc-trip',JSON.stringify({route:'D',start:'2027-08-23'}));localStorage.setItem('dc-book',JSON.stringify({ht_bj:{s:2,h:'X'}}));});
const found={};
for(const u of list){await p.goto('http://localhost:4321'+u);await p.waitForTimeout(250);
 await p.$$eval('details',ds=>ds.forEach(d=>d.open=true));
 for (const tab of ['book']) { if(u==='/en/trip/'){ await p.click('[data-tab="book"]'); await p.waitForTimeout(200); await p.$$eval('details',ds=>ds.forEach(d=>d.open=true)); } }
 const txt=await p.evaluate(()=>document.body.innerText);
 const heb=txt.split('\n').filter(l=>/[֐-׿]/.test(l)&&l.trim()!=='עב');
 if(heb.length) found[u]=heb.slice(0,6);}
console.log(list.length,'pages; errors',errs.length,errs.slice(0,3));console.log(JSON.stringify(found,null,1));
await b.close();})();
