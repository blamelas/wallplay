import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.evaluate(()=>window.__wallplay.startDemo('orchestra')); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1200);
// pause via Escape
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
console.log('pause visible', await page.locator('.pause-panel').isVisible());
await page.screenshot({path:'/tmp/record-pause.png'});
await page.click('[data-action="record-start"]');
await page.waitForTimeout(3200);
await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
const rec = await page.locator('.record-panel').isVisible().catch(()=>false);
console.log('record panel', rec);
const video = await page.locator('.record-panel video').getAttribute('src').catch(()=>null);
console.log('video src', video?.slice(0,40));
const state = await page.evaluate(()=>window.__wallplay.state());
console.log('state', {overlay:state.overlay, phase:state.game?.phase});
await page.screenshot({path:'/tmp/record-panel.png'});
if(rec){
  const [dl] = await Promise.all([page.waitForEvent('download',{timeout:10000}).catch(()=>null), page.click('[data-action="record-download"]')]);
  console.log('download', dl?.suggestedFilename());
  await page.click('[data-action="record-close"]'); await page.waitForTimeout(500);
  console.log('closed overlay', (await page.evaluate(()=>window.__wallplay.state())).overlay);
}
console.log('errors',errs.slice(0,10));
await browser.close();
