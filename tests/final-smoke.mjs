import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
const errors=[],failed=[],ext=[];
page.on('pageerror',e=>errors.push('PAGE '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE '+m.text())});
page.on('requestfailed',r=>failed.push(r.url()));
page.on('request',r=>{if(!r.url().startsWith('https://wallplay-ruddy.vercel.app'))ext.push(r.url())});
await page.goto('https://wallplay-ruddy.vercel.app/',{waitUntil:'networkidle'});
await page.waitForTimeout(700); await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
console.log('cards',await page.locator('.card').count(),'source link',await page.locator('#parent-sheet').count());
await page.click('.card[data-game="dance"]'); await page.waitForTimeout(350); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(350);
await page.click('[data-action="use-camera"]');
let cal=false;
for(let i=0;i<40;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated){cal=true;break;}}
console.log('calibrated',cal);
await page.click('#setup-start'); await page.waitForTimeout(4500);
const s=await page.evaluate(()=>window.__wallplay.state());
console.log('game',s.game?.id,s.game?.phase,'body',s.body.present,s.body.armsWide,'fps',s.fps);
await page.screenshot({path:'/tmp/final-prod-game.png'});
const cdp=await ctx.newCDPSession(page); await cdp.send('Page.enable');
const install=await cdp.send('Page.getInstallabilityErrors').catch(e=>({error:e.message}));
console.log('installability',JSON.stringify(install).slice(0,600));
console.log('errors',errors.slice(0,8)); console.log('failed',failed.slice(0,8)); console.log('external',[...new Set(ext)].slice(0,8));
await browser.close();
