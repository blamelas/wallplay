import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGE ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.click('[data-action="enter"]');
await page.waitForTimeout(700);
const chip = () => page.locator('.length-pill').innerText();
console.log('chip initial:', (await chip()).replace(/\n/g, ' | '));
console.log('setting initial:', await page.evaluate(() => window.__wallplay.state().settings.playLength));
await page.screenshot({ path: '/tmp/length-home.png' });

// Cycle through all four
const seen = [];
for (let i = 0; i < 4; i++) {
  seen.push(await page.evaluate(() => window.__wallplay.state().settings.playLength));
  await page.click('.length-pill');
  await page.waitForTimeout(250);
}
console.log('cycle order:', seen.join(' -> '), '=>', await page.evaluate(() => window.__wallplay.state().settings.playLength));
console.log('chip after cycle:', (await chip()).replace(/\n/g, ' | '));

// Lava goals by mode
for (const mode of ['quick', 'normal', 'long']) {
  await page.evaluate((m) => window.__wallplay.setSetting('playLength', m), mode);
  await page.evaluate(() => window.__wallplay.startDemo('lava'));
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => window.__wallplay.state());
  console.log(mode, 'lava total', s.game.debug.total, 'scale', s.game.lengthScale, 'phase', s.game.phase);
  await page.evaluate(() => window.__wallplay.endGame());
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ screen: window.__wallplay.state().screen, overlay: window.__wallplay.state().overlay, text: document.querySelector('.results-panel')?.innerText?.slice(0, 120) }));
  console.log(mode, 'result screen', r.screen, r.overlay, JSON.stringify(r.text));
  await page.click('[data-action="home"]');
  await page.waitForTimeout(400);
}

// Endless: ending a run must start round 2, not show results
await page.evaluate(() => window.__wallplay.setSetting('playLength', 'endless'));
await page.evaluate(() => window.__wallplay.startDemo('lava'));
await page.waitForTimeout(300);
await page.evaluate(() => window.__wallplay.skipIntro());
await page.waitForTimeout(800);
await page.evaluate(() => window.__wallplay.endGame());
await page.waitForTimeout(500);
let s2 = await page.evaluate(() => window.__wallplay.state());
console.log('endless after end:', { screen: s2.screen, overlay: s2.overlay, phase: s2.game?.phase, lap: s2.game?.lap, total: s2.game?.debug?.total });
console.log('results?', await page.locator('.results-panel').count());
await page.screenshot({ path: '/tmp/length-endless-round.png' });
await page.waitForTimeout(2300);
s2 = await page.evaluate(() => window.__wallplay.state());
console.log('endless resumed:', { phase: s2.game?.phase, lap: s2.game?.lap });
await page.evaluate(() => window.__wallplay.endGame());
await page.waitForTimeout(500);
s2 = await page.evaluate(() => window.__wallplay.state());
console.log('endless round 3:', { phase: s2.game?.phase, lap: s2.game?.lap });
await page.waitForTimeout(2300);
await page.screenshot({ path: '/tmp/length-endless-round3.png' });
console.log('results after 3 rounds?', await page.locator('.results-panel').count());
console.log('errors:', errs.slice(0, 5));
await browser.close();
