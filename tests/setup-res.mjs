import { chromium } from 'playwright';
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m'] });
for (const [w,h] of [[1024,768],[3840,2160]]) {
  const page = await browser.newPage({viewport:{width:w,height:h}});
  await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'});
  await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
  await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
  await page.screenshot({path:`/tmp/setup-${w}x${h}-choose.png`});
  await page.click('[data-action="use-camera"]');
  for(let i=0;i<40;i++){ await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break; }
  await page.screenshot({path:`/tmp/setup-${w}x${h}-live.png`});
  // start game and screenshot 4:3
  if(w===1024){ await page.click('#setup-start'); await page.waitForTimeout(4500); await page.screenshot({path:'/tmp/game-1024.png'}); }
  await page.close();
}
await browser.close();
