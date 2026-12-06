import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('https://wallplay-ruddy.vercel.app/',{waitUntil:'networkidle'}); await page.waitForTimeout(600);
await page.click('[data-action="enter"]'); await page.waitForTimeout(800);
await page.screenshot({path:'docs/screenshots/home.png'});
async function start(id){ await page.evaluate(id=>window.__wallplay.startDemo(id),id); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(900); }
await start('lava'); await page.screenshot({path:'docs/screenshots/lava.png'});
await start('bubbles');
for(let i=0;i<16;i++){ await page.mouse.move(160+i*65, 260+Math.sin(i)*100,{steps:4}); await page.waitForTimeout(70); }
await page.screenshot({path:'docs/screenshots/bubbles.png'});
await start('dance'); await page.keyboard.down('KeyW'); await page.waitForTimeout(1800); await page.keyboard.up('KeyW'); await page.screenshot({path:'docs/screenshots/dance.png'});
await start('sky'); await page.keyboard.down('KeyE'); await page.waitForTimeout(1400); await page.keyboard.up('KeyE'); await page.screenshot({path:'docs/screenshots/sky.png'});
await start('ninja'); await page.waitForTimeout(2600); await page.screenshot({path:'docs/screenshots/ninja.png'});
await start('paint');
for(let i=0;i<12;i++){ await page.mouse.move(260+i*65, 330+Math.sin(i*1.2)*110,{steps:5}); await page.waitForTimeout(70); }
await page.keyboard.press('Space'); await page.waitForTimeout(600);
await page.screenshot({path:'docs/screenshots/paint.png'});
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900); await page.screenshot({path:'docs/screenshots/results.png'});
await page.click('[data-action="parents"]'); await page.waitForTimeout(600); await page.screenshot({path:'docs/screenshots/parents.png'});
console.log('errors',errs.slice(0,5));
await browser.close();
