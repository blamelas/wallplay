import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [
  '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/hand.y4m','--autoplay-policy=no-user-gesture-required'
]});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [], failed = [], external = [];
page.on('pageerror', e => errors.push('PAGE ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
page.on('request', r => { if (!r.url().startsWith('https://wallplay-ruddy.vercel.app')) external.push(r.url()); });
await page.goto('https://wallplay-ruddy.vercel.app/', { waitUntil: 'networkidle', timeout: 60000 });
await page.click('[data-action="enter"]'); await page.waitForTimeout(600);
console.log('tabs', await page.locator('.cat-tab').count());
await page.click('.energy-pill'); await page.waitForTimeout(250);
await page.click('.energy-pill'); await page.waitForTimeout(400);
console.log('energy', await page.evaluate(() => window.__wallplay.state().settings.energyMode), 'cards', await page.locator('.card').count());
await page.screenshot({ path: '/tmp/prod-lazy-home.png' });
await page.click('.card[data-game="magicBubbles"]'); await page.waitForTimeout(300);
await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
let s;
for (let i = 0; i < 80; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.hands.ready) break; }
console.log('hands ready', s.hands);
console.log('lazy start enabled', await page.locator('#setup-start').isEnabled(), 'note', await page.locator('.lazy-setup-note').count());
await page.click('#setup-start');
for (let i = 0; i < 20; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => window.__wallplay.state()); if (s.game?.phase === 'playing') break; }
console.log('after countdown', s.game?.phase);
console.log('game', s.game?.id, s.game?.phase, 'preview', s.preview, 'debug', s.game?.debug);
console.log('preview text', (await page.locator('#wall-preview').innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: '/tmp/prod-lazy-game.png' });
// open parents while in game
await page.keyboard.press('Escape'); await page.waitForTimeout(600);
await page.click('[data-action="parents"]'); await page.waitForTimeout(500);
console.log('parent preview toggle', await page.locator('[data-action="toggle-preview"]').count(), 'corner', await page.locator('[data-seg="corner"] button.on').innerText(), 'posture', await page.locator('[data-seg="posture"] button.on').innerText());
await page.click('[data-action="close-parent"]'); await page.waitForTimeout(300);
console.log('errors', errors.slice(0, 6)); console.log('failed', failed.slice(0, 6)); console.log('external', [...new Set(external)].slice(0, 6));
await browser.close();
