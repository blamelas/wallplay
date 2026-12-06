import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose-rot.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500);
await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
// parent camera setup
await page.click('[data-action="parents"]'); await page.waitForTimeout(300);
await page.click('[data-action="camera-setup"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){ await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break; }
await page.click('[data-action="back"]'); // home
await page.waitForTimeout(400);
const cur = await page.locator('#body-cursor').evaluate(el=>({left:el.style.left,top:el.style.top,cls:el.className,opacity:getComputedStyle(el).opacity})).catch(()=>null);
console.log('cursor',cur);
const dwellCard = await page.locator('.card.dwell').getAttribute('data-game').catch(()=>null);
console.log('dwell card',dwellCard);
await page.screenshot({path:'/tmp/cursor-home.png'});
await page.waitForTimeout(2000);
const s=await page.evaluate(()=>window.__wallplay.state());
console.log('after dwell', {screen:s.screen, game:s.game?.id, overlay:s.overlay});
await page.screenshot({path:'/tmp/cursor-selected.png'});
console.log('errors',errs.slice(0,5));
await browser.close();
