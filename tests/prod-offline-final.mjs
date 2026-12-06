import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
const errors=[],failed=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
page.on('requestfailed',r=>failed.push(r.url()));
await page.goto('https://wallplay-ruddy.vercel.app/',{waitUntil:'networkidle',timeout:60000});
await page.waitForTimeout(700); await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300); await page.click('.card[data-game="garden"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(500);
// safety stored; now go offline
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded'}).catch(e=>console.log('reload err',e.message));
await page.waitForTimeout(1000);
console.log('offline welcome',await page.locator('[data-action="enter"]').isVisible().catch(()=>false));
await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(300);
console.log('safety?', await page.locator('[data-screen="safety"]').count());
await page.click('.card[data-game="garden"]'); await page.waitForTimeout(400);
await page.click('[data-action="use-camera"]');
let ok=false;
for(let i=0;i<40;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated && s.body.present){ok=true;break;}}
console.log('offline camera',ok);
await page.click('#setup-start'); await page.waitForTimeout(1600); await page.screenshot({path:'/tmp/prod-offline-garden.png'});
// docs offline
const r1=await page.goto('https://wallplay-ruddy.vercel.app/docs',{waitUntil:'domcontentloaded'}).catch(e=>null);
console.log('docs',r1?.status(),(await page.title()).slice(0,30));
const r2=await page.goto('https://wallplay-ruddy.vercel.app/licenses',{waitUntil:'domcontentloaded'}).catch(e=>null);
console.log('licenses',r2?.status(),(await page.title()).slice(0,30));
console.log('errors',errors.slice(0,8)); console.log('failed',failed.slice(0,8));
await browser.close();
