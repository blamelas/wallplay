import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [], external = [], failed = [];
page.on('pageerror', e => errs.push('PAGE ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
page.on('request', r => { if (!r.url().startsWith('https://wallplay-ruddy.vercel.app')) external.push(r.url()); });
await page.goto('https://wallplay-ruddy.vercel.app/', { waitUntil: 'networkidle', timeout: 60000 });
await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
console.log('chip:', (await page.locator('.length-pill').innerText()).replace(/\n/g, ' | '));
console.log('default:', await page.evaluate(() => window.__wallplay.state().settings.playLength));
// cycle to endless: long -> endless
await page.click('.length-pill'); await page.waitForTimeout(300);
console.log('after tap:', await page.evaluate(() => window.__wallplay.state().settings.playLength), (await page.locator('.length-pill').innerText()).replace(/\n/g, ' | '));
// parents sheet reflects it
await page.click('[data-action="parents"]'); await page.waitForTimeout(400);
console.log('parents endless on:', await page.locator('[data-seg="length"] button.on').innerText());
await page.click('[data-action="close-parent"]'); await page.waitForTimeout(300);
// endless demo run loop
await page.evaluate(() => window.__wallplay.startDemo('lava')); await page.waitForTimeout(300);
await page.evaluate(() => window.__wallplay.skipIntro()); await page.waitForTimeout(700);
await page.evaluate(() => window.__wallplay.endGame()); await page.waitForTimeout(600);
let s = await page.evaluate(() => window.__wallplay.state());
console.log('endless lap:', { screen: s.screen, overlay: s.overlay, phase: s.game?.phase, lap: s.game?.lap });
await page.waitForTimeout(2200);
await page.screenshot({ path: '/tmp/prod-length-endless.png' });
console.log('results?', await page.locator('.results-panel').count());
// CSP header
const h = await page.evaluate(async () => (await fetch(location.href)).headers.get('content-security-policy'));
console.log('csp:', h?.slice(0, 80));
console.log('errors', errs.slice(0, 5));
console.log('failed', failed.slice(0, 5));
console.log('external', [...new Set(external)].slice(0, 5));
await browser.close();
