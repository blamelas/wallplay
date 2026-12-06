import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300); await page.click('.card[data-game="orchestra"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start');
for(let i=0;i<20;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.game?.phase==='playing') break;}
console.log('playing', await page.evaluate(()=>window.__wallplay.state().game?.phase));
await page.keyboard.press('Escape'); await page.waitForTimeout(700);
console.log('paused?', await page.locator('.pause-panel').count());
await page.click('[data-action="parents"]'); await page.waitForTimeout(400);
await page.locator('#parent-sheet .sheet-body').evaluate(el=>el.scrollTo(0,el.scrollHeight/2)); await page.waitForTimeout(300);
await page.screenshot({path:'/tmp/parent-camera-section.png'});
await page.click('[data-action="toggle-live-camera"]'); await page.waitForTimeout(300); await page.click('[data-action="close-parent"]'); await page.waitForTimeout(200); await page.click('[data-action="resume"]'); await page.waitForTimeout(1200);
await page.screenshot({path:'/tmp/live-hidden-orchestra.png'});
console.log('live off', await page.evaluate(()=>window.__wallplay.state().settings.liveCamera));
// toggle back on
await page.keyboard.press('Escape'); await page.waitForTimeout(500); await page.click('[data-action="parents"]'); await page.waitForTimeout(300); await page.locator('#parent-sheet .sheet-body').evaluate(el=>el.scrollTo(0,el.scrollHeight/2)); await page.waitForTimeout(200); await page.click('[data-action="toggle-live-camera"]'); await page.click('[data-action="close-parent"]'); await page.waitForTimeout(200); await page.click('[data-action="resume"]'); await page.waitForTimeout(1000); await page.screenshot({path:'/tmp/live-on-orchestra.png'});
console.log('errors', errs.filter(e=>!e.includes('XNNPACK')).slice(0,5));
await browser.close();
