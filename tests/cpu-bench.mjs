import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose-two.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(400); await page.click('[data-action="enter"]'); await page.waitForTimeout(300);
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(200); await page.click('.card[data-game="orchestra"]'); await page.waitForTimeout(250); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(250); await page.click('[data-action="use-camera"]');
for(let i=0;i<50;i++){await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated){console.log('calibrated',i,'fps',s.fps); break;}}
await page.click('#setup-start'); await page.waitForTimeout(6000);
console.log('cpu fps', (await page.evaluate(()=>window.__wallplay.state())).fps);
await page.waitForTimeout(5000);
const s=await page.evaluate(()=>window.__wallplay.state()); console.log('cpu fps2', s.fps, s.quality);
await browser.close();
