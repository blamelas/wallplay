import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
  '--use-file-for-fake-video-capture=/tmp/pose-blank.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
await page.click('.card[data-game="bubbles"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
// wait for calibrated
let calibrated=false;
for(let i=0;i<40;i++){ await page.waitForTimeout(400); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated){calibrated=true; console.log('calibrated at',i); break;} }
console.log('calibrated', calibrated);
if(calibrated){ await page.click('#setup-start'); await page.waitForTimeout(4200); }
let lostSeen=false, recovered=false;
for(let i=0;i<70;i++){
  const s=await page.evaluate(()=>window.__wallplay.state());
  if(s.overlay==='lost' && !lostSeen){ lostSeen=true; console.log('lost at', i, s.body.present); await page.screenshot({path:'/tmp/loss-lost.png'}); }
  if(lostSeen && s.overlay==='none' && s.screen==='game'){ recovered=true; console.log('recovered at',i,s.body.present); await page.screenshot({path:'/tmp/loss-recovered.png'}); break; }
  await page.waitForTimeout(500);
}
console.log('lostSeen',lostSeen,'recovered',recovered);

// break flow
await page.evaluate(()=>window.__wallplay.setSetting('sessionMinutes', 0.02));
await page.evaluate(()=>window.__wallplay.startDemo('lava'));
await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1200);
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900);
const resultTimeUp = await page.locator('.results-panel').innerText().catch(()=> '');
console.log('results timeup note', resultTimeUp.includes('stretch break'));
await page.screenshot({path:'/tmp/break-results.png'});
await page.click('[data-action="worlds"]'); await page.waitForTimeout(700);
const breakVisible = await page.locator('.break-panel').isVisible().catch(()=>false);
console.log('break visible', breakVisible);
await page.screenshot({path:'/tmp/break-screen.png'});
await page.click('[data-action="home"]'); await page.waitForTimeout(600);

// parents controls
await page.click('[data-action="parents"]'); await page.waitForTimeout(500);
const sheet = page.locator('#parent-sheet');
await sheet.evaluate(el=>el.querySelector('.sheet-body').scrollTo(0, el.querySelector('.sheet-body').scrollHeight));
await page.waitForTimeout(400);
await page.screenshot({path:'/tmp/parents-bottom.png'});
await page.click('[data-action="set-quality"][data-value="lite"]');
await page.click('[data-action="toggle-calm"]');
await page.click('[data-action="toggle-artwork"]');
await page.locator('[data-setting="music"]').fill('0.3');
await page.waitForTimeout(300);
const settings = (await page.evaluate(()=>window.__wallplay.state())).settings;
console.log('settings after', {quality:settings.quality, calm:settings.reducedMotion, art:settings.allowArtworkDownload, music:settings.music});
await page.click('[data-action="close-parent"]'); await page.waitForTimeout(300);
console.log('errors', errors.slice(0,10));
await browser.close();
