import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(600);
await page.click('[data-action="enter"]'); await page.waitForTimeout(900);
await page.screenshot({path:'docs/screenshots/home.png'});
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(500); await page.screenshot({path:'docs/screenshots/home-create.png'});
await page.click('[data-action="category"][data-category="explore"]'); await page.waitForTimeout(500); await page.screenshot({path:'docs/screenshots/home-explore.png'});
async function start(id){ await page.evaluate(id=>window.__wallplay.startDemo(id),id); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1000); }
const old=['lava','monster','sky','jungle','bubbles','dance','paint','ninja'];
for(const id of old){
 await start(id);
 if(id==='bubbles'){ for(let i=0;i<12;i++){ await page.mouse.move(160+i*80, 280+Math.sin(i)*100,{steps:4}); await page.waitForTimeout(70);} }
 if(id==='paint'){ for(let i=0;i<10;i++){ await page.mouse.move(250+i*80, 330+Math.sin(i*1.2)*100,{steps:4}); await page.waitForTimeout(70);} await page.keyboard.press('Space'); }
 if(id==='dance'){ await page.keyboard.down('KeyW'); await page.waitForTimeout(1000); await page.keyboard.up('KeyW'); }
 if(id==='sky'){ await page.keyboard.down('KeyE'); await page.waitForTimeout(900); await page.keyboard.up('KeyE'); }
 if(id==='ninja'){ await page.waitForTimeout(1400); }
 if(id==='monster'||id==='jungle'){ await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(700); await page.keyboard.up('ShiftLeft'); }
 await page.waitForTimeout(700);
 await page.screenshot({path:`docs/screenshots/${id}.png`});
}
for(const id of ['orchestra','garden','light','universe','sculpture']){
 await start(id);
 await page.keyboard.down('KeyE'); await page.waitForTimeout(700); await page.keyboard.up('KeyE');
 await page.keyboard.press('Space'); await page.waitForTimeout(300);
 await page.mouse.move(300,320); await page.mouse.move(900,300,{steps:10});
 await page.waitForTimeout(700);
 await page.screenshot({path:`docs/screenshots/${id}.png`});
}
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900); await page.screenshot({path:'docs/screenshots/results.png'});
await page.click('[data-action="parents"]'); await page.waitForTimeout(600); await page.screenshot({path:'docs/screenshots/parents.png'});
console.log('errors',errs.slice(0,5));
await browser.close();
