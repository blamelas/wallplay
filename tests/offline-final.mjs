import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
const errors=[],failed=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
page.on('requestfailed',r=>failed.push(r.url()));
await page.goto('http://127.0.0.1:5200/',{waitUntil:'networkidle'});
const sw=await page.evaluate(async()=>{await navigator.serviceWorker.ready; const keys=await caches.keys(); const c=await caches.open(keys[0]); const urls=(await c.keys()).map(r=>new URL(r.url).pathname); return {keys,count:urls.length,assets:urls.filter(u=>u.includes('/assets/')),model:urls.some(u=>u.endsWith('.task')),wasm:urls.some(u=>u.endsWith('.wasm'))};});
console.log('cache', sw);
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('reload err',e.message));
await page.waitForTimeout(1000);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
console.log('cards', await page.locator('.card').count(), 'tabs', await page.locator('.cat-tab').count());
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="garden"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
let ok=false;
for(let i=0;i<40;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated && s.body.present){ok=true; console.log('offline calibrated',i); break;}}
await page.click('#setup-start'); await page.waitForTimeout(1500); await page.screenshot({path:'/tmp/offline-final-garden.png'});
console.log('offline ok',ok,'errors',errors.slice(0,8),'failed',failed.slice(0,5));
await browser.close();
