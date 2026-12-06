import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const failed=[]; page.on('requestfailed',r=>failed.push(r.url()));
await page.goto('http://127.0.0.1:5200/', { waitUntil:'networkidle' });
await page.waitForTimeout(700);
console.log('SW register/controlled', await page.evaluate(async()=>{ const r=await navigator.serviceWorker.getRegistration(); await navigator.serviceWorker.ready; return {reg:!!r, controlled:!!navigator.serviceWorker.controller}; }));
await page.click('[data-action="enter"]');
await page.waitForTimeout(12000);
const cachesInfo = await page.evaluate(async()=>{ const keys=await caches.keys(); const out={}; for(const k of keys){ const c=await caches.open(k); out[k]=(await c.keys()).map(r=>new URL(r.url).pathname).filter(p=>p.includes('model')||p.includes('wasm')||p==='/'); } return out; });
console.log('caches', JSON.stringify(cachesInfo).slice(0,500));
// reload online to be controlled by SW
await page.reload({ waitUntil:'networkidle' }); await page.waitForTimeout(800);
console.log('controlled after reload', await page.evaluate(()=>!!navigator.serviceWorker.controller));
await context.setOffline(true);
await page.reload({ waitUntil:'domcontentloaded' }).catch(e=>console.log('offline reload err', e.message));
await page.waitForTimeout(1200);
const welcome = await page.locator('[data-action="enter"]').isVisible().catch(()=>false);
console.log('offline welcome visible', welcome);
await page.screenshot({path:'/tmp/offline-welcome.png'});
if(welcome){ await page.click('[data-action="enter"]'); await page.waitForTimeout(700); await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(500); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(500); await page.click('[data-action="use-camera"]'); }
let ok=false;
for(let i=0;i<40;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s?.trackerReady && s?.body?.present){ ok=true; console.log('offline camera works at',i, s.inputMode, s.body.present); break;} }
await page.waitForTimeout(1200);
await page.screenshot({path:'/tmp/offline-camera.png'});
console.log('offline camera ok', ok, 'state', JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,400));
console.log('errors', errors.slice(0,10));
console.log('failed last', failed.slice(0,10));
await browser.close();
