import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(300);
await page.evaluate(() => window.__wallplay.startCamera());
for (let i=0;i<50;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break; }
const body = await page.evaluate(() => { const b=window.__wallplay.body(); return { head:b.pose.head, nose:b.pose.nose, lEye:b.pose.lEye, rEye:b.pose.rEye, lEar:b.pose.lEar, rEar:b.pose.rEar, lShoulder:b.pose.lShoulder, rShoulder:b.pose.rShoulder, neck:b.pose.neck, x:b.x, y:b.y }; });
console.log(JSON.stringify(body,null,2));
await browser.close();
