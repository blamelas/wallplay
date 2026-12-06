import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message));
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300); await page.click('.card[data-game="orchestra"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start'); await page.waitForTimeout(3000);
console.log('fps', (await page.evaluate(()=>window.__wallplay.state())).fps);
await page.keyboard.press('Escape'); await page.waitForTimeout(700);
const s=await page.evaluate(()=>window.__wallplay.state()); console.log('after esc', s.overlay, s.game?.phase, 'pause?', await page.locator('.pause-panel').count());
await page.screenshot({path:'/tmp/toggle-pause.png'});
if(await page.locator('[data-action="parents"]').count()){ await page.click('[data-action="parents"]'); await page.waitForTimeout(500); console.log('sheet', await page.locator('#parent-sheet').count()); await page.locator('#parent-sheet .sheet-body').evaluate(el=>el.scrollTo(0,el.scrollHeight/2)); await page.waitForTimeout(300); await page.screenshot({path:'/tmp/toggle-sheet.png'}); }
console.log('errors', errs.slice(0,5));
await browser.close();
