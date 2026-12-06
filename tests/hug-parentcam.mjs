import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
// monster hug after idling
await page.evaluate(()=>window.__wallplay.startDemo('monster')); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro());
let hugged=false;
for(let i=0;i<70;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.game?.debug?.hug>0){ hugged=true; console.log('HUG at',i,s.game.debug); await page.screenshot({path:'/tmp/hug.png'}); break; } }
console.log('hugged',hugged);
// parent camera setup from home
await page.evaluate(()=>window.__wallplay.home()); await page.waitForTimeout(500);
await page.click('[data-action="parents"]'); await page.waitForTimeout(400);
await page.click('[data-action="camera-setup"]'); await page.waitForTimeout(700);
console.log('after camera setup', (await page.evaluate(()=>window.__wallplay.state())).screen, await page.locator('[data-screen="setup"]').count());
console.log('errors',errs.slice(0,5));
await browser.close();
