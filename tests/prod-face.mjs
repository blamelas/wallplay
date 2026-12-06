import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto('https://wallplay-ruddy.vercel.app/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
await page.evaluate(() => window.__wallplay.setSetting('playLength', 'endless'));
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let cal = false;
for (let i = 0; i < 40; i++) { await page.waitForTimeout(500); const s = await page.evaluate(() => window.__wallplay.state()); if (s.calibrated) { cal = true; break; } }
console.log('camera calibrated', cal);
await page.click('#setup-start');
for (let i = 0; i < 20; i++) { await page.waitForTimeout(400); const s = await page.evaluate(() => window.__wallplay.state()); if (s.game?.phase === 'playing') break; }
await page.waitForTimeout(1200);
let s = await page.evaluate(() => window.__wallplay.state());
console.log('playing', { phase: s.game?.phase, total: s.game?.debug?.total, scale: s.game?.lengthScale, fps: s.fps, players: s.body.players });
await page.screenshot({ path: '/tmp/length-camera-lava.png' });
await page.evaluate(() => window.__wallplay.endGame());
await page.waitForTimeout(600);
s = await page.evaluate(() => window.__wallplay.state());
console.log('endless lap', { phase: s.game?.phase, lap: s.game?.lap, overlay: s.overlay });
await page.waitForTimeout(2200);
await page.screenshot({ path: '/tmp/length-camera-lap2.png' });
console.log('errors', errs.slice(0, 5));
await browser.close();
