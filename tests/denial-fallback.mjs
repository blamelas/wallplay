import { chromium } from 'playwright';
import fs from 'node:fs';

// 1) permission denied path
{
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.grantPermissions([]);
  const page = await ctx.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5199/', {waitUntil:'networkidle'});
  await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
  await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300);
  await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
  await page.click('[data-action="use-camera"]'); await page.waitForTimeout(2500);
  const errText = await page.locator('[data-group="error"]').innerText().catch(()=> 'NO ERROR');
  console.log('DENIED error:', errText.slice(0,220).replace(/\n/g,' | '));
  console.log('error demo button visible', await page.locator('.setup-error [data-action="use-demo"]').isVisible().catch(()=>false));
  await page.screenshot({path:'/tmp/denied.png'});
  await page.click('.setup-error [data-action="use-demo"]'); await page.waitForTimeout(600);
  console.log('demo after fallback', (await page.evaluate(()=>window.__wallplay.state())).inputMode, await page.locator('[data-action="start-play"]').isVisible());
  console.log('errors', errors.slice(0,5));
  await browser.close();
}

// 2) mid-game camera fallback
{
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose-blank.y4m','--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5199/', {waitUntil:'networkidle'});
  await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
  await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
  await page.click('[data-action="use-camera"]');
  for(let i=0;i<40;i++){await page.waitForTimeout(300); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
  await page.click('#setup-start');
  let lost=false;
  for(let i=0;i<40;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.overlay==='lost'){lost=true;break;} }
  console.log('midgame lost', lost);
  if(lost){ await page.click('[data-action="use-demo-midgame"]'); await page.waitForTimeout(1200); }
  const s=await page.evaluate(()=>window.__wallplay.state());
  console.log('after fallback', {overlay:s.overlay, inputMode:s.inputMode, source:s.body.source, phase:s.game?.phase, demoBadge: await page.locator('.demo-badge').count()});
  await page.screenshot({path:'/tmp/midgame-demo.png'});
  console.log('errors', errors.slice(0,5));
  await browser.close();
}

// 3) full model
{
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto('http://127.0.0.1:5199/', {waitUntil:'networkidle'});
  await page.evaluate(()=>window.__wallplay.setSetting('visionModel','full'));
  const b64 = fs.readFileSync('/tmp/pose.jpg').toString('base64');
  const res = await page.evaluate(async (b64)=>await window.__wallplay.visionCheck('data:image/jpeg;base64,'+b64), b64);
  console.log('FULL MODEL', {poses:res.poses, landmarks:res.landmarks, armsWide:res.movement.armsWide, infer:res.inferMs});
  await browser.close();
}
