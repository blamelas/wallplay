import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720},acceptDownloads:true});
const page=await ctx.newPage();
const errors=[],failed=[],external=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE '+m.text())});
page.on('requestfailed',r=>failed.push(r.url()));
page.on('request',r=>{if(!r.url().startsWith('https://wallplay-ruddy.vercel.app'))external.push(r.url())});
await page.goto('https://wallplay-ruddy.vercel.app/',{waitUntil:'networkidle',timeout:60000});
await page.waitForTimeout(800);
await page.screenshot({path:'/tmp/prod2-welcome.png'});
await page.click('[data-action="enter"]'); await page.waitForTimeout(800);
console.log('cards',await page.locator('.card').count(),'tabs',await page.locator('.cat-tab').count());
await page.screenshot({path:'/tmp/prod2-home.png'});
// camera cutout game
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
let cal=false;
for(let i=0;i<40;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated){cal=true;break;}}
console.log('calibrated',cal);
await page.click('#setup-start');
for(let i=0;i<15;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.game?.phase==='playing') break;}
await page.waitForTimeout(1800);
console.log('cutout game', JSON.stringify(await page.evaluate(()=>{const s=window.__wallplay.state(); return {fps:s.fps, players:window.__wallplay.body().players?.length, present:s.body.present, cal:s.calibrated};})));
await page.screenshot({path:'/tmp/prod2-cutout.png'});
// record 2s from pause
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
console.log('pause', await page.locator('.pause-panel').count());
await page.click('[data-action="record-start"]'); await page.waitForTimeout(2200); await page.keyboard.press('Escape'); await page.waitForTimeout(900);
console.log('record panel', await page.locator('.record-panel').isVisible().catch(()=>false));
if(await page.locator('[data-action="record-download"]').count()){
 const [d]=await Promise.all([page.waitForEvent('download',{timeout:10000}).catch(()=>null), page.click('[data-action="record-download"]')]);
 console.log('download',d?.suggestedFilename());
}
await page.click('[data-action="record-close"]'); await page.waitForTimeout(500);
// offline reload after first visit
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('offline reload err',e.message));
await page.waitForTimeout(1200);
console.log('offline welcome', await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300); await page.click('.card[data-game="garden"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
let offlineCal=false;
for(let i=0;i<40;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated && s.body.present){offlineCal=true;break;}}
console.log('offline camera',offlineCal);
await page.click('#setup-start'); await page.waitForTimeout(1800); await page.screenshot({path:'/tmp/prod2-offline-garden.png'});
console.log('errors',errors.slice(0,8));
console.log('failed',failed.slice(0,8));
console.log('external',[...new Set(external)].slice(0,8));
await browser.close();
