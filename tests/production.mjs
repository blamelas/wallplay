import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const context = await browser.newContext({ viewport:{width:1280,height:720} });
const page = await context.newPage();
const errors=[], failed=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE '+m.text())});
page.on('requestfailed',r=>failed.push(r.url()+' '+r.failure()?.errorText));
await page.goto('https://wallplay-ruddy.vercel.app/', {waitUntil:'networkidle', timeout:60000});
await page.waitForTimeout(1000);
await page.screenshot({path:'/tmp/prod-welcome.png'});
await page.click('[data-action="enter"]'); await page.waitForTimeout(1000);
console.log('home cards', await page.locator('.card').count(), 'title', await page.title());
await page.screenshot({path:'/tmp/prod-home.png'});
await page.click('.card[data-game="sky"]'); await page.waitForTimeout(500);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(500);
await page.click('[data-action="use-camera"]');
let ready=false;
for(let i=0;i<40;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated){ready=true;break;} }
console.log('camera calibrated', ready);
await page.screenshot({path:'/tmp/prod-setup.png'});
if(ready){ await page.click('#setup-start'); await page.waitForTimeout(5000); await page.screenshot({path:'/tmp/prod-sky.png'}); }
console.log('state', JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,500));
console.log('errors', errors.slice(0,12));
console.log('failed', failed.slice(0,12));
console.log('sw', await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(); return {reg:!!r, controlled:!!navigator.serviceWorker.controller, scope:r?.scope};}));
// offline prod
await context.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('reload err',e.message));
await page.waitForTimeout(1500);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.screenshot({path:'/tmp/prod-offline.png'});
console.log('errors after offline', errors.slice(-6));
await browser.close();
