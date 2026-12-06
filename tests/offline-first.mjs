import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5200/',{waitUntil:'networkidle'});
const sw=await page.evaluate(async()=>{ await navigator.serviceWorker.ready; const keys=await caches.keys(); const c=await caches.open(keys[0]); const urls=(await c.keys()).map(r=>new URL(r.url).pathname); return {keys, count:urls.length, assets:urls.filter(u=>u.includes('/assets/')), model:urls.filter(u=>u.includes('model')||u.includes('wasm'))}; });
console.log('first load cache', sw);
await page.waitForTimeout(1000);
// no online reload
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('offline reload err',e.message));
await page.waitForTimeout(1200);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
console.log('offline home cards', await page.locator('.card').count());
await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(400); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(400);
await page.click('[data-action="use-camera"]');
let ok=false;
for(let i=0;i<40;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.trackerReady && s.body.present){ ok=true; console.log('offline camera works',i,s.calibrated); break; } }
console.log('offline camera ok',ok,'errors',errors.slice(0,8));
await page.screenshot({path:'/tmp/offline-first-camera.png'});
await browser.close();
