import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:3840,height:2160}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
await page.screenshot({path:'/tmp/4k-play-tabs.png'});
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(600); await page.screenshot({path:'/tmp/4k-create-tabs.png'});
await page.evaluate(()=>window.__wallplay.startDemo('garden')); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1500); await page.screenshot({path:'/tmp/4k-garden.png'});
console.log('state', (await page.evaluate(()=>window.__wallplay.state())).fps);
await browser.close();
