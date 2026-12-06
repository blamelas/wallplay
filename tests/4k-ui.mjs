import { chromium } from 'playwright';
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page = await browser.newPage({viewport:{width:3840,height:2160}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'});
await page.waitForTimeout(800);
await page.screenshot({path:'/tmp/4k-welcome.png'});
await page.click('[data-action="enter"]'); await page.waitForTimeout(800);
await page.screenshot({path:'/tmp/4k-home.png'});
// results at 4k
await page.evaluate(()=>window.__wallplay.startDemo('dance')); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1500); await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900);
await page.screenshot({path:'/tmp/4k-results.png'});
await page.click('[data-action="parents"]'); await page.waitForTimeout(600);
await page.screenshot({path:'/tmp/4k-parents.png'});
await browser.close();
