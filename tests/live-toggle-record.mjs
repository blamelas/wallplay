import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose-two.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="orchestra"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start'); await page.waitForTimeout(3500);
console.log('fps live', (await page.evaluate(()=>window.__wallplay.state())).fps);
// open pause, parents, toggle live off
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.click('[data-action="parents"]'); await page.waitForTimeout(400);
await page.click('[data-action="toggle-live-camera"]'); await page.waitForTimeout(300); await page.click('[data-action="close-parent"]'); await page.waitForTimeout(300); await page.click('[data-action="resume"]'); await page.waitForTimeout(1200);
await page.screenshot({path:'/tmp/live-off.png'});
console.log('live off', await page.evaluate(()=>window.__wallplay.state().settings.liveCamera));
// back on
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.click('[data-action="parents"]'); await page.waitForTimeout(300); await page.click('[data-action="toggle-live-camera"]'); await page.click('[data-action="close-parent"]'); await page.click('[data-action="resume"]'); await page.waitForTimeout(1200);
await page.screenshot({path:'/tmp/live-on.png'});
// recording from pause
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.click('[data-action="record-start"]'); await page.waitForTimeout(1800); await page.keyboard.press('Escape'); await page.waitForTimeout(1000);
console.log('record panel', await page.locator('.record-panel').isVisible().catch(()=>false));
const [dl] = await Promise.all([page.waitForEvent('download',{timeout:10000}).catch(()=>null), page.click('[data-action="record-download"]')]);
console.log('download', dl?.suggestedFilename());
await page.click('[data-action="record-close"]'); await page.waitForTimeout(500);
// light save
await page.evaluate(()=>window.__wallplay.setSetting('allowArtworkDownload',true));
await page.evaluate(()=>window.__wallplay.startCameraGame('light')); await page.waitForTimeout(300); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1800);
for(let i=0;i<12;i++){ await page.mouse.move(200+i*80, 300+Math.sin(i)*100,{steps:4}); await page.waitForTimeout(80); }
await page.keyboard.press('Space'); await page.waitForTimeout(600);
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900);
console.log('light result save', await page.locator('[data-action="save-art"]').count());
if(await page.locator('[data-action="save-art"]').count()){ const [d2]=await Promise.all([page.waitForEvent('download',{timeout:10000}).catch(()=>null), page.click('[data-action="save-art"]')]); console.log('art download', d2?.suggestedFilename()); }
await page.screenshot({path:'/tmp/light-result.png'});
console.log('errors',errs.slice(0,10));
await browser.close();
