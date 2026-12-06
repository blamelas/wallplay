import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
const errors=[], failed=[], external=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE '+m.text())});
page.on('requestfailed',r=>failed.push(r.url()));
page.on('request',r=>{ if(!r.url().startsWith('https://wallplay-ruddy.vercel.app')) external.push(r.url()); });
await page.goto('https://wallplay-ruddy.vercel.app/',{waitUntil:'networkidle',timeout:60000});
const swInfo=await page.evaluate(async()=>{await navigator.serviceWorker.ready; const keys=await caches.keys(); const c=await caches.open(keys[0]); const urls=(await c.keys()).map(r=>new URL(r.url).pathname); return {keys, count:urls.length, assets:urls.filter(u=>u.includes('/assets/')), hasModel:urls.some(u=>u.endsWith('.task')), hasWasm:urls.some(u=>u.endsWith('.wasm')), hasDocs:urls.some(u=>u.includes('docs')), hasLicenses:urls.some(u=>u.includes('licenses'))};});
console.log('SW', swInfo);
// offline immediately after first load, no online reload
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('reload err',e.message));
await page.waitForTimeout(1200);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(600);
console.log('cards', await page.locator('.card').count());
await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(400); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(400); await page.click('[data-action="use-camera"]');
let ok=false;
for(let i=0;i<40;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.trackerReady && s.body.present){ ok=true; console.log('offline camera ok at',i,'calibrated',s.calibrated); break; } }
await page.screenshot({path:'/tmp/final-offline.png'});
console.log('offline camera',ok);
// docs offline clean URLs
const docs=await page.goto('https://wallplay-ruddy.vercel.app/docs',{waitUntil:'domcontentloaded'}).catch(e=>null);
console.log('offline docs status', docs?.status(), (await page.title()).slice(0,50));
const lic=await page.goto('https://wallplay-ruddy.vercel.app/licenses',{waitUntil:'domcontentloaded'}).catch(e=>null);
console.log('offline licenses status', lic?.status(), (await page.title()).slice(0,50));
console.log('errors', errors.slice(0,10));
console.log('failed', failed.slice(0,10));
console.log('external requests', [...new Set(external)].slice(0,10));
await browser.close();
