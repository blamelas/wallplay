import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
  '--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(700); await page.click('[data-action="enter"]'); await page.waitForTimeout(600);
await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(500); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(500);
await page.click('[data-action="use-camera"]');
for(let i=0;i<20;i++){await page.waitForTimeout(700); const s=await page.evaluate(()=>window.__wallplay.state()); if(i%3===0) console.log(i, s.inputMode, s.body.present, s.calibrated, s.body.armsWide, s.fps); if(s.calibrated) break;}
await page.waitForTimeout(1000);
await page.screenshot({path:'/tmp/fakecam-setup.png'});
console.log('setup state', JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,500));
const startDisabled = await page.locator('#setup-start').isDisabled().catch(()=>null);
console.log('startDisabled', startDisabled);
// try start
await page.click('#setup-start', {force:true}).catch(()=>{});
await page.waitForTimeout(4500);
await page.screenshot({path:'/tmp/fakecam-game.png'});
console.log('game state', JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,700));
console.log('errors', errs.slice(0,10));
await browser.close();
