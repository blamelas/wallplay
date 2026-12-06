import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose-two.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message));
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('.card[data-game="dance"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start');
for(let i=0;i<15;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.game?.phase==='playing') break;}
await page.waitForTimeout(2500); await page.screenshot({path:'/tmp/two-dance.png'});
console.log('dance players', await page.evaluate(()=>window.__wallplay.body().players?.filter(p=>p.present).length));
await page.evaluate(()=>window.__wallplay.startCameraGame('bubbles')); await page.waitForTimeout(300); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(2200);
await page.screenshot({path:'/tmp/two-bubbles.png'});
console.log('bubbles', await page.evaluate(()=>({players:window.__wallplay.body().players?.filter(p=>p.present).length,score:window.__wallplay.state().game?.score})));
console.log('errors',errs.slice(0,5));
await browser.close();
