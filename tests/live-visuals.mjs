import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start'); await page.waitForTimeout(4500); await page.screenshot({path:'/tmp/live-lava.png'});
for (const id of ['monster','sky','jungle','dance','ninja','bubbles','paint']) {
  await page.evaluate(id=>window.__wallplay.startCameraGame(id), id);
  await page.waitForTimeout(300); await page.evaluate(()=>window.__wallplay.skipIntro());
  await page.waitForTimeout(2200);
  await page.screenshot({path:`/tmp/live-${id}.png`});
  console.log(id, JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,220));
}
console.log('errors',errs.slice(0,10));
await browser.close();
